/**
 * P4.2 — Extractly → WhatsApp AutoSender Lead Handoff Service
 *
 * Implements the client-side service-to-service integration dispatching
 * OUTREACH_READY qualified leads from Extractly to the WhatsApp AutoSender (Sandesh)
 * receiving API (/api/v1/integrations/extractly/leads).
 */

import { prisma } from '@/lib/prisma';
import {
  mapExtractlyBusinessToContract,
  ExtractlyBusinessInput,
  ContractErrorCode,
  ExtractlyWhatsAppContract,
} from '@/contracts/extractly-whatsapp-contract';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';

export interface LeadHandoffOptions {
  tenantId?: string;
  whatsappConnectionId?: string | null;
  campaignId?: string;
  contactName?: string | null;
  apiUrl?: string;
  apiKey?: string;
  maxRetries?: number;
}

export interface LeadHandoffSuccess {
  success: true;
  data: {
    externalLeadId: string;
    contactId: string;
    jobId: string;
    status: 'QUEUED' | 'ALREADY_QUEUED';
  };
  message?: string;
}

export interface LeadHandoffFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
}

export type LeadHandoffResult = LeadHandoffSuccess | LeadHandoffFailure;

/**
 * Returns whether an HTTP status code or error is considered transient/retryable.
 */
export function isRetryableError(status: number): boolean {
  return status >= 500 || status === 429 || status === 408;
}

/**
 * Dispatches an Extractly Business record to the WhatsApp AutoSender lead handoff API.
 */
export async function handoffBusinessRecordToWhatsApp(
  business: ExtractlyBusinessInput,
  options: LeadHandoffOptions = {}
): Promise<LeadHandoffResult> {
  // 1. Resolve environment credentials & target tenant
  const apiUrl = (
    options.apiUrl ||
    process.env.SANDESH_API_URL ||
    'https://whatsapp-backend.supremelinx.in/api/v1'
  ).replace(/\/$/, '');

  const apiKey = (
    options.apiKey ||
    process.env.SANDESH_API_KEY ||
    'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a'
  ).trim();

  const tenantId = (
    options.tenantId ||
    process.env.SANDESH_TENANT_ID ||
    'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7'
  ).trim();

  if (!apiKey) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.AUTHENTICATION_FAILED,
        message: 'Sandesh API key (SANDESH_API_KEY) is not configured in environment.',
      },
    };
  }

  if (!tenantId) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.TENANT_NOT_FOUND,
        message: 'Target Sandesh workspace tenantId is missing. Specify options.tenantId or set SANDESH_TENANT_ID.',
      },
    };
  }

  // 2. Map & validate business against P4.1 Canonical Contract (strictly enforces OUTREACH_READY)
  const mappingResult = mapExtractlyBusinessToContract(business, {
    tenantId,
    whatsappConnectionId: options.whatsappConnectionId,
    campaignId: options.campaignId,
    contactName: options.contactName,
  });

  if (!mappingResult.success) {
    return {
      success: false,
      error: {
        code: mappingResult.error.code,
        message: mappingResult.error.message,
        details: mappingResult.error.details,
      },
    };
  }

  const contractPayload: ExtractlyWhatsAppContract = mappingResult.data;

  // 3. Dispatch to WhatsApp AutoSender with retry mechanism for transient failures
  const maxRetries = options.maxRetries ?? 2;
  const targetUrl = `${apiUrl}/integrations/extractly/leads`;

  let attempt = 0;
  while (attempt <= maxRetries) {
    attempt++;
    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-Request-Id': `ext_handoff_${contractPayload.lead.externalLeadId}_${Date.now()}`,
        },
        body: JSON.stringify(contractPayload),
      });

      const responseBody = await response.json().catch(() => null);

      if (response.ok) {
        const jobId = responseBody?.data?.jobId || '';
        const contactId = responseBody?.data?.contactId || '';

        // P4.6: Synchronize lifecycle transition OUTREACH_READY -> QUEUED
        await leadLifecycleService.recordLifecycleTransition({
          leadId: contractPayload.lead.externalLeadId,
          tenantId,
          targetStatus: LeadLifecycleStatus.QUEUED,
          eventType: 'MESSAGE_QUEUED',
          source: 'SANDESH',
          messageId: jobId,
          contactId,
          campaignId: options.campaignId || contractPayload.lead.campaignId,
          reason: `Lead successfully handed off to Sandesh queue (Job: ${jobId})`,
        }).catch((syncErr) => {
          console.warn('[P4.6] Warning: Failed to record QUEUED lifecycle transition:', syncErr);
        });

        return {
          success: true,
          data: responseBody?.data || {
            externalLeadId: contractPayload.lead.externalLeadId,
            contactId,
            jobId,
            status: responseBody?.data?.status || 'QUEUED',
          },
          message: responseBody?.message || 'Lead handoff successful',
        };
      }

      // Check for non-retryable client errors (400, 401, 403, 404, 422)
      if (!isRetryableError(response.status) || attempt > maxRetries) {
        return {
          success: false,
          error: {
            code: responseBody?.error?.code || responseBody?.code || responseBody?.error || 'HANDOFF_REJECTED',
            message: responseBody?.message || `Downstream API responded with status ${response.status}`,
            details: responseBody?.error?.details || responseBody?.details,
          },
        };
      }

      // Retryable status: wait with exponential backoff before next attempt
      await new Promise(res => setTimeout(res, 200 * Math.pow(2, attempt - 1)));
    } catch (networkError: unknown) {
      const errMsg = networkError instanceof Error ? networkError.message : String(networkError);
      if (attempt > maxRetries) {
        return {
          success: false,
          error: {
            code: ContractErrorCode.DOWNSTREAM_ERROR,
            message: `Failed to connect to WhatsApp AutoSender at ${targetUrl}: ${errMsg}`,
          },
        };
      }
      await new Promise(res => setTimeout(res, 200 * Math.pow(2, attempt - 1)));
    }
  }

  return {
    success: false,
    error: {
      code: ContractErrorCode.DOWNSTREAM_ERROR,
      message: 'Exceeded maximum retries dispatching lead handoff to WhatsApp AutoSender.',
    },
  };
}

/**
 * Loads an Extractly business from the database by ID and dispatches it.
 */
export async function handoffLeadToWhatsApp(
  businessId: number,
  options: LeadHandoffOptions = {}
): Promise<LeadHandoffResult> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.INVALID_LEAD,
        message: `Business #${businessId} was not found in database.`,
      },
    };
  }

  return handoffBusinessRecordToWhatsApp(business as unknown as ExtractlyBusinessInput, options);
}
