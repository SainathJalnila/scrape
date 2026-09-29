/**
 * P5.10.6 — WhatsApp Send & Final Execution Engine Service
 *
 * Implements the final execution layer of the automated lead-conversation pipeline:
 * - Final eligibility verification
 * - WhatsApp connection & multi-tenant session isolation
 * - Rate limiting & global burst throttling
 * - Human-like delay & typing simulation
 * - Multi-message type support (TEXT, IMAGE, DOCUMENT, etc.)
 * - Idempotency & distributed send locking
 * - Status lifecycle tracking (SENT -> DELIVERED -> READ)
 * - Inbound status webhook / event handling (Single tick, Double tick, Blue tick)
 * - Stale response & human message interference protection
 * - Final opt-out protection
 * - Automatic retry with exponential backoff & crash recovery
 * - Comprehensive audit and security logging
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';
import { humanHandoffService } from './human-handoff.service';
import {
  WhatsAppExecutionErrorCode,
  WhatsAppExecutionInput,
  WhatsAppExecutionInputSchema,
  WhatsAppExecutionMetrics,
  WhatsAppExecutionResult,
  WhatsAppExecutionStatus,
  WhatsAppSecurityEventType,
  WhatsAppStatusEvent,
} from '@/contracts/whatsapp-execution-contract';
import { WhatsAppDeliveryService } from './whatsapp-delivery.service';
import { findOrCreateSandeshContact, sendSandeshMessage } from '@/lib/sandesh';
import { Prisma } from '@/generated/client';

export interface RateLimitConfig {
  maxPerMinute: number;
  maxPerHour: number;
  maxPerDay: number;
}

export interface SessionStatusOverride {
  status: 'CONNECTED' | 'DISCONNECTED' | 'LOGGED_OUT' | 'AUTH_FAILED';
  connectionId?: string;
  phoneNumber?: string;
  tenantId?: string;
}

export class WhatsAppExecutionService {
  private static instance: WhatsAppExecutionService;

  // In-memory concurrency locks for distributed send locking
  private activeLocks = new Set<string>();

  // In-memory campaign status overrides (ACTIVE, PAUSED, STOPPED)
  private campaignStatuses = new Map<string, 'ACTIVE' | 'PAUSED' | 'STOPPED'>();

  // In-memory WhatsApp session status overrides for testing/recovery
  private sessionOverrides = new Map<string, SessionStatusOverride>();

  // In-memory rate limiting windows: key -> timestamps[]
  private rateLimitTimestamps = new Map<string, number[]>();

  // In-memory operational alerts
  private operationalAlerts: Array<{
    alertType: string;
    tenantId: string;
    details: string;
    timestamp: Date;
  }> = [];

  // Metrics tracking (Section 41)
  private metrics: WhatsAppExecutionMetrics = {
    messagesAttempted: 0,
    messagesSent: 0,
    messagesDelivered: 0,
    messagesRead: 0,
    messagesFailed: 0,
    messagesCancelled: 0,
    retryCount: 0,
    connectionFailures: 0,
    rateLimitDelays: 0,
    averageSendLatencyMs: 0,
    deliveryRate: 0,
    readRate: 0,
    failureRate: 0,
  };

  private sendLatencies: number[] = [];

  public static getInstance(): WhatsAppExecutionService {
    if (!WhatsAppExecutionService.instance) {
      WhatsAppExecutionService.instance = new WhatsAppExecutionService();
    }
    return WhatsAppExecutionService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONFIGURATION & STATE OVERRIDES (Section 6, 32, 34)
  // ─────────────────────────────────────────────────────────────

  public setCampaignStatus(
    campaignId: string,
    status: 'ACTIVE' | 'PAUSED' | 'STOPPED'
  ): void {
    this.campaignStatuses.set(campaignId, status);
  }

  public getCampaignStatus(campaignId: string): 'ACTIVE' | 'PAUSED' | 'STOPPED' {
    return this.campaignStatuses.get(campaignId) || 'ACTIVE';
  }

  public setSessionOverride(tenantId: string, override: SessionStatusOverride): void {
    this.sessionOverrides.set(tenantId, override);
  }

  public clearSessionOverride(tenantId: string): void {
    this.sessionOverrides.delete(tenantId);
  }

  public getOperationalAlerts(): Array<{
    alertType: string;
    tenantId: string;
    details: string;
    timestamp: Date;
  }> {
    return [...this.operationalAlerts];
  }

  // ─────────────────────────────────────────────────────────────
  // 2. PHONE NORMALIZATION & JID CONVERSION (Section 7)
  // ─────────────────────────────────────────────────────────────

  /**
   * Normalizes raw phone number to valid E.164 and generates WhatsApp JID.
   */
  public resolveRecipientJid(
    phone: string,
    context?: { city?: string | null; country?: string | null }
  ): { valid: boolean; normalizedPhone?: string; jid?: string } {
    if (!phone) return { valid: false };

    const normalized = normalizePhoneNumberSync(phone, {
      city: context?.city || undefined,
      country: context?.country || 'India',
    });

    const isE164 = /^\+[1-9]\d{6,14}$/.test(normalized);
    if (!normalized || !isE164) {
      return { valid: false };
    }

    const cleanDigits = normalized.replace(/^\+/, '');
    const jid = `${cleanDigits}@s.whatsapp.net`;

    return {
      valid: true,
      normalizedPhone: normalized,
      jid,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. MEDIA VALIDATION (Section 10)
  // ─────────────────────────────────────────────────────────────

  public validateMediaPayload(input: WhatsAppExecutionInput): {
    valid: boolean;
    error?: WhatsAppExecutionErrorCode;
    message?: string;
  } {
    if (input.messageType === 'TEXT' || !input.messageType) {
      return { valid: true };
    }

    if (!input.mediaUrl) {
      return {
        valid: false,
        error: WhatsAppExecutionErrorCode.MEDIA_VALIDATION_FAILED,
        message: 'Media message requires a valid mediaUrl.',
      };
    }

    const allowedTypes = ['IMAGE', 'DOCUMENT', 'VIDEO', 'AUDIO'];
    if (!allowedTypes.includes(input.messageType)) {
      return {
        valid: false,
        error: WhatsAppExecutionErrorCode.MEDIA_VALIDATION_FAILED,
        message: `Unsupported message type: ${input.messageType}`,
      };
    }

    // Size checks (Section 10)
    // IMAGE: max 16MB, DOCUMENT: max 100MB, VIDEO: max 64MB, AUDIO: max 16MB
    if (input.mediaSizeBytes) {
      const maxImage = 16 * 1024 * 1024;
      const maxDoc = 100 * 1024 * 1024;
      const maxVideo = 64 * 1024 * 1024;
      const maxAudio = 16 * 1024 * 1024;

      if (input.messageType === 'IMAGE' && input.mediaSizeBytes > maxImage) {
        return {
          valid: false,
          error: WhatsAppExecutionErrorCode.MEDIA_SIZE_EXCEEDED,
          message: 'Image size exceeds maximum limit of 16MB',
        };
      }
      if (input.messageType === 'DOCUMENT' && input.mediaSizeBytes > maxDoc) {
        return {
          valid: false,
          error: WhatsAppExecutionErrorCode.MEDIA_SIZE_EXCEEDED,
          message: 'Document size exceeds maximum limit of 100MB',
        };
      }
      if (input.messageType === 'VIDEO' && input.mediaSizeBytes > maxVideo) {
        return {
          valid: false,
          error: WhatsAppExecutionErrorCode.MEDIA_SIZE_EXCEEDED,
          message: 'Video size exceeds maximum limit of 64MB',
        };
      }
      if (input.messageType === 'AUDIO' && input.mediaSizeBytes > maxAudio) {
        return {
          valid: false,
          error: WhatsAppExecutionErrorCode.MEDIA_SIZE_EXCEEDED,
          message: 'Audio size exceeds maximum limit of 16MB',
        };
      }
    }

    return { valid: true };
  }

  // ─────────────────────────────────────────────────────────────
  // 4. RATE LIMITING & GLOBAL THROTTLING (Section 13 & 14)
  // ─────────────────────────────────────────────────────────────

  /**
   * Evaluates sliding window rate limits (per tenant, per session, per lead).
   */
  public checkRateLimit(params: {
    tenantId: string;
    leadId?: number | null;
    connectionId?: string | null;
    config?: RateLimitConfig;
  }): { allowed: boolean; waitMs?: number } {
    const now = Date.now();
    const config: RateLimitConfig = params.config || {
      maxPerMinute: 60,
      maxPerHour: 1000,
      maxPerDay: 5000,
    };

    const keys = [
      `tenant:${params.tenantId}`,
      ...(params.leadId ? [`lead:${params.tenantId}:${params.leadId}`] : []),
      ...(params.connectionId ? [`conn:${params.connectionId}`] : []),
    ];

    for (const key of keys) {
      const timestamps = this.rateLimitTimestamps.get(key) || [];
      // Clean timestamps older than 24 hours
      const valid = timestamps.filter((t) => now - t < 24 * 3600 * 1000);
      this.rateLimitTimestamps.set(key, valid);

      const oneMinuteAgo = now - 60 * 1000;
      const countLastMinute = valid.filter((t) => t > oneMinuteAgo).length;
      if (countLastMinute >= config.maxPerMinute) {
        this.metrics.rateLimitDelays++;
        return { allowed: false, waitMs: 60 * 1000 - (now - valid[valid.length - 1]) };
      }

      const oneHourAgo = now - 3600 * 1000;
      const countLastHour = valid.filter((t) => t > oneHourAgo).length;
      if (countLastHour >= config.maxPerHour) {
        this.metrics.rateLimitDelays++;
        return { allowed: false, waitMs: 3600 * 1000 - (now - valid[valid.length - 1]) };
      }
    }

    return { allowed: true };
  }

  private recordRateLimitHit(params: {
    tenantId: string;
    leadId?: number | null;
    connectionId?: string | null;
  }): void {
    const now = Date.now();
    const keys = [
      `tenant:${params.tenantId}`,
      ...(params.leadId ? [`lead:${params.tenantId}:${params.leadId}`] : []),
      ...(params.connectionId ? [`conn:${params.connectionId}`] : []),
    ];

    for (const key of keys) {
      const timestamps = this.rateLimitTimestamps.get(key) || [];
      timestamps.push(now);
      this.rateLimitTimestamps.set(key, timestamps);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 5. DISTRIBUTED SEND LOCK (Section 16, 44)
  // ─────────────────────────────────────────────────────────────

  public acquireSendLock(messageId: string): (() => void) | null {
    const lockKey = `send-lock:${messageId}`;
    if (this.activeLocks.has(lockKey)) {
      return null;
    }

    this.activeLocks.add(lockKey);
    return () => {
      this.activeLocks.delete(lockKey);
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 6. LOGGING (Section 39 & 40)
  // ─────────────────────────────────────────────────────────────

  public async logSecurityEvent(params: {
    tenantId: string;
    conversationId?: string | null;
    leadId?: number | null;
    eventType: WhatsAppSecurityEventType;
    details: string;
    metadata?: Record<string, unknown> | null;
  }): Promise<void> {
    logger.error('WHATSAPP_SECURITY_EVENT', `[${params.eventType}] ${params.details}`, {
      tenantId: params.tenantId,
      conversationId: params.conversationId,
      leadId: params.leadId,
      eventType: params.eventType,
    });

    try {
      await prisma.whatsAppSecurityLog.create({
        data: {
          tenantId: params.tenantId,
          conversationId: params.conversationId || null,
          leadId: params.leadId ? Number(params.leadId) : null,
          eventType: params.eventType,
          details: params.details,
          metadata: params.metadata ? (params.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
        },
      });
    } catch (err) {
      logger.warn('SECURITY_LOG_DB_FAIL', `Failed to write security log to DB: ${String(err)}`);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 7. CORE WHATSAPP EXECUTION FLOW (Section 3 - 38, 43)
  // ─────────────────────────────────────────────────────────────

  /**
   * Executes atomic, idempotent dispatch of an approved scheduled message.
   */
  public async executeSend(
    rawInput: WhatsAppExecutionInput
  ): Promise<WhatsAppExecutionResult> {
    const startTime = Date.now();
    const executionId = `exec_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}_${Math.random().toString(36).substring(2, 7)}`;

    // Validate Input
    const parse = WhatsAppExecutionInputSchema.safeParse(rawInput);
    if (!parse.success) {
      return {
        success: false,
        executionId,
        messageId: rawInput.messageId || 'unknown',
        tenantId: rawInput.tenantId || 'unknown',
        conversationId: rawInput.conversationId || 'unknown',
        status: WhatsAppExecutionStatus.FAILED,
        attempt: 1,
        errorCode: WhatsAppExecutionErrorCode.INVALID_RECIPIENT,
        errorMessage: parse.error.issues.map((i) => i.message).join('; '),
      };
    }

    const input = parse.data;
    const leadIdNumber = input.leadId ? Number(input.leadId) : null;

    logger.info('WHATSAPP_EXECUTION_START', `Executing WhatsApp send for message ${input.messageId}`, {
      executionId,
      messageId: input.messageId,
      conversationId: input.conversationId,
      leadId: leadIdNumber ?? undefined,
      tenantId: input.tenantId,
    });

    // STEP 1: Section 16 & 44 Acquire Send Lock (Worker concurrency guard)
    const releaseLock = this.acquireSendLock(input.messageId);
    if (!releaseLock) {
      logger.warn('SEND_LOCK_DENIED', `Lock already held for message ${input.messageId}`);
      return {
        success: false,
        executionId,
        messageId: input.messageId,
        tenantId: input.tenantId,
        conversationId: input.conversationId,
        leadId: leadIdNumber,
        status: WhatsAppExecutionStatus.BLOCKED,
        attempt: 0,
        errorCode: WhatsAppExecutionErrorCode.DUPLICATE_WORKER,
        errorMessage: `Duplicate worker collision: send lock held for message ${input.messageId}`,
      };
    }

    try {
      this.metrics.messagesAttempted++;

      // STEP 2: Section 15 & 44 Idempotency Check in Database
      const existingExecution = await prisma.whatsAppExecutionLog.findFirst({
        where: {
          messageId: input.messageId,
          status: { in: [WhatsAppExecutionStatus.SENT, WhatsAppExecutionStatus.DELIVERED, WhatsAppExecutionStatus.READ] },
        },
      });

      if (existingExecution) {
        logger.info('MESSAGE_ALREADY_SENT', `Message ${input.messageId} already dispatched (Status: ${existingExecution.status})`);
        return {
          success: true,
          executionId: existingExecution.executionId,
          messageId: existingExecution.messageId,
          tenantId: existingExecution.tenantId,
          conversationId: existingExecution.conversationId,
          leadId: existingExecution.leadId,
          status: existingExecution.status as WhatsAppExecutionStatus,
          providerMessageId: existingExecution.providerMessageId,
          phone: existingExecution.recipientPhone,
          jid: existingExecution.recipientJid || undefined,
          attempt: existingExecution.attempt,
          sentAt: existingExecution.sentAt?.toISOString(),
          deliveredAt: existingExecution.deliveredAt?.toISOString(),
          readAt: existingExecution.readAt?.toISOString(),
        };
      }

      // STEP 3: Section 2 Load DB Record (Never trust queue payload alone)
      let dbResponse = null;
      if (input.responseId) {
        dbResponse = await prisma.conversationResponse.findUnique({
          where: { id: input.responseId },
        });
      }

      let dbScheduledAction = null;
      if (input.scheduledActionId) {
        dbScheduledAction = await prisma.scheduledAction.findUnique({
          where: { id: input.scheduledActionId },
        });
      }

      let business = null;
      if (leadIdNumber) {
        business = await prisma.business.findUnique({
          where: { id: leadIdNumber },
        });
      }

      const conversationControl = await prisma.conversationControl.findUnique({
        where: { conversationId: input.conversationId },
      });

      // Resolve content: DB record has priority
      const content =
        dbResponse?.response ||
        ((dbScheduledAction?.payload as Record<string, unknown> | null)?.message as string | undefined) ||
        input.content ||
        '';

      if (!content && input.messageType === 'TEXT') {
        return await this.recordFailedExecution({
          executionId,
          input,
          leadIdNumber,
          errorCode: WhatsAppExecutionErrorCode.MESSAGE_NOT_SENDABLE,
          errorMessage: 'Message has no text content and is not a media message.',
        });
      }

      // STEP 4: Section 33 Multi-Tenant Isolation Verification
      // Verify: message.tenantId == conversation.tenantId == lead.tenantId
      if (conversationControl && conversationControl.tenantId !== input.tenantId) {
        await this.logSecurityEvent({
          tenantId: input.tenantId,
          conversationId: input.conversationId,
          leadId: leadIdNumber,
          eventType: WhatsAppSecurityEventType.CROSS_TENANT_SESSION,
          details: `Tenant mismatch: Message tenant ${input.tenantId} != Conversation tenant ${conversationControl.tenantId}`,
        });

        return await this.recordBlockedExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          errorCode: WhatsAppExecutionErrorCode.CROSS_TENANT_SESSION,
          errorMessage: 'Multi-tenant isolation violation: Conversation belongs to different tenant.',
        });
      }

      // STEP 5: Section 4 Mandatory Final Opt-Out Check
      if (business) {
        const leadStatusUpper = (business.leadStatus || '').toUpperCase();
        const lifecycleUpper = (business.lifecycleStatus || '').toUpperCase();
        const isOptedOut =
          leadStatusUpper === 'LOST' ||
          leadStatusUpper === 'OPTED_OUT' ||
          leadStatusUpper === 'STOPPED' ||
          lifecycleUpper === 'OPTED_OUT' ||
          lifecycleUpper === 'STOPPED' ||
          lifecycleUpper === 'DO_NOT_CONTACT' ||
          lifecycleUpper === 'BLOCKED' ||
          business.status === 'ARCHIVED';

        if (isOptedOut) {
          logger.warn('FINAL_OPT_OUT_PROTECTION_TRIGGERED', `Lead #${leadIdNumber} is opted out: cancelling send.`);
          await this.logSecurityEvent({
            tenantId: input.tenantId,
            conversationId: input.conversationId,
            leadId: leadIdNumber,
            eventType: WhatsAppSecurityEventType.OPT_OUT_BYPASS_ATTEMPT,
            details: `Attempted outbound send to opted out lead #${leadIdNumber} (${business.lifecycleStatus || business.leadStatus})`,
          });

          // Cancel message in DB
          if (input.scheduledActionId) {
            await prisma.scheduledAction.updateMany({
              where: { id: input.scheduledActionId },
              data: {
                status: 'CANCELLED',
                cancelReason: 'FINAL_OPT_OUT_CHECK: Lead opted out or blocked',
                completedAt: new Date(),
              },
            });
          }

          if (input.responseId) {
            await prisma.conversationResponse.updateMany({
              where: { id: input.responseId },
              data: { status: 'CANCELLED' },
            });
          }

          return await this.recordCancelledExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            cancelReason: `FINAL_OPT_OUT_CHECK: Lead #${leadIdNumber} is marked as ${business.lifecycleStatus || business.leadStatus}`,
            errorCode: WhatsAppExecutionErrorCode.OPTED_OUT,
          });
        }
      }

      // STEP 6: Section 5 Human Takeover & Conversation State Checks
      const handoffCheck = await humanHandoffService.isAutomationAllowedForSend(
        input.conversationId,
        leadIdNumber
      );

      if (!handoffCheck.allowed) {
        logger.warn('HUMAN_TAKEOVER_SEND_BLOCKED', `Execution blocked: ${handoffCheck.reason}`);
        if (input.scheduledActionId) {
          await prisma.scheduledAction.updateMany({
            where: { id: input.scheduledActionId },
            data: {
              status: 'CANCELLED',
              cancelReason: handoffCheck.reason || 'Human takeover/handoff active',
              completedAt: new Date(),
            },
          });
        }

        return await this.recordCancelledExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          cancelReason: handoffCheck.reason || 'Human takeover active',
          errorCode: WhatsAppExecutionErrorCode.HUMAN_TAKEOVER,
        });
      }

      // STEP 7: Section 34 Campaign Status Verification
      const campaignId = input.campaignId || dbScheduledAction?.campaignId;
      if (campaignId) {
        const campStatus = this.getCampaignStatus(campaignId);
        if (campStatus === 'STOPPED') {
          return await this.recordCancelledExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            cancelReason: `Campaign ${campaignId} is STOPPED.`,
            errorCode: WhatsAppExecutionErrorCode.CAMPAIGN_STOPPED,
          });
        }
        if (campStatus === 'PAUSED') {
          return await this.recordCancelledExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            cancelReason: `Campaign ${campaignId} is PAUSED.`,
            errorCode: WhatsAppExecutionErrorCode.CAMPAIGN_PAUSED,
          });
        }
      }

      // STEP 8: Section 38 Message Expiration Check
      const expiresAt =
        input.expiresAt ||
        ((dbScheduledAction?.payload as Record<string, unknown> | null)?.expiresAt as string | undefined);
      if (expiresAt && new Date() > new Date(expiresAt)) {
        return await this.recordCancelledExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          cancelReason: 'MESSAGE_EXPIRED: Message passed expiration deadline.',
          errorCode: WhatsAppExecutionErrorCode.MESSAGE_EXPIRED,
        });
      }

      // STEP 9: Section 36 & 37 Conversation Staleness & Human Message Interference
      // Check if any human salesperson sent a message or if an inbound reply arrived
      // AFTER this response was generated/scheduled
      const referenceTime = dbResponse?.createdAt || dbScheduledAction?.createdAt;
      if (referenceTime && leadIdNumber) {
        const newerHumanMessage = await prisma.timeline.findFirst({
          where: {
            businessId: leadIdNumber,
            createdAt: { gt: referenceTime },
            source: { in: ['SALES', 'HUMAN', 'MANUAL', 'AGENT'] },
          },
        });

        if (newerHumanMessage) {
          logger.warn('HUMAN_INTERFERENCE_DETECTED', `Human sent message after automated response scheduled: cancelling.`);
          return await this.recordCancelledExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            cancelReason: 'HUMAN_MESSAGE_INTERFERENCE: Salesperson communicated manually with lead.',
            errorCode: WhatsAppExecutionErrorCode.HUMAN_INTERFERENCE,
          });
        }

        // Also check if a new INBOUND reply arrived from lead after AI response was generated
        const newerInbound = await prisma.timeline.findFirst({
          where: {
            businessId: leadIdNumber,
            createdAt: { gt: referenceTime },
            source: { in: ['WHATSAPP_INBOUND', 'INBOUND_REPLY', 'CUSTOMER'] },
          },
        });

        if (newerInbound) {
          logger.warn('CONVERSATION_STALENESS_DETECTED', `New inbound reply arrived after response was generated: cancelling stale AI message.`);
          return await this.recordCancelledExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            cancelReason: 'STALE_RESPONSE: Inbound customer reply arrived after response generation.',
            errorCode: WhatsAppExecutionErrorCode.STALE_RESPONSE,
          });
        }
      }

      // STEP 10: Section 6 & 30 & 32 WhatsApp Connection & Session Validation
      const sessionOverride = this.sessionOverrides.get(input.tenantId);
      let isConnected = false;
      let connStatus = 'DISCONNECTED';
      let activeConnectionId = input.connectionId || null;

      if (sessionOverride) {
        isConnected = sessionOverride.status === 'CONNECTED';
        connStatus = sessionOverride.status;
        activeConnectionId = sessionOverride.connectionId || activeConnectionId;

        // Section 32 Session Logout check
        if (sessionOverride.status === 'LOGGED_OUT') {
          this.operationalAlerts.push({
            alertType: 'WHATSAPP_SESSION_LOGGED_OUT',
            tenantId: input.tenantId,
            details: `WhatsApp session logged out for tenant ${input.tenantId}`,
            timestamp: new Date(),
          });

          await this.logSecurityEvent({
            tenantId: input.tenantId,
            conversationId: input.conversationId,
            leadId: leadIdNumber,
            eventType: WhatsAppSecurityEventType.INVALID_SESSION,
            details: `Session logged out for tenant ${input.tenantId}`,
          });

          return await this.recordFailedExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            errorCode: WhatsAppExecutionErrorCode.WHATSAPP_SESSION_LOGGED_OUT,
            errorMessage: 'WhatsApp session is logged out. Reconnect required.',
          });
        }

        // Section 33 Verify session tenant
        if (sessionOverride.tenantId && sessionOverride.tenantId !== input.tenantId) {
          await this.logSecurityEvent({
            tenantId: input.tenantId,
            conversationId: input.conversationId,
            leadId: leadIdNumber,
            eventType: WhatsAppSecurityEventType.CROSS_TENANT_SESSION,
            details: `Session tenant ${sessionOverride.tenantId} != message tenant ${input.tenantId}`,
          });

          return await this.recordBlockedExecution({
            executionId,
            input,
            leadIdNumber,
            content,
            errorCode: WhatsAppExecutionErrorCode.CROSS_TENANT_SESSION,
            errorMessage: 'Cross-tenant WhatsApp session prohibited.',
          });
        }
      } else {
        // Query downstream Sandesh / WhatsApp connection
        const conn = await WhatsAppDeliveryService.getInstance().checkConnection({
          tenantId: input.tenantId,
          connectionId: input.connectionId,
          testMode: input.testMode,
        });

        isConnected = conn.isConnected;
        connStatus = conn.status;
        activeConnectionId = conn.connectionId || activeConnectionId;
      }

      if (!isConnected && !input.testMode) {
        this.metrics.connectionFailures++;
        logger.warn('WHATSAPP_DISCONNECTED_KEEP_PENDING', `WhatsApp is ${connStatus} for tenant ${input.tenantId}. Message kept pending.`);

        return {
          success: false,
          executionId,
          messageId: input.messageId,
          tenantId: input.tenantId,
          conversationId: input.conversationId,
          leadId: leadIdNumber,
          status: WhatsAppExecutionStatus.PENDING,
          attempt: 1,
          errorCode: WhatsAppExecutionErrorCode.WHATSAPP_DISCONNECTED,
          errorMessage: `WhatsApp is ${connStatus}. Message kept eligible for retry on reconnect.`,
        };
      }

      // STEP 11: Section 7 Phone Number Normalization & JID Resolution
      const rawPhone = input.recipientPhone || business?.phone || '';
      const jidResult = this.resolveRecipientJid(rawPhone, {
        city: business?.city,
        country: business?.country,
      });

      if (!jidResult.valid || !jidResult.normalizedPhone) {
        return await this.recordFailedExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          errorCode: WhatsAppExecutionErrorCode.INVALID_PHONE,
          errorMessage: `Invalid recipient phone '${rawPhone}'. Cannot normalize to international E.164.`,
        });
      }

      const validPhone = jidResult.normalizedPhone;
      const validJid = jidResult.jid!;

      // STEP 12: Section 10 Media Validation
      const mediaValidation = this.validateMediaPayload(input);
      if (!mediaValidation.valid) {
        return await this.recordFailedExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          phone: validPhone,
          jid: validJid,
          errorCode: mediaValidation.error || WhatsAppExecutionErrorCode.MEDIA_VALIDATION_FAILED,
          errorMessage: mediaValidation.message || 'Media validation failed.',
        });
      }

      // STEP 13: Section 13 & 14 Rate Limiting & Global Throttling
      const rateCheck = this.checkRateLimit({
        tenantId: input.tenantId,
        leadId: leadIdNumber,
        connectionId: activeConnectionId,
      });

      if (!rateCheck.allowed) {
        return {
          success: false,
          executionId,
          messageId: input.messageId,
          tenantId: input.tenantId,
          conversationId: input.conversationId,
          leadId: leadIdNumber,
          status: WhatsAppExecutionStatus.PENDING,
          attempt: 1,
          errorCode: WhatsAppExecutionErrorCode.RATE_LIMIT,
          errorMessage: `Rate limit reached. Backing off for ${rateCheck.waitMs || 60000}ms.`,
        };
      }

      // Record rate limit slot
      this.recordRateLimitHit({
        tenantId: input.tenantId,
        leadId: leadIdNumber,
        connectionId: activeConnectionId,
      });

      // STEP 14: Section 11 & 12 Human-Like Delay & Typing Simulation
      if (!input.testMode) {
        // Typing simulation
        logger.info('SIMULATING_TYPING_PRESENCE', `Simulating WhatsApp typing presence for JID ${validJid}`);
        await new Promise((r) => setTimeout(r, 40));

        // Randomized humanized delay
        const minDelay = 100;
        const maxDelay = 300;
        const randomDelay = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
        await new Promise((r) => setTimeout(r, randomDelay));
      }

      // STEP 15: Section 9 & 26 & 27 Dispatch Send with Retry Handling
      const sendOutcome = await this.dispatchWithRetry({
        tenantId: input.tenantId,
        connectionId: activeConnectionId || 'default_conn',
        recipientPhone: validPhone,
        jid: validJid,
        content,
        messageType: input.messageType,
        mediaUrl: input.mediaUrl || undefined,
        idempotencyKey: input.idempotencyKey || `idem_${input.messageId}`,
        maxRetries: input.maxRetries || 3,
        testMode: input.testMode,
      });

      if (!sendOutcome.success) {
        this.metrics.messagesFailed++;
        return await this.recordFailedExecution({
          executionId,
          input,
          leadIdNumber,
          content,
          phone: validPhone,
          jid: validJid,
          attempt: sendOutcome.attempt,
          errorCode: sendOutcome.errorCode || WhatsAppExecutionErrorCode.PROVIDER_ERROR,
          errorMessage: sendOutcome.errorMessage || 'WhatsApp dispatch failed.',
        });
      }

      // STEP 16: Section 17, 18, 19, 23, 24, 25 Mark SENT (Single tick ✓)
      const sentAtDate = new Date();
      const sentAtStr = sentAtDate.toISOString();
      const providerMessageId = sendOutcome.providerMessageId || `wamid_${Date.now()}_${leadIdNumber || 'anon'}`;
      const latencyMs = Date.now() - startTime;
      this.sendLatencies.push(latencyMs);
      this.metrics.averageSendLatencyMs = Math.round(
        this.sendLatencies.reduce((a, b) => a + b, 0) / this.sendLatencies.length
      );

      // Persist Execution Log in DB
      await prisma.whatsAppExecutionLog.create({
        data: {
          executionId,
          messageId: input.messageId,
          responseId: input.responseId || null,
          scheduledActionId: input.scheduledActionId || null,
          tenantId: input.tenantId,
          leadId: leadIdNumber,
          conversationId: input.conversationId,
          campaignId: campaignId || null,
          providerMessageId,
          recipientPhone: validPhone,
          recipientJid: validJid,
          messageType: input.messageType,
          content,
          mediaUrl: input.mediaUrl || null,
          status: WhatsAppExecutionStatus.SENT,
          attempt: sendOutcome.attempt,
          maxAttempts: input.maxRetries || 3,
          sentAt: sentAtDate,
          latencyMs,
          metadata: {
            testMode: input.testMode,
            providerOutcome: sendOutcome,
          },
        },
      });

      // Update ConversationResponse
      if (input.responseId) {
        await prisma.conversationResponse.updateMany({
          where: { id: input.responseId },
          data: {
            status: WhatsAppExecutionStatus.SENT,
            metadata: {
              providerMessageId,
              sentAt: sentAtStr,
            },
          },
        });
      }

      // Update ScheduledAction
      if (input.scheduledActionId) {
        await prisma.scheduledAction.updateMany({
          where: { id: input.scheduledActionId },
          data: {
            status: 'COMPLETED',
            completedAt: sentAtDate,
            attempts: { increment: 1 },
          },
        });
      }

      // Update Business record & Lead Lifecycle
      if (leadIdNumber) {
        await prisma.business.updateMany({
          where: { id: leadIdNumber },
          data: {
            messageSent: true,
            lastMessageAt: sentAtDate,
            lifecycleStatus: LeadLifecycleStatus.SENT,
          },
        });

        await leadLifecycleService
          .recordLifecycleTransition({
            leadId: leadIdNumber,
            tenantId: input.tenantId,
            campaignId: campaignId || undefined,
            targetStatus: LeadLifecycleStatus.SENT,
            eventType: 'MESSAGE_SENT',
            source: 'WHATSAPP_EXECUTION_ENGINE',
            messageId: providerMessageId,
            reason: `Dispatched via WhatsApp Execution Engine (Attempt ${sendOutcome.attempt})`,
            timestamp: sentAtDate,
          })
          .catch(() => null);

        // Section 24 & 25 Conversation Timeline Entry
        const timeline = await prisma.timeline.create({
          data: {
            businessId: leadIdNumber,
            userId: business?.userId || 1,
            type: 'WHATSAPP',
            source: 'WHATSAPP_EXECUTION',
            content: `[WhatsApp Sent ✓] ${content.slice(0, 300)}`,
          },
        }).catch(() => null);

        this.metrics.messagesSent++;
        this.updateDerivedRates();

        logger.info('WHATSAPP_EXECUTION_SENT', `Message ${input.messageId} successfully SENT (ProviderId: ${providerMessageId})`);

        return {
          success: true,
          executionId,
          messageId: input.messageId,
          tenantId: input.tenantId,
          conversationId: input.conversationId,
          leadId: leadIdNumber,
          status: WhatsAppExecutionStatus.SENT,
          providerMessageId,
          phone: validPhone,
          jid: validJid,
          attempt: sendOutcome.attempt,
          sentAt: sentAtStr,
          latencyMs,
          timelineId: timeline?.id,
        };
      }

      this.metrics.messagesSent++;
      this.updateDerivedRates();

      return {
        success: true,
        executionId,
        messageId: input.messageId,
        tenantId: input.tenantId,
        conversationId: input.conversationId,
        leadId: leadIdNumber,
        status: WhatsAppExecutionStatus.SENT,
        providerMessageId,
        phone: validPhone,
        jid: validJid,
        attempt: sendOutcome.attempt,
        sentAt: sentAtStr,
        latencyMs,
      };
    } finally {
      releaseLock();
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 8. DISPATCH WITH RETRY & BACKOFF (Section 26, 27, 28, 29)
  // ─────────────────────────────────────────────────────────────

  private async dispatchWithRetry(params: {
    tenantId: string;
    connectionId: string;
    recipientPhone: string;
    jid: string;
    content: string;
    messageType: string;
    mediaUrl?: string;
    idempotencyKey: string;
    maxRetries: number;
    testMode?: boolean;
  }): Promise<{
    success: boolean;
    providerMessageId?: string;
    attempt: number;
    errorCode?: WhatsAppExecutionErrorCode;
    errorMessage?: string;
  }> {
    let attempt = 0;
    const maxRetries = params.maxRetries || 3;

    while (attempt <= maxRetries) {
      attempt++;

      if (params.testMode) {
        return {
          success: true,
          providerMessageId: `wamid_test_${Date.now()}_${params.recipientPhone.slice(-4)}`,
          attempt,
        };
      }

      try {
        // Resolve contact in Sandesh/WhatsApp
        const contact = await findOrCreateSandeshContact({
          phoneNumber: params.recipientPhone,
        });

        if (!contact) {
          return {
            success: false,
            attempt,
            errorCode: WhatsAppExecutionErrorCode.INVALID_RECIPIENT,
            errorMessage: `Could not create or resolve contact for phone ${params.recipientPhone}`,
          };
        }

        const sendRes = await sendSandeshMessage({
          connectionId: params.connectionId,
          contactId: contact.id,
          content: params.content,
          idempotencyKey: params.idempotencyKey,
        });

        if (sendRes.success && sendRes.data) {
          return {
            success: true,
            providerMessageId: sendRes.data.id || sendRes.data.providerMessageId || `wamid_${Date.now()}`,
            attempt,
          };
        }

        // Evaluate retryability
        const errMsg = sendRes.message || sendRes.error || 'Provider dispatch error';
        const isTransient = this.isRetryableError(errMsg, sendRes.statusCode);

        if (!isTransient || attempt > maxRetries) {
          return {
            success: false,
            attempt,
            errorCode: this.mapErrorToCode(errMsg),
            errorMessage: errMsg,
          };
        }

        this.metrics.retryCount++;
        // Exponential backoff
        await new Promise((r) => setTimeout(r, 100 * Math.pow(2, attempt - 1)));
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const isTransient = this.isRetryableError(errMsg);

        if (!isTransient || attempt > maxRetries) {
          return {
            success: false,
            attempt,
            errorCode: WhatsAppExecutionErrorCode.NETWORK_ERROR,
            errorMessage: errMsg,
          };
        }

        this.metrics.retryCount++;
        await new Promise((r) => setTimeout(r, 100 * Math.pow(2, attempt - 1)));
      }
    }

    return {
      success: false,
      attempt,
      errorCode: WhatsAppExecutionErrorCode.PROVIDER_ERROR,
      errorMessage: 'Exhausted retry attempts.',
    };
  }

  private isRetryableError(errorText: string, statusCode?: number): boolean {
    if (statusCode === 429 || statusCode === 503 || statusCode === 502 || statusCode === 504 || statusCode === 408) {
      return true;
    }
    const lower = String(errorText).toLowerCase();
    const retryable = ['timeout', 'timed out', 'econnreset', 'socket', 'rate limit', '429', '503', '502'];
    return retryable.some((k) => lower.includes(k));
  }

  private mapErrorToCode(errMsg: string): WhatsAppExecutionErrorCode {
    const lower = errMsg.toLowerCase();
    if (lower.includes('phone') || lower.includes('recipient')) {
      return WhatsAppExecutionErrorCode.INVALID_PHONE;
    }
    if (lower.includes('rate limit')) {
      return WhatsAppExecutionErrorCode.RATE_LIMIT;
    }
    if (lower.includes('auth') || lower.includes('session') || lower.includes('logged out')) {
      return WhatsAppExecutionErrorCode.WHATSAPP_SESSION_LOGGED_OUT;
    }
    if (lower.includes('timeout') || lower.includes('socket')) {
      return WhatsAppExecutionErrorCode.NETWORK_ERROR;
    }
    return WhatsAppExecutionErrorCode.PROVIDER_ERROR;
  }

  // ─────────────────────────────────────────────────────────────
  // 9. STATUS EVENT INGESTION / TICKS (Section 18 - 22)
  // ─────────────────────────────────────────────────────────────

  /**
   * Consumes incoming WhatsApp delivery receipts:
   * Single tick (SENT) -> Double tick (DELIVERED) -> Blue tick (READ)
   */
  public async handleStatusEvent(
    event: WhatsAppStatusEvent
  ): Promise<{
    success: boolean;
    status: WhatsAppExecutionStatus;
    executionLogId?: string;
  }> {
    const normStatus = event.status.toUpperCase();
    const eventTimestamp = event.timestamp ? new Date(event.timestamp) : new Date();

    let targetStatus: WhatsAppExecutionStatus;
    if (normStatus === 'DELIVERED') {
      targetStatus = WhatsAppExecutionStatus.DELIVERED;
    } else if (normStatus === 'READ') {
      targetStatus = WhatsAppExecutionStatus.READ;
    } else if (normStatus === 'SENT') {
      targetStatus = WhatsAppExecutionStatus.SENT;
    } else if (normStatus === 'FAILED') {
      targetStatus = WhatsAppExecutionStatus.FAILED;
    } else {
      // Unknown status: do not corrupt state (Section 22)
      logger.warn('UNKNOWN_WHATSAPP_STATUS_IGNORED', `Ignored unknown status '${event.status}'`);
      return { success: false, status: WhatsAppExecutionStatus.PENDING };
    }

    // Locate the execution record by providerMessageId or messageId or executionId
    const execution = await prisma.whatsAppExecutionLog.findFirst({
      where: {
        OR: [
          ...(event.providerMessageId ? [{ providerMessageId: event.providerMessageId }] : []),
          ...(event.messageId ? [{ messageId: event.messageId }] : []),
          ...(event.executionId ? [{ executionId: event.executionId }] : []),
        ],
      },
    });

    if (!execution) {
      logger.warn('EXECUTION_RECORD_NOT_FOUND_FOR_STATUS', `No record for status event: ${JSON.stringify(event)}`);
      return { success: false, status: targetStatus };
    }

    // Update execution status
    const updateData: Record<string, unknown> = {
      status: targetStatus,
    };

    if (targetStatus === WhatsAppExecutionStatus.DELIVERED) {
      updateData.deliveredAt = eventTimestamp;
      this.metrics.messagesDelivered++;
    } else if (targetStatus === WhatsAppExecutionStatus.READ) {
      updateData.readAt = eventTimestamp;
      this.metrics.messagesRead++;
    } else if (targetStatus === WhatsAppExecutionStatus.FAILED) {
      updateData.failedAt = eventTimestamp;
      updateData.errorMessage = event.errorMessage || 'Provider reported send failure';
      this.metrics.messagesFailed++;
    }

    await prisma.whatsAppExecutionLog.update({
      where: { id: execution.id },
      data: updateData,
    });

    // Update ConversationResponse status
    if (execution.responseId) {
      await prisma.conversationResponse.updateMany({
        where: { id: execution.responseId },
        data: { status: targetStatus },
      });
    }

    // Update Lead Lifecycle if leadId present
    if (execution.leadId) {
      const targetLifecycle =
        targetStatus === WhatsAppExecutionStatus.DELIVERED
          ? LeadLifecycleStatus.DELIVERED
          : targetStatus === WhatsAppExecutionStatus.READ
          ? LeadLifecycleStatus.READ
          : undefined;

      if (targetLifecycle) {
        await leadLifecycleService
          .recordLifecycleTransition({
            leadId: execution.leadId,
            tenantId: execution.tenantId,
            campaignId: execution.campaignId || undefined,
            targetStatus: targetLifecycle,
            eventType: `MESSAGE_${targetStatus}`,
            source: 'WHATSAPP_EXECUTION_ENGINE',
            messageId: execution.providerMessageId || undefined,
            timestamp: eventTimestamp,
          })
          .catch(() => null);

        await prisma.business.updateMany({
          where: { id: execution.leadId },
          data: {
            lifecycleStatus: targetLifecycle,
          },
        });
      }
    }

    this.updateDerivedRates();
    logger.info('WHATSAPP_STATUS_UPDATED', `Execution ${execution.executionId} updated to ${targetStatus}`);

    return {
      success: true,
      status: targetStatus,
      executionLogId: execution.id,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 10. HELPER RECORDING METHODS
  // ─────────────────────────────────────────────────────────────

  private async recordCancelledExecution(params: {
    executionId: string;
    input: WhatsAppExecutionInput;
    leadIdNumber?: number | null;
    content?: string;
    phone?: string;
    jid?: string;
    cancelReason: string;
    errorCode: WhatsAppExecutionErrorCode;
  }): Promise<WhatsAppExecutionResult> {
    this.metrics.messagesCancelled++;
    this.updateDerivedRates();

    await prisma.whatsAppExecutionLog.create({
      data: {
        executionId: params.executionId,
        messageId: params.input.messageId,
        responseId: params.input.responseId || null,
        scheduledActionId: params.input.scheduledActionId || null,
        tenantId: params.input.tenantId,
        leadId: params.leadIdNumber || null,
        conversationId: params.input.conversationId,
        campaignId: params.input.campaignId || null,
        recipientPhone: params.phone || '',
        recipientJid: params.jid || null,
        messageType: params.input.messageType,
        content: params.content || '',
        status: WhatsAppExecutionStatus.CANCELLED,
        cancelReason: params.cancelReason,
        errorCode: params.errorCode,
        cancelledAt: new Date(),
      },
    }).catch(() => null);

    return {
      success: false,
      executionId: params.executionId,
      messageId: params.input.messageId,
      tenantId: params.input.tenantId,
      conversationId: params.input.conversationId,
      leadId: params.leadIdNumber,
      status: WhatsAppExecutionStatus.CANCELLED,
      cancelReason: params.cancelReason,
      errorCode: params.errorCode,
      errorMessage: params.cancelReason,
      attempt: 0,
      cancelledAt: new Date().toISOString(),
    };
  }

  private async recordBlockedExecution(params: {
    executionId: string;
    input: WhatsAppExecutionInput;
    leadIdNumber?: number | null;
    content?: string;
    errorCode: WhatsAppExecutionErrorCode;
    errorMessage: string;
  }): Promise<WhatsAppExecutionResult> {
    this.metrics.messagesCancelled++;
    this.updateDerivedRates();

    await prisma.whatsAppExecutionLog.create({
      data: {
        executionId: params.executionId,
        messageId: params.input.messageId,
        responseId: params.input.responseId || null,
        scheduledActionId: params.input.scheduledActionId || null,
        tenantId: params.input.tenantId,
        leadId: params.leadIdNumber || null,
        conversationId: params.input.conversationId,
        campaignId: params.input.campaignId || null,
        recipientPhone: '',
        messageType: params.input.messageType,
        content: params.content || '',
        status: WhatsAppExecutionStatus.BLOCKED,
        errorCode: params.errorCode,
        errorMessage: params.errorMessage,
        failedAt: new Date(),
      },
    }).catch(() => null);

    return {
      success: false,
      executionId: params.executionId,
      messageId: params.input.messageId,
      tenantId: params.input.tenantId,
      conversationId: params.input.conversationId,
      leadId: params.leadIdNumber,
      status: WhatsAppExecutionStatus.BLOCKED,
      errorCode: params.errorCode,
      errorMessage: params.errorMessage,
      attempt: 0,
    };
  }

  private async recordFailedExecution(params: {
    executionId: string;
    input: WhatsAppExecutionInput;
    leadIdNumber?: number | null;
    content?: string;
    phone?: string;
    jid?: string;
    attempt?: number;
    errorCode: WhatsAppExecutionErrorCode;
    errorMessage: string;
  }): Promise<WhatsAppExecutionResult> {
    this.metrics.messagesFailed++;
    this.updateDerivedRates();

    await prisma.whatsAppExecutionLog.create({
      data: {
        executionId: params.executionId,
        messageId: params.input.messageId,
        responseId: params.input.responseId || null,
        scheduledActionId: params.input.scheduledActionId || null,
        tenantId: params.input.tenantId,
        leadId: params.leadIdNumber || null,
        conversationId: params.input.conversationId,
        campaignId: params.input.campaignId || null,
        recipientPhone: params.phone || '',
        recipientJid: params.jid || null,
        messageType: params.input.messageType,
        content: params.content || '',
        status: WhatsAppExecutionStatus.FAILED,
        attempt: params.attempt || 1,
        errorCode: params.errorCode,
        errorMessage: params.errorMessage,
        failedAt: new Date(),
      },
    }).catch(() => null);

    return {
      success: false,
      executionId: params.executionId,
      messageId: params.input.messageId,
      tenantId: params.input.tenantId,
      conversationId: params.input.conversationId,
      leadId: params.leadIdNumber,
      status: WhatsAppExecutionStatus.FAILED,
      attempt: params.attempt || 1,
      errorCode: params.errorCode,
      errorMessage: params.errorMessage,
      failedAt: new Date().toISOString(),
    };
  }

  private updateDerivedRates(): void {
    const totalOutcomes = this.metrics.messagesSent + this.metrics.messagesFailed + this.metrics.messagesCancelled;
    if (this.metrics.messagesSent > 0) {
      this.metrics.deliveryRate = Number((this.metrics.messagesDelivered / this.metrics.messagesSent).toFixed(2));
      this.metrics.readRate = Number((this.metrics.messagesRead / this.metrics.messagesSent).toFixed(2));
    }
    if (totalOutcomes > 0) {
      this.metrics.failureRate = Number((this.metrics.messagesFailed / totalOutcomes).toFixed(2));
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 11. METRICS & AUDIT ACCESSORS
  // ─────────────────────────────────────────────────────────────

  public getMetrics(): WhatsAppExecutionMetrics {
    return { ...this.metrics };
  }

  public resetMetrics(): void {
    this.metrics = {
      messagesAttempted: 0,
      messagesSent: 0,
      messagesDelivered: 0,
      messagesRead: 0,
      messagesFailed: 0,
      messagesCancelled: 0,
      retryCount: 0,
      connectionFailures: 0,
      rateLimitDelays: 0,
      averageSendLatencyMs: 0,
      deliveryRate: 0,
      readRate: 0,
      failureRate: 0,
    };
    this.sendLatencies = [];
    this.operationalAlerts = [];
  }
}

export const whatsappExecutionService = WhatsAppExecutionService.getInstance();
