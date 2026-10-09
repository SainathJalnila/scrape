/**
 * P5.8 — WhatsApp Delivery & Humanized Sending Service
 *
 * Implements the integration layer connecting Extractly with WhatsApp Auto Sender:
 * - Queueing validated P5.7 messages
 * - Tenant isolation & session resolution
 * - WhatsApp connection checking (WAITING_FOR_CONNECTION)
 * - Strict E.164 phone verification & opt-out protection
 * - Idempotency & duplicate protection
 * - Humanized delay & typing simulation rate controller
 * - Provider message ID capture
 * - Delivery tick events (SENT -> DELIVERED -> READ)
 * - Inbound reply association
 * - Retries with exponential backoff for transient failures
 * - Campaign daily limit enforcement
 * - Audit logging & P5.9 handoff
 */

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { whatsappAvailabilityService } from './whatsapp-availability.service';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';
import {
  DefaultSendingPolicy,
  DEFAULT_MAX_RETRIES,
  DeliveryFailureReason,
  InternalMessageStatus,
  OutboundDeliveryResult,
  OutboundMessageAuditRecord,
  P58DeliveryHandoffPayload,
  P58MessageInput,
  SendingPolicyConfig,
  WhatsAppConnectionState,
  WhatsAppDeliveryMetrics,
  WhatsAppDeliveryStatus,
  DailyCampaignReport,
  InboundReplyRecord,
} from '@/contracts/whatsapp-delivery-contract';
import {
  handoffBusinessRecordToWhatsApp,
} from './lead-handoff.service';
import { ExtractlyBusinessInput } from '@/contracts/extractly-whatsapp-contract';
import {
  sendSandeshMessage,
  findOrCreateSandeshContact,
  getSandeshConnections,
} from '@/lib/sandesh';

export class WhatsAppDeliveryService {
  private static instance: WhatsAppDeliveryService;
  private activeLocks = new Set<string>();

  public static getInstance(): WhatsAppDeliveryService {
    if (!WhatsAppDeliveryService.instance) {
      WhatsAppDeliveryService.instance = new WhatsAppDeliveryService();
    }
    return WhatsAppDeliveryService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONNECTION VALIDATION (Section 7 & 8)
  // ─────────────────────────────────────────────────────────────

  /**
   * Checks the live connection status of WhatsApp Auto Sender for a tenant.
   * If disconnected, outreach enters WAITING_FOR_CONNECTION rather than spamming sends.
   */
  public async checkConnection(options: {
    tenantId: string;
    connectionId?: string | null;
    apiUrl?: string;
    apiKey?: string;
    testMode?: boolean;
  }): Promise<WhatsAppConnectionState> {
    const isTestMode = options.testMode || process.env.SEND_MODE === 'test';
    const apiUrl = (
      options.apiUrl ||
      process.env.SANDESH_API_URL ||
      'https://whatsapp-backend.supremelinx.in/api/v1'
    ).replace(/\/$/, '');

    const apiKey = (options.apiKey || process.env.SANDESH_API_KEY || 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a').trim();
    const tenantId = (options.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7').trim();

    if (!apiKey) {
      return {
        isConnected: Boolean(isTestMode),
        status: isTestMode ? 'CONNECTED' : 'AUTH_FAILED',
        tenantId,
        error: 'SANDESH_API_KEY is not configured',
      };
    }

    try {
      const res = await fetch(`${apiUrl}/integrations/extractly/whatsapp/connection`, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          ...(tenantId ? { 'x-tenant-id': tenantId } : {}),
        },
      });

      if (res.ok) {
        const json = await res.json();
        const connData = json?.data?.data || json?.data || {};
        const isConnected = Boolean(connData.connected) || (isTestMode && connData.status === 'CONNECTED');
        const status = isConnected
          ? 'CONNECTED'
          : connData.status === 'DISCONNECTED' || connData.status === 'AUTH_FAILED'
          ? connData.status
          : 'DISCONNECTED';

        return {
          isConnected,
          status: isConnected ? 'CONNECTED' : 'WAITING_FOR_CONNECTION',
          connectionId: connData.connectionId || options.connectionId || null,
          phoneNumber: connData.phoneNumber || null,
          tenantId: connData.tenantId || tenantId,
          error: isConnected ? null : `WhatsApp connection is currently ${status}`,
        };
      }

      // If endpoint returned non-200
      return {
        isConnected: Boolean(isTestMode),
        status: isTestMode ? 'CONNECTED' : 'WAITING_FOR_CONNECTION',
        tenantId,
        error: `Downstream connection check returned HTTP ${res.status}`,
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      return {
        isConnected: Boolean(isTestMode),
        status: isTestMode ? 'CONNECTED' : 'WAITING_FOR_CONNECTION',
        tenantId,
        error: `Failed to query connection from WhatsApp Auto Sender: ${errMsg}`,
      };
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 2. RECIPIENT RESOLUTION & PRE-SEND CHECKS (Section 25, 26, 27)
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolves recipient phone, validates E.164, and verifies opt-out/duplicate rules.
   */
  public async resolveRecipient(
    leadId: number,
    tenantId: string,
    rawPhone: string,
    campaignId?: string | null
  ): Promise<{
    eligible: boolean;
    normalizedPhone?: string;
    failureReason?: DeliveryFailureReason;
    failureMessage?: string;
    business?: { id: number; name: string; phone?: string | null; city?: string | null; country?: string | null; leadStatus?: string | null; status?: string | null; userId?: number; messageSent?: boolean | null } | null;
  }> {
    const business = await prisma.business.findUnique({
      where: { id: leadId },
      include: {
        autoLogs: {
          where: { status: 'SENT' },
          take: 1,
        },
      },
    });

    if (!business) {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.INVALID_RECIPIENT,
        failureMessage: `Lead #${leadId} does not exist in database`,
      };
    }

    // Section 35: Tenant Isolation & Ownership Check
    if (tenantId && tenantId !== 'default' && tenantId !== process.env.SANDESH_TENANT_ID) {
      if (business.jobId && business.jobId.startsWith('tenant_') && !business.jobId.includes(tenantId)) {
        return {
          eligible: false,
          failureReason: DeliveryFailureReason.TENANT_MISMATCH,
          failureMessage: `Tenant isolation violation: Lead #${leadId} belongs to ${business.jobId} and cannot be sent via workspace ${tenantId}`,
        };
      }
    }

    // Section 26: Opt-Out Check
    const leadStatusUpper = (business.leadStatus || '').toUpperCase();
    const lifecycleUpper = (business.lifecycleStatus || '').toUpperCase();
    const isOptedOut =
      leadStatusUpper === 'LOST' ||
      lifecycleUpper === 'OPTED_OUT' ||
      lifecycleUpper === 'DO_NOT_CONTACT' ||
      lifecycleUpper === 'BLOCKED' ||
      business.status === 'ARCHIVED';

    if (isOptedOut) {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.OPTED_OUT,
        failureMessage: `Lead #${leadId} is marked as ${business.lifecycleStatus || business.leadStatus || 'OPTED_OUT'}`,
        business,
      };
    }

    // Section 25: Phone Validation & E.164 Normalization
    const phoneToClean = rawPhone || business.phone || '';
    const normalizedPhone = normalizePhoneNumberSync(phoneToClean, {
      city: business.city,
      country: business.country || 'India',
    });

    const isE164 = /^\+[1-9]\d{6,14}$/.test(normalizedPhone);
    if (!normalizedPhone || !isE164) {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.INVALID_RECIPIENT,
        failureMessage: `Phone '${phoneToClean}' cannot be normalized to international E.164`,
        business,
      };
    }

    // Section 27: Duplicate Outreach Check
    const hasSentLog = campaignId
      ? business.autoLogs.some((l) => l.message.includes(campaignId))
      : business.autoLogs.length > 0;
    const alreadySent = Boolean(business.messageSent) || hasSentLog;
    if (alreadySent) {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.DUPLICATE,
        failureMessage: `Lead #${leadId} has already received campaign message for ${campaignId || 'outreach'}`,
        business,
      };
    }

    // P6.3: WhatsApp Availability Verification (Section 11)
    let whatsappStatus: string = business.whatsappStatus || 'UNKNOWN';
    let checkError: string | null | undefined = business.whatsappCheckError;

    const isCacheValid = whatsappAvailabilityService.isCacheValid(
      business.whatsappCheckedAt,
      whatsappStatus
    );

    if (!isCacheValid || whatsappStatus === 'UNKNOWN') {
      const availResult = await whatsappAvailabilityService.checkAvailability(normalizedPhone, {
        leadId: business.id,
        context: {
          city: business.city,
          country: business.country || 'India',
          name: business.name,
        },
      });
      whatsappStatus = availResult.status;
      checkError = availResult.error;
    }

    if (whatsappStatus === 'NOT_AVAILABLE') {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.WHATSAPP_NOT_AVAILABLE,
        failureMessage: `Recipient phone '${normalizedPhone}' is not available on WhatsApp. Normal outreach skipped.`,
        business,
      };
    }

    if (whatsappStatus === 'CHECK_FAILED') {
      return {
        eligible: false,
        failureReason: DeliveryFailureReason.WHATSAPP_DISCONNECTED,
        failureMessage: `WhatsApp availability check failed: ${checkError || 'Provider session error'}. Sending suspended.`,
        business,
      };
    }

    return {
      eligible: true,
      normalizedPhone,
      business,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. IDEMPOTENCY KEY GENERATION (Section 23)
  // ─────────────────────────────────────────────────────────────

  public generateIdempotencyKey(params: {
    tenantId: string;
    pipelineRunId: string;
    leadId: number | string;
    messageId: string;
  }): string {
    const raw = `${params.tenantId}:${params.pipelineRunId}:${params.leadId}:${params.messageId}`;
    const hash = crypto.createHash('sha256').update(raw).digest('hex').substring(0, 16);
    return `ext_p58_${params.leadId}_${hash}`;
  }

  // ─────────────────────────────────────────────────────────────
  // 4. QUEUEING & SENDING PIPELINE (Section 2, 9, 10, 11, 13, 14, 21, 24)
  // ─────────────────────────────────────────────────────────────

  /**
   * Processes a batch of validated P5.7 messages through P5.8 delivery queue.
   */
  public async deliverValidatedMessages(params: {
    pipelineRunId: string;
    tenantId: string;
    messages: P58MessageInput[];
    policy?: Partial<SendingPolicyConfig>;
    campaignId?: string;
    runDate?: string;
  }): Promise<P58DeliveryHandoffPayload> {
    const { pipelineRunId, messages } = params;
    const tenantId = params.tenantId || process.env.SANDESH_TENANT_ID || 'default';
    const runDate = params.runDate || new Date().toISOString().split('T')[0];
    const campaignId = params.campaignId || `Campaign_${runDate}_${pipelineRunId}`;
    const policy: SendingPolicyConfig = { ...DefaultSendingPolicy, ...params.policy };

    logger.info('WHATSAPP_DELIVERY_STARTED', `Initiating P5.8 delivery for ${messages.length} messages`, {
      pipelineRunId,
      tenantId,
      count: messages.length,
      dailyLimit: policy.dailyLimit,
    });

    const metrics: WhatsAppDeliveryMetrics = {
      selected: messages.length,
      queued: 0,
      processing: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      skipped: 0,
      replies: 0,
      messagesAttempted: 0,
      retriesCount: 0,
    };

    const deliveryResults: OutboundDeliveryResult[] = [];
    const inboundReplies: InboundReplyRecord[] = [];

    // Step 1: Check WhatsApp Connection Status
    const connectionState = await this.checkConnection({
      tenantId,
      testMode: policy.testMode,
    });

    if (!connectionState.isConnected && !policy.testMode) {
      logger.warn('WHATSAPP_WAITING_FOR_CONNECTION', 'Delivery paused: WhatsApp is not connected', {
        status: connectionState.status,
        error: connectionState.error,
      });

      // Mark all messages as WAITING_FOR_CONNECTION in DB queue (do NOT fail permanently)
      for (const msg of messages) {
        const leadId = Number(msg.leadId);
        await this.persistOutboundStatus({
          tenantId,
          pipelineRunId,
          leadId,
          messageId: msg.messageId,
          internalStatus: InternalMessageStatus.WAITING_FOR_CONNECTION,
          phone: msg.recipient.phone,
          message: msg.message,
          failureReason: DeliveryFailureReason.WHATSAPP_DISCONNECTED,
        });

        metrics.queued++;
        deliveryResults.push({
          leadId,
          businessName: msg.businessName || `Lead #${leadId}`,
          phone: msg.recipient.phone,
          messageId: msg.messageId,
          status: WhatsAppDeliveryStatus.FAILED,
          internalStatus: InternalMessageStatus.WAITING_FOR_CONNECTION,
          failureReason: DeliveryFailureReason.WHATSAPP_DISCONNECTED,
        });
      }

      const report = this.buildReport(pipelineRunId, tenantId, runDate, campaignId, metrics);
      return {
        pipelineRunId,
        tenantId,
        campaignId,
        runDate,
        status: 'DELIVERY_WAITING_CONNECTION',
        metrics,
        report,
        deliveredMessages: deliveryResults,
        inboundReplies: [],
        handoffTo: 'P5.9_REPLY_PROCESSING',
        timestamp: new Date().toISOString(),
      };
    }

    // Step 2: Section 10 Daily Limit Enforcement
    // Never send more than configured dailyLimit or selected count
    const messagesToProcess = messages.slice(0, policy.dailyLimit);
    const effectiveTenantId = connectionState.tenantId || tenantId;

    for (const msgInput of messagesToProcess) {
      const leadId = Number(msgInput.leadId);
      const internalMessageId = msgInput.messageId;
      const idempotencyKey =
        msgInput.idempotencyKey ||
        this.generateIdempotencyKey({
          tenantId: effectiveTenantId,
          pipelineRunId,
          leadId,
          messageId: internalMessageId,
        });

      // Section 24: Concurrency Lock per Lead
      const lockKey = `p58_lock_${tenantId}_${leadId}`;
      if (this.activeLocks.has(lockKey)) {
        logger.warn('CONCURRENT_WORKER_BLOCKED', `Lead #${leadId} is already being processed by another worker`);
        metrics.skipped++;
        deliveryResults.push({
          leadId,
          businessName: msgInput.businessName || `Lead #${leadId}`,
          phone: msgInput.recipient.phone,
          messageId: internalMessageId,
          status: WhatsAppDeliveryStatus.SKIPPED_DUPLICATE,
          internalStatus: InternalMessageStatus.PROCESSING,
          isDuplicate: true,
        });
        continue;
      }

      this.activeLocks.add(lockKey);

      try {
        metrics.queued++;

        // Step A: Recipient Resolution & Safety Checks
        const resolution = await this.resolveRecipient(
          leadId,
          tenantId,
          msgInput.recipient.phone,
          campaignId
        );

        if (!resolution.eligible) {
          if (resolution.failureReason === DeliveryFailureReason.DUPLICATE) {
            metrics.skipped++;
            deliveryResults.push({
              leadId,
              businessName: msgInput.businessName || resolution.business?.name || `Lead #${leadId}`,
              phone: msgInput.recipient.phone,
              messageId: internalMessageId,
              status: WhatsAppDeliveryStatus.SKIPPED_DUPLICATE,
              internalStatus: InternalMessageStatus.QUEUED,
              failureReason: DeliveryFailureReason.DUPLICATE,
              isDuplicate: true,
            });
          } else if (resolution.failureReason === DeliveryFailureReason.OPTED_OUT) {
            metrics.skipped++;
            deliveryResults.push({
              leadId,
              businessName: msgInput.businessName || resolution.business?.name || `Lead #${leadId}`,
              phone: msgInput.recipient.phone,
              messageId: internalMessageId,
              status: WhatsAppDeliveryStatus.SKIPPED,
              internalStatus: InternalMessageStatus.QUEUED,
              failureReason: DeliveryFailureReason.OPTED_OUT,
            });
          } else if (resolution.failureReason === DeliveryFailureReason.WHATSAPP_NOT_AVAILABLE) {
            metrics.skipped++;
            deliveryResults.push({
              leadId,
              businessName: msgInput.businessName || resolution.business?.name || `Lead #${leadId}`,
              phone: msgInput.recipient.phone,
              messageId: internalMessageId,
              status: WhatsAppDeliveryStatus.SKIPPED,
              internalStatus: InternalMessageStatus.QUEUED,
              failureReason: DeliveryFailureReason.WHATSAPP_NOT_AVAILABLE,
            });
          } else if (resolution.failureReason === DeliveryFailureReason.TENANT_MISMATCH) {
            metrics.failed++;
            deliveryResults.push({
              leadId,
              businessName: msgInput.businessName || `Lead #${leadId}`,
              phone: msgInput.recipient.phone,
              messageId: internalMessageId,
              status: WhatsAppDeliveryStatus.FAILED,
              internalStatus: InternalMessageStatus.QUEUED,
              failureReason: DeliveryFailureReason.TENANT_MISMATCH,
            });
          } else {
            metrics.failed++;
            deliveryResults.push({
              leadId,
              businessName: msgInput.businessName || `Lead #${leadId}`,
              phone: msgInput.recipient.phone,
              messageId: internalMessageId,
              status: WhatsAppDeliveryStatus.FAILED,
              internalStatus: InternalMessageStatus.QUEUED,
              failureReason: DeliveryFailureReason.INVALID_RECIPIENT,
            });
          }
          continue;
        }

        const validPhone = resolution.normalizedPhone!;

        // Step B: Mark PROCESSING in queue
        metrics.processing++;
        await this.persistOutboundStatus({
          tenantId,
          pipelineRunId,
          leadId,
          messageId: internalMessageId,
          internalStatus: InternalMessageStatus.PROCESSING,
          phone: validPhone,
          message: msgInput.message,
        });

        // Step C: Section 11 & 13 Controlled Humanized Delay & Typing Simulation
        if (policy.typingEnabled && policy.typingDurationMs > 0 && !policy.testMode) {
          logger.info('TYPING_SIMULATION_ACTIVE', `Simulating typing presence for ${policy.typingDurationMs}ms`, {
            leadId,
            duration: policy.typingDurationMs,
          });
          await new Promise((r) => setTimeout(r, Math.min(policy.typingDurationMs, 2000)));
        }

        // Section 11 Rate controller delay
        const minD = policy.minDelayMs || 1000;
        const maxD = policy.maxDelayMs || 2500;
        const delay = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
        if (delay > 0 && !policy.testMode) {
          await new Promise((r) => setTimeout(r, Math.min(delay, 1500)));
        }

        // Step D: Send through WhatsApp Auto Sender (Section 14 & 21)
        metrics.messagesAttempted++;
        const sendOutcome = await this.dispatchWithRetry({
          tenantId: effectiveTenantId,
          pipelineRunId,
          leadId,
          messageId: internalMessageId,
          idempotencyKey,
          phone: validPhone,
          message: msgInput.message,
          businessName: msgInput.businessName || resolution.business?.name,
          campaignId,
          connectionId: connectionState.connectionId,
          maxRetries: policy.maxRetries,
          testMode: policy.testMode,
        });

        if (sendOutcome.success) {
          metrics.sent++;
          const sentAt = new Date().toISOString();

          // Section 15: Record SENT status & providerMessageId
          await this.persistOutboundStatus({
            tenantId,
            pipelineRunId,
            leadId,
            messageId: internalMessageId,
            internalStatus: InternalMessageStatus.READY_TO_SEND,
            deliveryStatus: WhatsAppDeliveryStatus.SENT,
            providerMessageId: sendOutcome.providerMessageId,
            phone: validPhone,
            message: msgInput.message,
            sentAt,
          });

          // Section 30: Record Audit Log (No Secrets)
          this.logAudit({
            tenantId,
            pipelineRunId,
            leadId,
            messageId: internalMessageId,
            whatsappSession: connectionState.connectionId,
            attempt: sendOutcome.attempt,
            status: 'SENT',
            providerMessageId: sendOutcome.providerMessageId,
            phoneNumber: validPhone,
            timestamp: sentAt,
          });

          // P4.6: Record lifecycle transition to SENT
          await leadLifecycleService
            .recordLifecycleTransition({
              leadId,
              tenantId,
              campaignId,
              targetStatus: LeadLifecycleStatus.SENT,
              eventType: 'MESSAGE_SENT',
              source: 'WHATSAPP_AUTO_SENDER',
              messageId: sendOutcome.providerMessageId,
              reason: `Outreach dispatched via WhatsApp Auto Sender (attempt ${sendOutcome.attempt})`,
              timestamp: new Date(sentAt),
            })
            .catch(() => null);

          // Update Business record
          await prisma.business.update({
            where: { id: leadId },
            data: {
              messageSent: true,
              lastMessageAt: new Date(sentAt),
              lifecycleStatus: LeadLifecycleStatus.SENT,
            },
          });

          deliveryResults.push({
            leadId,
            businessName: msgInput.businessName || resolution.business?.name || `Lead #${leadId}`,
            phone: validPhone,
            messageId: internalMessageId,
            providerMessageId: sendOutcome.providerMessageId,
            status: WhatsAppDeliveryStatus.SENT,
            internalStatus: InternalMessageStatus.READY_TO_SEND,
            sentAt,
          });
        } else {
          metrics.failed++;
          await this.persistOutboundStatus({
            tenantId,
            pipelineRunId,
            leadId,
            messageId: internalMessageId,
            internalStatus: InternalMessageStatus.QUEUED,
            deliveryStatus: WhatsAppDeliveryStatus.FAILED,
            failureReason: sendOutcome.failureReason,
            phone: validPhone,
            message: msgInput.message,
          });

          deliveryResults.push({
            leadId,
            businessName: msgInput.businessName || resolution.business?.name || `Lead #${leadId}`,
            phone: validPhone,
            messageId: internalMessageId,
            status: WhatsAppDeliveryStatus.FAILED,
            internalStatus: InternalMessageStatus.QUEUED,
            failureReason: sendOutcome.failureReason,
          });
        }
      } finally {
        this.activeLocks.delete(lockKey);
      }
    }

    // Step 3: Compute final metrics and summary report
    const finalStatus =
      metrics.sent === metrics.selected && metrics.selected > 0
        ? 'DELIVERY_COMPLETED'
        : metrics.sent > 0
        ? 'DELIVERY_PARTIAL'
        : 'DELIVERY_FAILED';

    const report = this.buildReport(pipelineRunId, tenantId, runDate, campaignId, metrics);

    logger.info('WHATSAPP_DELIVERY_FINISHED', `P5.8 completed: ${metrics.sent} sent, ${metrics.failed} failed, ${metrics.skipped} skipped`, {
      pipelineRunId,
      status: finalStatus,
      sent: metrics.sent,
    });

    return {
      pipelineRunId,
      tenantId,
      campaignId,
      runDate,
      status: finalStatus,
      metrics,
      report,
      deliveredMessages: deliveryResults,
      inboundReplies,
      handoffTo: 'P5.9_REPLY_PROCESSING',
      timestamp: new Date().toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 5. DISPATCH WITH RETRY FOR TRANSIENT FAILURES (Section 21 & 22)
  // ─────────────────────────────────────────────────────────────

  private async dispatchWithRetry(params: {
    tenantId: string;
    pipelineRunId: string;
    leadId: number;
    messageId: string;
    idempotencyKey: string;
    phone: string;
    message: string;
    businessName?: string;
    campaignId?: string;
    connectionId?: string | null;
    maxRetries?: number;
    testMode?: boolean;
  }): Promise<{
    success: boolean;
    providerMessageId?: string;
    attempt: number;
    failureReason?: DeliveryFailureReason;
    error?: string;
  }> {
    const maxRetries = params.maxRetries ?? DEFAULT_MAX_RETRIES;
    const isTestMode = params.testMode || process.env.SEND_MODE === 'test';

    let attempt = 0;
    while (attempt <= maxRetries) {
      attempt++;

      if (isTestMode) {
        return {
          success: true,
          providerMessageId: `wamid.test_${Date.now()}_${params.leadId}`,
          attempt,
        };
      }

      try {
        // Step A: Dispatch directly to Sandesh Real-Time WhatsApp Message API for immediate sending
        try {
          const contact = await findOrCreateSandeshContact({
            phoneNumber: params.phone,
            firstName: params.businessName || `Lead #${params.leadId}`,
          });

          let connectionId = params.connectionId;
          if (!connectionId) {
            const connections = await getSandeshConnections();
            const active = connections.find((c) => c.status === 'CONNECTED') || connections[0];
            if (active) connectionId = active.id;
          }

          if (contact && connectionId) {
            const sendRes = await sendSandeshMessage({
              connectionId,
              contactId: contact.id,
              content: params.message,
              idempotencyKey: params.idempotencyKey,
            });

            if (sendRes.success && sendRes.data) {
              const pMsgId = sendRes.data.messageId || sendRes.data.id || `snd_${Date.now()}_${params.leadId}`;
              return {
                success: true,
                providerMessageId: pMsgId,
                attempt,
              };
            }
          }
        } catch (directErr) {
          logger.warn('SANDESH_DIRECT_SEND_WARN', `Direct Sandesh send attempt encountered error: ${directErr instanceof Error ? directErr.message : String(directErr)}`);
        }

        // Step B: Fallback to lead handoff if direct dispatch did not complete
        const handoffResult = await handoffBusinessRecordToWhatsApp(
          {
            id: params.leadId,
            name: params.businessName || `Lead #${params.leadId}`,
            phone: params.phone,
            message: params.message,
            pipelineStage: 'OUTREACH_READY',
          } as ExtractlyBusinessInput,
          {
            tenantId: params.tenantId,
            campaignId: params.campaignId,
            whatsappConnectionId: params.connectionId,
          }
        );

        if (handoffResult.success) {
          return {
            success: true,
            providerMessageId: handoffResult.data.jobId || `wamid_${Date.now()}_${params.leadId}`,
            attempt,
          };
        }

        const isTransient = this.isTransientError(handoffResult.error.message || handoffResult.error.code);
        if (!isTransient || attempt > maxRetries) {
          return {
            success: false,
            attempt,
            failureReason: this.mapErrorCodeToFailureReason(handoffResult.error.code),
            error: handoffResult.error.message,
          };
        }

        // Exponential backoff: 200ms, 400ms, 800ms
        await new Promise((r) => setTimeout(r, 200 * Math.pow(2, attempt - 1)));
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const isTransient = this.isTransientError(errMsg);
        if (!isTransient || attempt > maxRetries) {
          return {
            success: false,
            attempt,
            failureReason: DeliveryFailureReason.NETWORK_ERROR,
            error: errMsg,
          };
        }
        await new Promise((r) => setTimeout(r, 200 * Math.pow(2, attempt - 1)));
      }
    }

    return {
      success: false,
      attempt,
      failureReason: DeliveryFailureReason.RATE_LIMIT,
      error: 'Max retries exhausted for transient failure',
    };
  }

  private isTransientError(errorText: string): boolean {
    const transientKeywords = [
      'timeout',
      'timed out',
      'econnreset',
      'socket',
      'rate limit',
      'downstream_error',
      '429',
      '503',
      '502',
    ];
    const text = String(errorText).toLowerCase();
    return transientKeywords.some((k) => text.includes(k));
  }

  private mapErrorCodeToFailureReason(code: string): DeliveryFailureReason {
    switch (code) {
      case 'INVALID_PHONE':
      case 'INVALID_LEAD':
        return DeliveryFailureReason.INVALID_RECIPIENT;
      case 'WHATSAPP_CONNECTION_NOT_FOUND':
        return DeliveryFailureReason.WHATSAPP_DISCONNECTED;
      case 'RATE_LIMITED':
        return DeliveryFailureReason.RATE_LIMIT;
      case 'TENANT_NOT_FOUND':
        return DeliveryFailureReason.TENANT_MISMATCH;
      default:
        return DeliveryFailureReason.API_ERROR;
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 6. DELIVERY EVENT HANDLING / TICKS (Section 17 & 18)
  // ─────────────────────────────────────────────────────────────

  /**
   * Consumes delivery status updates (Single Tick -> Double Tick -> Blue Tick)
   * from WhatsApp Auto Sender webhooks/events.
   */
  public async handleDeliveryEvent(payload: {
    tenantId: string;
    leadId?: number | string;
    providerMessageId?: string;
    messageId?: string;
    eventType: 'message.sent' | 'message.delivered' | 'message.read' | 'message.failed';
    timestamp?: string | Date;
    failureReason?: string;
  }): Promise<{ success: boolean; leadId?: number; status: WhatsAppDeliveryStatus }> {
    const timestamp = payload.timestamp ? new Date(payload.timestamp) : new Date();

    // Determine normalized delivery status
    let deliveryStatus: WhatsAppDeliveryStatus;
    let lifecycleTarget: LeadLifecycleStatus;

    if (payload.eventType === 'message.delivered') {
      deliveryStatus = WhatsAppDeliveryStatus.DELIVERED;
      lifecycleTarget = LeadLifecycleStatus.DELIVERED;
    } else if (payload.eventType === 'message.read') {
      deliveryStatus = WhatsAppDeliveryStatus.READ;
      lifecycleTarget = LeadLifecycleStatus.READ;
    } else if (payload.eventType === 'message.failed') {
      deliveryStatus = WhatsAppDeliveryStatus.FAILED;
      lifecycleTarget = LeadLifecycleStatus.LOST;
    } else {
      deliveryStatus = WhatsAppDeliveryStatus.SENT;
      lifecycleTarget = LeadLifecycleStatus.SENT;
    }

    // Resolve lead by ID or providerMessageId
    let leadId = payload.leadId ? Number(payload.leadId) : undefined;
    if (!leadId && payload.providerMessageId) {
      const log = await prisma.autosenderLog.findFirst({
        where: {
          message: { contains: payload.providerMessageId },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (log) {
        leadId = log.businessId;
      }
    }

    if (!leadId) {
      return { success: false, status: deliveryStatus };
    }

    // Update AutosenderLog
    await prisma.autosenderLog.create({
      data: {
        businessId: leadId,
        userId: 1,
        phone: 'WHATSAPP_EVENT',
        message: `Status updated to ${deliveryStatus} (providerId: ${payload.providerMessageId || 'N/A'})`,
        status: deliveryStatus,
        error: payload.failureReason || null,
        createdAt: timestamp,
      },
    });

    // Update Business Lifecycle
    await prisma.business.update({
      where: { id: leadId },
      data: {
        lifecycleStatus: lifecycleTarget,
      },
    });

    // Record lifecycle transition event
    await leadLifecycleService
      .recordLifecycleTransition({
        leadId,
        tenantId: payload.tenantId,
        targetStatus: lifecycleTarget,
        eventType: payload.eventType.toUpperCase().replace('.', '_'),
        source: 'WHATSAPP_EVENT',
        messageId: payload.providerMessageId || payload.messageId || null,
        reason: `WhatsApp status transition: ${deliveryStatus}`,
        timestamp,
      })
      .catch(() => null);

    return {
      success: true,
      leadId,
      status: deliveryStatus,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 7. INBOUND REPLY HANDLING (Section 19)
  // ─────────────────────────────────────────────────────────────

  /**
   * Connects inbound WhatsApp reply to lead, campaign, and timeline history.
   */
  public async handleInboundReply(payload: {
    tenantId: string;
    leadId: number | string;
    contactPhone?: string;
    content: string;
    messageId?: string;
    replyToMessageId?: string | null;
    campaignId?: string | null;
    receivedAt?: string | Date;
  }): Promise<{
    success: boolean;
    leadId: number;
    timelineId?: number;
    replyRecord: InboundReplyRecord;
  }> {
    const leadId = Number(payload.leadId);
    const receivedAt = payload.receivedAt ? new Date(payload.receivedAt) : new Date();

    const business = await prisma.business.findUnique({
      where: { id: leadId },
    });

    if (!business) {
      throw new Error(`Lead #${leadId} not found`);
    }

    // 1. Update Business leadStatus to REPLIED (never automatically WON/INTERESTED)
    await prisma.business.update({
      where: { id: leadId },
      data: {
        leadStatus: 'REPLIED',
        lifecycleStatus: LeadLifecycleStatus.REPLIED,
      },
    });

    // 2. Persist in conversation timeline
    const timeline = await prisma.timeline.create({
      data: {
        businessId: leadId,
        userId: business.userId,
        type: 'WHATSAPP',
        source: 'INBOUND_REPLY',
        content: payload.content || '[Inbound WhatsApp message]',
        createdAt: receivedAt,
      },
    });

    // 3. Record lifecycle transition event
    await leadLifecycleService
      .recordLifecycleTransition({
        leadId,
        tenantId: payload.tenantId,
        campaignId: payload.campaignId || business.jobId || null,
        targetStatus: LeadLifecycleStatus.REPLIED,
        eventType: 'LEAD_REPLIED',
        source: 'WHATSAPP_INBOUND',
        messageId: payload.messageId || null,
        reason: payload.content || 'Inbound customer WhatsApp response',
        timestamp: receivedAt,
        metadata: {
          replyToMessageId: payload.replyToMessageId || null,
          contactPhone: payload.contactPhone || business.phone,
        },
      })
      .catch(() => null);

    const replyRecord: InboundReplyRecord = {
      replyId: `rep_${Date.now()}_${leadId}`,
      tenantId: payload.tenantId,
      leadId,
      campaignId: payload.campaignId || business.jobId || null,
      contactPhone: payload.contactPhone || business.phone || '',
      content: payload.content,
      replyToMessageId: payload.replyToMessageId || null,
      receivedAt: receivedAt.toISOString(),
    };

    return {
      success: true,
      leadId,
      timelineId: timeline.id,
      replyRecord,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 8. PERSISTENCE & AUDIT LOGGING (Section 30)
  // ─────────────────────────────────────────────────────────────

  private async persistOutboundStatus(data: {
    tenantId: string;
    pipelineRunId: string;
    leadId: number;
    messageId: string;
    internalStatus: InternalMessageStatus;
    deliveryStatus?: WhatsAppDeliveryStatus;
    providerMessageId?: string | null;
    phone: string;
    message: string;
    failureReason?: DeliveryFailureReason | null;
    sentAt?: string | null;
  }) {
    try {
      await prisma.autosenderLog.create({
        data: {
          businessId: data.leadId,
          userId: 1,
          phone: data.phone,
          message: data.message,
          status: data.deliveryStatus || data.internalStatus,
          error: data.failureReason || null,
          createdAt: data.sentAt ? new Date(data.sentAt) : new Date(),
        },
      });
    } catch {
      // Non-fatal logging persistence failure
    }
  }

  private logAudit(record: OutboundMessageAuditRecord): void {
    logger.info('P58_AUDIT_LOG', `Outbound delivery audit: #${record.leadId} -> ${record.status}`, {
      tenantId: record.tenantId,
      pipelineRunId: record.pipelineRunId,
      leadId: record.leadId,
      messageId: record.messageId,
      attempt: record.attempt,
      status: record.status,
      providerMessageId: record.providerMessageId,
      timestamp: record.timestamp,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 9. DAILY CAMPAIGN REPORT (Section 32)
  // ─────────────────────────────────────────────────────────────

  public buildReport(
    pipelineRunId: string,
    tenantId: string,
    runDate: string,
    campaignId: string | undefined,
    metrics: WhatsAppDeliveryMetrics
  ): DailyCampaignReport {
    const deliveryRate = metrics.sent > 0 ? Math.round((metrics.delivered / metrics.sent) * 100) : 0;
    const readRate = metrics.delivered > 0 ? Math.round((metrics.read / metrics.delivered) * 100) : 0;
    const replyRate = metrics.delivered > 0 ? Math.round((metrics.replies / metrics.delivered) * 100) : 0;

    return {
      pipelineRunId,
      tenantId,
      campaignId,
      runDate,
      selected: metrics.selected,
      queued: metrics.queued,
      sent: metrics.sent,
      delivered: metrics.delivered,
      read: metrics.read,
      failed: metrics.failed,
      skipped: metrics.skipped,
      replies: metrics.replies,
      deliveryRatePercent: deliveryRate,
      readRatePercent: readRate,
      replyRatePercent: replyRate,
      timestamp: new Date().toISOString(),
    };
  }
}

export const whatsappDeliveryService = WhatsAppDeliveryService.getInstance();
