/**
 * P4.1 — Extractly → WhatsApp AutoSender Data Contract
 *
 * Canonical, versioned data contract governing the transfer of OUTREACH_READY
 * qualified leads from Extractly to the WhatsApp AutoSender (Sandesh) platform.
 *
 * Contract Version: 1.0
 */

import { z } from 'zod';
import { normalizePhoneNumberSync, PhoneContext } from '@/lib/phone-normalizer';
import crypto from 'crypto';

export const CONTRACT_VERSION = '1.0' as const;
export const CONTRACT_SOURCE = 'extractly' as const;

// ─────────────────────────────────────────────────────────────
// 1. ERROR CATEGORIES
// ─────────────────────────────────────────────────────────────

export const ContractErrorCode = {
  INVALID_LEAD: 'INVALID_LEAD',
  INVALID_PHONE: 'INVALID_PHONE',
  LEAD_NOT_OUTREACH_READY: 'LEAD_NOT_OUTREACH_READY',
  DUPLICATE_LEAD: 'DUPLICATE_LEAD',
  TENANT_NOT_FOUND: 'TENANT_NOT_FOUND',
  WHATSAPP_CONNECTION_NOT_FOUND: 'WHATSAPP_CONNECTION_NOT_FOUND',
  AUTHENTICATION_FAILED: 'AUTHENTICATION_FAILED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  RATE_LIMITED: 'RATE_LIMITED',
  DOWNSTREAM_ERROR: 'DOWNSTREAM_ERROR',
  TIMEOUT: 'TIMEOUT',
  UNKNOWN: 'UNKNOWN',
} as const;

export type ContractErrorCode = (typeof ContractErrorCode)[keyof typeof ContractErrorCode];

export interface ContractError {
  code: ContractErrorCode;
  message: string;
  details?: string[];
}

export type ContractValidationResult<T = ExtractlyWhatsAppContract> =
  | { success: true; data: T }
  | { success: false; error: ContractError };

// ─────────────────────────────────────────────────────────────
// 2. CANONICAL ZOD SCHEMAS & TYPES
// ─────────────────────────────────────────────────────────────

/**
 * Strict international E.164 phone number format (+<1-9><digits{6,14}>)
 */
export const E164PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, {
    message: 'Phone number must be a valid E.164 format (+<country_code><digits>, 7-15 digits total)',
  });

/**
 * Tenant / Workspace routing schema
 */
export const TenantRoutingSchema = z.object({
  tenantId: z.string().min(1, 'Target Sandesh tenantId (workspace) is required'),
  whatsappConnectionId: z.string().optional().nullable(),
});

export type TenantRouting = z.infer<typeof TenantRoutingSchema>;

/**
 * Business entity details
 */
export const BusinessEntitySchema = z.object({
  name: z.string().trim().min(1, 'Business name is required').max(255),
  website: z.string().url('Invalid website URL').nullable().optional(),
  phone: E164PhoneSchema,
  email: z.string().email('Invalid email address format').nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  country: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
});

export type BusinessEntity = z.infer<typeof BusinessEntitySchema>;

/**
 * Direct recipient contact details
 */
export const ContactEntitySchema = z.object({
  name: z.string().trim().max(150).nullable().optional(),
  phone: E164PhoneSchema,
  email: z.string().email('Invalid email address format').nullable().optional(),
});

export type ContactEntity = z.infer<typeof ContactEntitySchema>;

/**
 * Qualification outcome - strictly enforces OUTREACH_READY status
 */
export const QualificationContractSchema = z.object({
  status: z.literal('OUTREACH_READY', {
    message: "Qualification status must be strictly 'OUTREACH_READY'",
  }),
  score: z.number().min(0).max(100),
  isHotLead: z.boolean(),
  reason: z.string().min(3, 'Qualification reason must be documented'),
  opportunity: z.string().min(3, 'Opportunity rationale must be documented'),
});

export type QualificationContract = z.infer<typeof QualificationContractSchema>;

/**
 * Deep website analysis and technical findings
 */
export const AnalysisContractSchema = z.object({
  seoScore: z.number().min(0).max(100).nullable().optional(),
  technology: z.array(z.string()).nullable().optional(),
  websiteStatus: z.string().nullable().optional(),
  loadTime: z.number().nonnegative().nullable().optional(),
});

export type AnalysisContract = z.infer<typeof AnalysisContractSchema>;

/**
 * Outreach message contract
 * P4.1 supports "text" with extensibility reserved for "interactive", "image", "document", "template"
 */
export const OutreachMessageTypeSchema = z.enum([
  'text',
  'interactive',
  'image',
  'document',
  'template',
]);

export const TextOutreachContractSchema = z.object({
  messageType: z.literal('text'),
  message: z
    .string()
    .trim()
    .min(20, 'Outreach message must be at least 20 characters')
    .max(4000, 'Outreach message cannot exceed 4000 characters'),
  demoUrl: z.string().url('Invalid demo URL format').nullable().optional(),
});

export type OutreachContract = z.infer<typeof TextOutreachContractSchema>;

/**
 * Full Canonical Lead Payload
 */
export const LeadPayloadSchema = z.object({
  externalLeadId: z.string().min(1, 'externalLeadId is required'),
  externalBusinessId: z.string().min(1, 'externalBusinessId is required'),
  campaignId: z.string().min(1, 'campaignId is required'),
  business: BusinessEntitySchema,
  contact: ContactEntitySchema,
  qualification: QualificationContractSchema,
  analysis: AnalysisContractSchema,
  outreach: TextOutreachContractSchema,
});

export type LeadPayload = z.infer<typeof LeadPayloadSchema>;

/**
 * Root P4.1 Canonical Contract Envelope
 */
export const ExtractlyWhatsAppContractSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  source: z.literal(CONTRACT_SOURCE),
  idempotencyKey: z
    .string()
    .min(16, 'Idempotency key must be at least 16 characters')
    .max(128, 'Idempotency key cannot exceed 128 characters'),
  createdAt: z.string().datetime({ message: 'createdAt must be an ISO-8601 UTC timestamp' }),
  tenant: TenantRoutingSchema,
  lead: LeadPayloadSchema,
});

export type ExtractlyWhatsAppContract = z.infer<typeof ExtractlyWhatsAppContractSchema>;

// ─────────────────────────────────────────────────────────────
// 3. IDEMPOTENCY KEY GENERATION
// ─────────────────────────────────────────────────────────────

/**
 * Deterministically generates an idempotency key based on:
 * source system, tenant workspace, lead ID, and source campaign.
 */
export function generateContractIdempotencyKey(params: {
  tenantId: string;
  externalLeadId: string | number;
  campaignId: string | number;
}): string {
  const cleanTenant = String(params.tenantId).trim();
  const cleanLead = String(params.externalLeadId).trim();
  const cleanCampaign = String(params.campaignId).trim();

  const rawSeed = `ext:${cleanTenant}:${cleanLead}:${cleanCampaign}`;
  const hash = crypto.createHash('sha256').update(rawSeed).digest('hex').substring(0, 24);

  return `ext_lead_${cleanLead}_${cleanCampaign}_${hash}`;
}

// ─────────────────────────────────────────────────────────────
// 4. EXTRACTLY BUSINESS INPUT INTERFACE
// ─────────────────────────────────────────────────────────────

export interface ExtractlyBusinessInput {
  id?: number | null;
  userId?: number | null;
  jobId?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  category?: string | null;
  businessType?: string | null;
  pipelineStage?: string | null;
  leadStatus?: string | null;
  businessScore?: number | null;
  seoScore?: number | null;
  opportunity?: string | null;
  message?: string | null;
  isHotLead?: boolean | null;
  leadReason?: string | null;
  techStack?: string | string[] | null;
  websiteStatus?: string | null;
  loadTime?: number | null;
  demoUrl?: string | null;
}

export interface ContractMappingOptions {
  tenantId: string;
  campaignId?: string;
  whatsappConnectionId?: string | null;
  contactName?: string | null;
  defaultCountry?: string;
}

// ─────────────────────────────────────────────────────────────
// 5. MAPPING & TRANSFORMATION FUNCTION
// ─────────────────────────────────────────────────────────────

/**
 * Transforms an Extractly Business record into the canonical P4.1 data contract.
 * Strictly enforces business and stage validation before allowing serialization.
 */
export function mapExtractlyBusinessToContract(
  business: ExtractlyBusinessInput,
  options: ContractMappingOptions
): ContractValidationResult {
  // Step 6 Rule 1: Business and Lead Identity Existence
  if (!business || !business.id) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.INVALID_LEAD,
        message: 'Lead record is missing or has no valid unique identifier (id).',
      },
    };
  }

  // Step 6 Rule 2: Business name verification
  const businessName = (business.name || '').trim();
  if (!businessName) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: `Business #${business.id} has no valid name.`,
      },
    };
  }

  // Step 6 Rule 3: Pipeline Stage Verification (Must be OUTREACH_READY)
  const isOutreachReady =
    business.pipelineStage === 'OUTREACH_READY' || business.leadStatus === 'OUTREACH_READY';

  if (!isOutreachReady) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.LEAD_NOT_OUTREACH_READY,
        message: `Lead #${business.id} (${businessName}) has pipelineStage='${business.pipelineStage || 'UNKNOWN'}' and leadStatus='${business.leadStatus || 'UNKNOWN'}'. Only 'OUTREACH_READY' leads are eligible for WhatsApp AutoSender outreach.`,
      },
    };
  }

  // Step 6 Rule 4: Phone presence and strict E.164 normalization
  if (!business.phone || !business.phone.trim()) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.INVALID_PHONE,
        message: `Lead #${business.id} (${businessName}) does not have a phone number. Direct phone is required for WhatsApp outreach.`,
      },
    };
  }

  const phoneContext: PhoneContext = {
    name: businessName,
    city: business.city,
    state: business.state,
    country: business.country || options.defaultCountry,
    address: business.address,
  };

  const normalizedPhone = normalizePhoneNumberSync(business.phone, phoneContext);
  const isE164Valid = /^\+[1-9]\d{6,14}$/.test(normalizedPhone);

  if (!isE164Valid) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.INVALID_PHONE,
        message: `Phone number '${business.phone}' for Business #${business.id} could not be resolved to a valid international E.164 format. Result was: '${normalizedPhone}'.`,
      },
    };
  }

  // Step 6 Rule 5: Personalized message existence and length
  const message = (business.message || '').trim();
  if (!message || message.length < 20) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: `Lead #${business.id} personalized message is missing or too short (${message.length} chars). Minimum 20 characters required.`,
      },
    };
  }

  if (message.length > 4000) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: `Lead #${business.id} personalized message exceeds WhatsApp character limit of 4000 (length: ${message.length}).`,
      },
    };
  }

  // Step 10: Sandesh Tenant / Workspace Validation
  const tenantId = (options.tenantId || '').trim();
  if (!tenantId) {
    return {
      success: false,
      error: {
        code: ContractErrorCode.TENANT_NOT_FOUND,
        message: 'A valid Sandesh workspace tenantId is required for multi-tenant isolation.',
      },
    };
  }

  // Campaign resolution
  const campaignId = (options.campaignId || business.jobId || 'extractly_default_campaign').trim();

  // Normalize tech stack findings
  let technologyArray: string[] | null = null;
  if (Array.isArray(business.techStack)) {
    technologyArray = business.techStack.filter(Boolean);
  } else if (typeof business.techStack === 'string' && business.techStack.trim().length > 0) {
    try {
      const parsed = JSON.parse(business.techStack);
      if (Array.isArray(parsed)) {
        technologyArray = parsed.map(String).filter(Boolean);
      } else {
        technologyArray = business.techStack.split(',').map(s => s.trim()).filter(Boolean);
      }
    } catch {
      technologyArray = business.techStack.split(',').map(s => s.trim()).filter(Boolean);
    }
  }

  // Normalize website URL if present
  let cleanWebsite: string | null = null;
  if (business.website && business.website.trim().length > 0) {
    const rawWeb = business.website.trim();
    if (rawWeb.startsWith('http://') || rawWeb.startsWith('https://')) {
      cleanWebsite = rawWeb;
    } else {
      cleanWebsite = `https://${rawWeb}`;
    }
  }

  // Opportunity and Reason
  const opportunity = (business.opportunity || 'Digital outreach opportunity').trim();
  const leadReason = (business.leadReason || 'High priority qualified lead based on performance audit').trim();

  // Step 7: Deterministic Idempotency Key
  const idempotencyKey = generateContractIdempotencyKey({
    tenantId,
    externalLeadId: business.id,
    campaignId,
  });

  const payload: ExtractlyWhatsAppContract = {
    contractVersion: CONTRACT_VERSION,
    source: CONTRACT_SOURCE,
    idempotencyKey,
    createdAt: new Date().toISOString(),
    tenant: {
      tenantId,
      whatsappConnectionId: options.whatsappConnectionId || null,
    },
    lead: {
      externalLeadId: String(business.id),
      externalBusinessId: String(business.id),
      campaignId,
      business: {
        name: businessName,
        website: cleanWebsite,
        phone: normalizedPhone,
        email: business.email?.trim() || null,
        address: business.address?.trim() || null,
        city: business.city?.trim() || null,
        state: business.state?.trim() || null,
        country: business.country?.trim() || options.defaultCountry || null,
        category: business.category?.trim() || business.businessType?.trim() || null,
      },
      contact: {
        name: options.contactName?.trim() || businessName,
        phone: normalizedPhone,
        email: business.email?.trim() || null,
      },
      qualification: {
        status: 'OUTREACH_READY',
        score: Math.min(100, Math.max(0, business.businessScore ?? 75)),
        isHotLead: Boolean(business.isHotLead),
        reason: leadReason,
        opportunity,
      },
      analysis: {
        seoScore: business.seoScore ?? null,
        technology: technologyArray && technologyArray.length > 0 ? technologyArray : null,
        websiteStatus: business.websiteStatus || (cleanWebsite ? 'ACTIVE' : 'NO_WEBSITE'),
        loadTime: business.loadTime ? Number(business.loadTime) : null,
      },
      outreach: {
        messageType: 'text',
        message,
        demoUrl: business.demoUrl?.trim() || null,
      },
    },
  };

  // Final runtime schema verification
  const parseResult = ExtractlyWhatsAppContractSchema.safeParse(payload);
  if (!parseResult.success) {
    const errorIssues = parseResult.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: `Contract schema validation failed: ${errorIssues.join('; ')}`,
        details: errorIssues,
      },
    };
  }

  return {
    success: true,
    data: parseResult.data,
  };
}

// ─────────────────────────────────────────────────────────────
// 6. VALIDATION & SERIALIZATION HELPERS
// ─────────────────────────────────────────────────────────────

/**
 * Validates any arbitrary incoming payload against the canonical P4.1 contract.
 */
export function validateContractPayload(payload: unknown): ContractValidationResult {
  const result = ExtractlyWhatsAppContractSchema.safeParse(payload);
  if (!result.success) {
    const details = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: 'Invalid contract payload structure',
        details,
      },
    };
  }
  return {
    success: true,
    data: result.data,
  };
}

/**
 * Serializes canonical contract object to compact JSON string.
 */
export function serializeContractPayload(contract: ExtractlyWhatsAppContract): string {
  return JSON.stringify(contract);
}

/**
 * Deserializes JSON string and validates against the canonical contract.
 */
export function deserializeContractPayload(jsonString: string): ContractValidationResult {
  try {
    const parsed = JSON.parse(jsonString);
    return validateContractPayload(parsed);
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: {
        code: ContractErrorCode.VALIDATION_FAILED,
        message: `Failed to parse JSON string: ${errorMsg}`,
      },
    };
  }
}
