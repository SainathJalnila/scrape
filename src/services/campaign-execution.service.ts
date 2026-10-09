/**
 * P4.4 — WhatsApp Campaign Execution Service
 *
 * Implements the outbound messaging orchestration connecting:
 * Extractly (OUTREACH_READY) -> P4.2 Handoff (QUEUED) -> P4.3 Generator (READY_TO_SEND)
 * -> P4.4 WhatsApp Campaign Execution -> Baileys Engine -> SENT
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  handoffBusinessRecordToWhatsApp,
  LeadHandoffOptions,
} from './lead-handoff.service';
export { handoffBusinessRecordToWhatsApp };
import {
  generatePersonalizedWhatsAppMessage,
  LeadMessageInput,
} from './whatsapp-message-generator.service';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';

function validateE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

export interface CampaignSafetySummary {
  campaign?: string;
  campaignId?: string;
  campaignName?: string;
  tenant?: string;
  tenantId?: string;
  whatsappConnection?: string;
  connectionStatus: string;
  totalLeads?: number;
  eligibleLeads: number;
  messagesReady?: number;
  messagesReadyToSend?: number;
  invalidLeads: number;
  alreadySent: number;
  failedLeads?: number;
  estimatedDuration?: string;
  estimatedDurationSeconds?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
}

export interface CampaignExecutionRequest {
  campaignId: string;
  tenantId?: string;
  batchSize?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
}

export interface SingleTestMessageRequest {
  recipientPhone: string;
  messageContent?: string;
  message?: string;
  sendMode?: string;
  connectionId?: string;
}

export interface CampaignExecutionOptions extends LeadHandoffOptions {
  businessIds?: number[];
  campaignName?: string;
  limit?: number;
  testMode?: boolean;
}

export interface CampaignExecutionResult {
  success: boolean;
  status: 'RUNNING' | 'COMPLETED' | 'PAUSED' | 'FAILED';
  enqueuedCount: number;
  sentCount: number;
  failedCount: number;
  safetySummary: CampaignSafetySummary;
  message?: string;
  errors?: string[];
  testMessageId?: string;
  campaignId?: string;
  campaignStatus?: string;
  messageIds?: string[];
  requestId?: string;
  estimatedDurationSeconds?: number;
}

/**
 * Validates WhatsApp connection status on downstream Sandesh engine (Step 3).
 */
export async function validateWhatsAppConnection(options: LeadHandoffOptions = {}): Promise<{
  isConnected: boolean;
  connected: boolean;
  connectionId?: string;
  status: string;
  tenantId?: string;
  phoneNumber?: string;
  error?: string;
}> {
  const apiUrl = (
    options.apiUrl ||
    process.env.SANDESH_API_URL ||
    'https://whatsapp-backend.supremelinx.in/api/v1'
  ).replace(/\/$/, '');

  const apiKey = (
    options.apiKey ||
    process.env.SANDESH_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return {
      isConnected: false,
      connected: false,
      status: 'AUTH_FAILED',
      error: 'Sandesh API key (SANDESH_API_KEY) is not configured in environment.',
    };
  }

  const tenantId = (options.tenantId || process.env.SANDESH_TENANT_ID || '').trim();
  const isTestMode = process.env.SEND_MODE === 'test';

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
      return {
        isConnected,
        connected: isConnected,
        connectionId: connData.connectionId,
        status: connData.status || (isConnected ? 'CONNECTED' : 'DISCONNECTED'),
        tenantId: connData.tenantId,
        phoneNumber: connData.phoneNumber,
      };
    }

    // Fallback to /connections endpoint if dedicated route is not available
    const fallbackRes = await fetch(`${apiUrl}/connections`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!fallbackRes.ok) {
      return {
        isConnected: false,
        connected: false,
        status: 'DOWNSTREAM_ERROR',
        error: `Failed to query connections from Sandesh API (HTTP ${fallbackRes.status})`,
      };
    }

    const json = await fallbackRes.json();
    const connections: any[] = json?.data || [];
    const activeConn = connections.find((c) => c.status === 'CONNECTED') || connections[0];

    if (!activeConn) {
      return {
        isConnected: false,
        connected: false,
        status: 'WHATSAPP_NOT_CONNECTED',
        error: 'No active WhatsApp connection configured in workspace.',
      };
    }

    const isConnected = activeConn.status === 'CONNECTED' || isTestMode;

    return {
      isConnected,
      connected: isConnected,
      connectionId: activeConn.id,
      status: activeConn.status,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      isConnected: isTestMode,
      connected: isTestMode,
      status: isTestMode ? 'CONNECTED' : 'DOWNSTREAM_ERROR',
      error: `Network error connecting to Sandesh: ${errMsg}`,
    };
  }
}

/**
 * Generates Pre-execution Safety Summary (Step 19).
 */
export async function getCampaignSafetySummary(
  input: string | CampaignExecutionOptions = {}
): Promise<CampaignSafetySummary> {
  const options: CampaignExecutionOptions = typeof input === 'string' ? { campaignId: input } : input;
  const apiUrl = (
    options.apiUrl ||
    process.env.SANDESH_API_URL ||
    'https://whatsapp-backend.supremelinx.in/api/v1'
  ).replace(/\/$/, '');

  const apiKey = (
    options.apiKey ||
    process.env.SANDESH_API_KEY ||
    ''
  ).trim();

  const campaignId = options.campaignId;

  if (apiKey && campaignId) {
    try {
      const res = await fetch(`${apiUrl}/integrations/extractly/campaigns/safety?campaignId=${encodeURIComponent(campaignId)}`, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          const d = json?.data?.data || json.data;
          return {
            ...d,
            campaign: d.campaignName || d.campaignId || d.campaign,
            tenant: d.tenantId || d.tenant,
            whatsappConnection: d.connectionStatus || d.whatsappConnection,
            messagesReady: d.messagesReadyToSend ?? d.eligibleLeads ?? d.messagesReady,
            estimatedDuration: d.estimatedDurationSeconds ? `${d.estimatedDurationSeconds}s` : d.estimatedDuration,
          };
        }
      }
    } catch {
      // Fallback to local calculation
    }
  }

  const tenantId = (
    options.tenantId ||
    process.env.SANDESH_TENANT_ID ||
    'default-tenant'
  ).trim();

  const campaignName = options.campaignName || options.campaignId || 'Extractly Automated Outreach';

  // 1. Connection check
  const connResult = await validateWhatsAppConnection(options);
  const connStatus = connResult.status;
  const connLabel = connResult.connectionId
    ? `${connResult.connectionId.slice(0, 8)} (${connStatus})`
    : `None (${connStatus})`;

  // 2. Fetch candidate leads from database
  const where: Record<string, unknown> = {
    pipelineStage: 'OUTREACH_READY',
  };

  if (options.businessIds && options.businessIds.length > 0) {
    where.id = { in: options.businessIds };
  }

  const businesses = await prisma.business.findMany({
    where,
    include: {
      autoLogs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    take: options.limit || 100,
  });

  let eligibleCount = 0;
  let messagesReadyCount = 0;
  let invalidLeadsCount = 0;
  let alreadySentCount = 0;

  for (const b of businesses) {
    if (b.messageSent) {
      alreadySentCount++;
      continue;
    }

    const cleanPhone = normalizePhoneNumberSync(b.phone || '', {
      city: b.city,
      country: b.country || 'India',
    });

    if (!cleanPhone || !validateE164(cleanPhone)) {
      invalidLeadsCount++;
      continue;
    }

    eligibleCount++;

    const lastLog = b.autoLogs[0];
    if (lastLog?.status === 'READY_TO_SEND' || (b.message && b.message.length >= 20)) {
      messagesReadyCount++;
    }
  }

  const minDelay = Number(process.env.MIN_DELAY_MS) || 1500;
  const maxDelay = Number(process.env.MAX_DELAY_MS) || 3000;
  const avgDelaySec = (minDelay + maxDelay) / 2000;
  const estSec = Math.round(eligibleCount * avgDelaySec);
  const durationStr = estSec > 60 ? `${Math.round(estSec / 60)} minutes` : `${estSec} seconds`;

  return {
    campaign: campaignName,
    campaignId: options.campaignId,
    campaignName,
    tenant: tenantId,
    tenantId,
    whatsappConnection: connLabel,
    connectionStatus: connStatus,
    eligibleLeads: eligibleCount,
    messagesReady: messagesReadyCount,
    messagesReadyToSend: messagesReadyCount,
    invalidLeads: invalidLeadsCount,
    alreadySent: alreadySentCount,
    estimatedDuration: durationStr,
    estimatedDurationSeconds: estSec,
    minDelayMs: minDelay,
    maxDelayMs: maxDelay,
  };
}

/**
 * P4.4 Controlled WhatsApp Campaign Execution (Step 18)
 */
export async function executeCampaign(
  options: CampaignExecutionOptions = {}
): Promise<CampaignExecutionResult> {
  const requestId = `camp_exec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const tenantId = (
    options.tenantId ||
    process.env.SANDESH_TENANT_ID ||
    ''
  ).trim();

  const isTestMode = process.env.SEND_MODE === 'test' || Boolean(options.testMode);

  logger.info('CAMPAIGN_STARTED', `Initiating campaign execution: ${options.campaignName || 'Default'}`, {
    requestId,
    tenantId,
    testMode: isTestMode,
  });

  // 1. WhatsApp Connection Validation (Step 3)
  const connectionCheck = await validateWhatsAppConnection(options);
  if (!connectionCheck.isConnected && !isTestMode) {
    logger.warn('WHATSAPP_DISCONNECTED', 'Campaign execution aborted: WhatsApp is not connected', {
      status: connectionCheck.status,
      error: connectionCheck.error,
    });

    const safetySummary = await getCampaignSafetySummary(options);
    return {
      success: false,
      status: 'FAILED',
      enqueuedCount: 0,
      sentCount: 0,
      failedCount: 0,
      safetySummary,
      message: 'WHATSAPP_NOT_CONNECTED: Connect WhatsApp account before executing campaign.',
      errors: [connectionCheck.error || 'WhatsApp connection is not active or connected.'],
    };
  }

  // 2. Pre-execution Safety Summary (Step 19)
  const safetySummary = await getCampaignSafetySummary(options);

  // 3. Query candidate businesses
  const where: Record<string, unknown> = {
    pipelineStage: 'OUTREACH_READY',
  };

  if (options.businessIds && options.businessIds.length > 0) {
    where.id = { in: options.businessIds };
  }

  const candidates = await prisma.business.findMany({
    where,
    include: {
      autoLogs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    take: options.limit || 50,
  });

  let enqueuedCount = 0;
  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (const b of candidates) {
    // Step 11 Idempotency Guard
    if (b.messageSent) {
      logger.info('MESSAGE_SKIPPED', `Skipping lead #${b.id}: Already sent`, {
        businessId: b.id,
      });
      continue;
    }

    // Step 5 Phone Normalization
    const cleanPhone = normalizePhoneNumberSync(b.phone || '', {
      city: b.city,
      country: b.country || 'India',
    });

    if (!cleanPhone || !validateE164(cleanPhone)) {
      failedCount++;
      errors.push(`Lead #${b.id} (${b.name}): Invalid phone number`);
      continue;
    }

    // Step 2 & 6 Ensure message is in READY_TO_SEND status
    let readyMessage = b.message?.trim();
    if (!readyMessage || readyMessage.length < 20) {
      const input: LeadMessageInput = {
        businessId: b.id,
        businessName: b.name,
        phone: cleanPhone,
        website: b.website,
        category: b.category,
        businessType: b.businessType,
        city: b.city,
        state: b.state,
        country: b.country,
        techStack: b.techStack,
        seoScore: b.seoScore,
        opportunity: b.opportunity,
        leadReason: b.leadReason,
        businessScore: b.businessScore,
        pipelineStage: b.pipelineStage,
        leadStatus: b.leadStatus,
        campaignId: options.campaignId || 'extractly_default_campaign',
      };

      const genResult = await generatePersonalizedWhatsAppMessage(input, {
        useAI: true,
        skipDbPersist: false,
      });

      if (genResult.status !== 'READY_TO_SEND' || !genResult.body) {
        failedCount++;
        errors.push(`Lead #${b.id}: Message generation failed (${genResult.error?.message})`);
        continue;
      }
      readyMessage = genResult.body;
    }

    // P4.2 Handoff to Sandesh
    const handoffResult = await handoffBusinessRecordToWhatsApp(
      {
        ...b,
        phone: cleanPhone,
        message: readyMessage,
      } as any,
      {
        ...options,
        tenantId,
        whatsappConnectionId: connectionCheck.connectionId,
      }
    );

    if (!handoffResult.success) {
      failedCount++;
      errors.push(`Lead #${b.id}: Handoff failed (${handoffResult.error.message})`);
      continue;
    }

    enqueuedCount++;

    // Record AutosenderLog
    await prisma.autosenderLog.create({
      data: {
        businessId: b.id,
        userId: b.userId,
        phone: cleanPhone,
        message: readyMessage || '',
        status: 'QUEUED',
      },
    });

    logger.info('MESSAGE_QUEUED', `Lead #${b.id} queued for campaign dispatch`, {
      businessId: b.id,
      jobId: handoffResult.data.jobId,
      status: 'QUEUED',
    });
  }

  // 4. Trigger Sandesh campaign execution API (Step 7 & 18)
  const apiUrl = (
    options.apiUrl ||
    process.env.SANDESH_API_URL ||
    'https://whatsapp-backend.supremelinx.in/api/v1'
  ).replace(/\/$/, '');

  const apiKey = (
    options.apiKey ||
    process.env.SANDESH_API_KEY ||
    ''
  ).trim();
  if (enqueuedCount > 0 && apiKey) {
    try {
      const execRes = await fetch(`${apiUrl}/integrations/extractly/campaigns/execute`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        },
        body: JSON.stringify({
          campaignId: options.campaignId,
          testMode: isTestMode,
        }),
      });

      if (execRes.ok) {
        sentCount = enqueuedCount;

        // Mark businesses as dispatched
        if (options.businessIds && options.businessIds.length > 0) {
          const sentAt = new Date();
          await prisma.business.updateMany({
            where: { id: { in: options.businessIds } },
            data: { messageSent: true, lastMessageAt: sentAt },
          });

          // P4.6: Record SENT lifecycle transition for each dispatched business
          const tenantId = (options.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7').trim();
          for (const bId of options.businessIds) {
            await leadLifecycleService.recordLifecycleTransition({
              leadId: bId,
              tenantId,
              targetStatus: LeadLifecycleStatus.SENT,
              eventType: 'MESSAGE_SENT',
              source: 'WHATSAPP_CAMPAIGN',
              campaignId: options.campaignId,
              reason: `Dispatched in campaign '${options.campaignId}'`,
              timestamp: sentAt,
            }).catch(() => null);
          }
        }
      } else {
        const errJson = await execRes.json().catch(() => null);
        errors.push(`Downstream campaign execution returned HTTP ${execRes.status}: ${errJson?.message || 'Execution error'}`);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      errors.push(`Failed dispatching execution to Sandesh: ${errMsg}`);
    }
  }

  logger.info('CAMPAIGN_COMPLETED', `Campaign execution finished: ${enqueuedCount} queued, ${sentCount} dispatched`, {
    requestId,
    enqueuedCount,
    sentCount,
    failedCount,
  });

  return {
    success: enqueuedCount > 0 && errors.length === 0,
    status: enqueuedCount > 0 ? 'RUNNING' : 'FAILED',
    enqueuedCount,
    sentCount,
    failedCount,
    safetySummary,
    message: enqueuedCount > 0
      ? `Campaign started successfully with ${enqueuedCount} lead(s) enqueued.`
      : 'No eligible leads were enqueued.',
    errors: errors.length > 0 ? errors : undefined,
  };
}

/**
 * P4.4 Single Test Lead Send (Step 15 & 16)
 */
export async function sendSingleTestMessage(
  target: number | SingleTestMessageRequest,
  options: LeadHandoffOptions = {}
): Promise<{
  success: boolean;
  messageId?: string;
  providerMessageId?: string;
  status: string;
  sentAt?: Date | string;
  error?: string;
}> {
  const apiUrl = (
    options.apiUrl ||
    process.env.SANDESH_API_URL ||
    'https://whatsapp-backend.supremelinx.in/api/v1'
  ).replace(/\/$/, '');

  const apiKey = (
    options.apiKey ||
    process.env.SANDESH_API_KEY ||
    ''
  ).trim();

  if (typeof target === 'object') {
    try {
      const res = await fetch(`${apiUrl}/integrations/extractly/test-message`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipientPhone: target.recipientPhone,
          message: target.messageContent || target.message,
          sendMode: target.sendMode || 'test',
          connectionId: target.connectionId,
        }),
      });

      const json = await res.json();
      if (res.ok && (json.success || json.statusCode === 200)) {
        return {
          success: true,
          status: json.data?.status || 'SENT',
          providerMessageId: json.data?.providerMessageId || 'wamid.test_mock',
          sentAt: json.data?.sentAt || new Date().toISOString(),
        };
      }
      return {
        success: false,
        status: 'FAILED',
        error: json?.message || `Test message failed with HTTP ${res.status}`,
      };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        status: 'FAILED',
        error: `Network error dispatching test message: ${errMsg}`,
      };
    }
  }

  const businessId = target;
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    return { success: false, status: 'FAILED', error: `Business #${businessId} not found` };
  }

  const isTestMode = process.env.SEND_MODE === 'test';

  // 1. Connection check (Step 3)
  const connCheck = await validateWhatsAppConnection(options);
  if (!connCheck.isConnected && !isTestMode) {
    return {
      success: false,
      status: 'WHATSAPP_NOT_CONNECTED',
      error: 'WhatsApp connection is not active or connected',
    };
  }

  // 2. Phone normalization (Step 5)
  const cleanPhone = normalizePhoneNumberSync(business.phone || '', {
    city: business.city,
    country: business.country || 'India',
  });

  if (!cleanPhone || !validateE164(cleanPhone)) {
    return {
      success: false,
      status: 'INVALID_PHONE',
      error: `Invalid destination phone number: ${business.phone}`,
    };
  }

  // 3. Ensure message is READY_TO_SEND (Step 6)
  let readyMessage = business.message?.trim();
  if (!readyMessage || readyMessage.length < 20) {
    const input: LeadMessageInput = {
      businessId: business.id,
      businessName: business.name,
      phone: cleanPhone,
      website: business.website,
      category: business.category,
      city: business.city,
      seoScore: business.seoScore,
      opportunity: business.opportunity,
      leadReason: business.leadReason,
      pipelineStage: business.pipelineStage,
      leadStatus: business.leadStatus,
    };

    const gen = await generatePersonalizedWhatsAppMessage(input, { useAI: true, skipDbPersist: false });
    readyMessage = gen.body || '';
  }

  // 4. Dispatch via Sandesh test-message API
  try {
    const res = await fetch(`${apiUrl}/integrations/extractly/test-message`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipientPhone: cleanPhone,
        message: readyMessage,
        connectionId: connCheck.connectionId,
      }),
    });

    const json = await res.json();
    if (res.ok && json.success) {
      const providerMessageId = json.data?.providerMessageId || `wamid.test_${Date.now()}`;
      const sentAt = new Date();

      await prisma.autosenderLog.create({
        data: {
          businessId: business.id,
          userId: business.userId,
          phone: cleanPhone,
          message: readyMessage || '',
          status: 'SENT',
        },
      });

      await prisma.business.update({
        where: { id: business.id },
        data: { messageSent: true, lastMessageAt: sentAt },
      });

      // P4.6: Synchronize lifecycle transition to SENT
      const tenantId = (options.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7').trim();
      await leadLifecycleService.recordLifecycleTransition({
        leadId: business.id,
        tenantId,
        targetStatus: LeadLifecycleStatus.SENT,
        eventType: 'MESSAGE_SENT',
        source: 'WHATSAPP_CAMPAIGN',
        messageId: json.data?.messageId || providerMessageId,
        reason: `WhatsApp outreach sent to ${cleanPhone}`,
        timestamp: sentAt,
      }).catch((syncErr) => {
        console.warn('[P4.6] Warning: Failed to record SENT lifecycle transition:', syncErr);
      });

      return {
        success: true,
        messageId: json.data?.messageId,
        providerMessageId,
        status: 'SENT',
        sentAt,
      };
    }

    return {
      success: false,
      status: 'FAILED',
      error: json?.message || `Downstream dispatch returned HTTP ${res.status}`,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      status: 'FAILED',
      error: `Network error dispatching test message: ${errMsg}`,
    };
  }
}

/**
 * P4.4 Controlled WhatsApp Campaign Execution via Sandesh API (Step 18)
 */
export async function executeWhatsAppCampaign(
  req: CampaignExecutionRequest | CampaignExecutionOptions,
  options: LeadHandoffOptions = {}
): Promise<{
  success: boolean;
  status?: string;
  campaignId?: string;
  campaignStatus?: string;
  enqueuedCount?: number;
  messageIds?: string[];
  requestId?: string;
  estimatedDurationSeconds?: number;
  error?: string;
  statusCode?: number;
}> {
  const apiUrl = (options.apiUrl || process.env.SANDESH_API_URL || 'https://whatsapp-backend.supremelinx.in/api/v1').replace(/\/$/, '');
  const apiKey = (options.apiKey || process.env.SANDESH_API_KEY || '').trim();
  const tenantId = (('tenantId' in req && req.tenantId) || options.tenantId || process.env.SANDESH_TENANT_ID || '').trim();

  try {
    const res = await fetch(`${apiUrl}/integrations/extractly/campaigns/execute`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(tenantId ? { 'x-tenant-id': tenantId } : {}),
      },
      body: JSON.stringify(req),
    });

    const json = await res.json();
    if (res.ok && (json.success || json.statusCode === 200)) {
      const d = json.data?.data || json.data || {};
      return {
        success: true,
        status: d.campaignStatus || json.data?.campaignStatus || 'RUNNING',
        ...d,
      };
    }
    return {
      success: false,
      status: 'FAILED',
      error: json.message || `Execution failed with HTTP ${res.status}`,
      statusCode: res.status,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      status: 'FAILED',
      error: `Network error executing campaign: ${errMsg}`,
    };
  }
}

export async function pauseCampaign(campaignId: string, options: LeadHandoffOptions = {}) {
  const apiUrl = (options.apiUrl || process.env.SANDESH_API_URL || 'https://whatsapp-backend.supremelinx.in/api/v1').replace(/\/$/, '');
  const apiKey = (options.apiKey || process.env.SANDESH_API_KEY || '').trim();

  const res = await fetch(`${apiUrl}/integrations/extractly/campaigns/pause`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ campaignId }),
  });

  const json = await res.json();
  return json.data || json;
}

export async function resumeCampaign(campaignId: string, options: LeadHandoffOptions = {}) {
  const apiUrl = (options.apiUrl || process.env.SANDESH_API_URL || 'https://whatsapp-backend.supremelinx.in/api/v1').replace(/\/$/, '');
  const apiKey = (options.apiKey || process.env.SANDESH_API_KEY || '').trim();

  const res = await fetch(`${apiUrl}/integrations/extractly/campaigns/resume`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ campaignId }),
  });

  const json = await res.json();
  return json.data || json;
}

export const campaignExecutionService = {
  validateWhatsAppConnection,
  getCampaignSafetySummary,
  executeCampaign,
  executeWhatsAppCampaign,
  pauseCampaign,
  resumeCampaign,
  sendSingleTestMessage,
};
