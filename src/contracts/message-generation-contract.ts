/**
 * P5.7 — Personalized Message Generation Contract
 *
 * Defines canonical data contracts, interfaces, status enums, evidence models,
 * tenant brand voice configurations, quality validation rules, cost tracking,
 * and P5.8 handoff payloads for Extractly's evidence-based outreach message generation.
 */


export const P57_CONTRACT_VERSION = '1.0' as const;
export const PROMPT_VERSION = 'v1.0' as const;
export const MESSAGE_VERSION = 'whatsapp-outreach-v1' as const;

export const DEFAULT_MAX_MESSAGE_LENGTH = 500; // characters
export const DEFAULT_MAX_GENERATION_ATTEMPTS = 3;

// ─────────────────────────────────────────────────────────────
// 1. STATUS ENUMS
// ─────────────────────────────────────────────────────────────

export const MessageGenerationStatus = {
  PENDING: 'PENDING',
  GENERATING: 'GENERATING',
  GENERATED: 'GENERATED',
  VALIDATED: 'VALIDATED',
  FAILED: 'FAILED',
  REJECTED: 'REJECTED',
} as const;

export type MessageGenerationStatus =
  (typeof MessageGenerationStatus)[keyof typeof MessageGenerationStatus];

export const MessageApprovalStatus = {
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  NOT_REQUIRED: 'NOT_REQUIRED',
} as const;

export type MessageApprovalStatus =
  (typeof MessageApprovalStatus)[keyof typeof MessageApprovalStatus];

export const ApprovalMode = {
  AUTO_APPROVE: 'AUTO_APPROVE',
  MANUAL_REVIEW: 'MANUAL_REVIEW',
} as const;

export type ApprovalMode = (typeof ApprovalMode)[keyof typeof ApprovalMode];

export const MessageHandoffStatus = {
  READY_TO_SEND: 'READY_TO_SEND',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  FAILED: 'FAILED',
} as const;

export type MessageHandoffStatus =
  (typeof MessageHandoffStatus)[keyof typeof MessageHandoffStatus];

// ─────────────────────────────────────────────────────────────
// 2. TENANT & BRAND VOICE CONFIGURATION
// ─────────────────────────────────────────────────────────────

export type BrandTone = 'professional' | 'friendly' | 'direct';
export type SupportedLanguage = 'en' | 'mr' | 'hi';

export interface TenantBrandConfig {
  tenantId: string;
  companyName: string;
  services: string[];
  tone: BrandTone;
  language: SupportedLanguage;
  signature?: string | null;
  ctaPreference?: string | null;
  website?: string | null;
  contactEmail?: string | null;
  approvalMode: ApprovalMode;
  maxMessageLength: number;
  maxGenerationAttempts: number;
}

export const DefaultTenantBrandConfig: TenantBrandConfig = {
  tenantId: 'default',
  companyName: 'Extractly AI',
  services: [
    'Website Development',
    'Mobile Conversion Optimization',
    'Search Discovery & SEO',
    'WhatsApp Instant Chat Integration',
  ],
  tone: 'professional',
  language: 'en',
  signature: '— Team Extractly',
  ctaPreference: 'Would you be open to a quick look?',
  approvalMode: 'AUTO_APPROVE',
  maxMessageLength: DEFAULT_MAX_MESSAGE_LENGTH,
  maxGenerationAttempts: DEFAULT_MAX_GENERATION_ATTEMPTS,
};

// ─────────────────────────────────────────────────────────────
// 3. PERSONALIZATION & EVIDENCE SCHEMAS
// ─────────────────────────────────────────────────────────────

export interface PersonalizationTracking {
  businessName: boolean;
  contactName: boolean;
  location: boolean;
  technology: boolean;
  opportunity: boolean;
  evidence: boolean;
}

export interface LeadPersonalizationContext {
  leadId: string;
  businessId: number;
  businessName: string;
  contactName?: string | null;
  phone: string;
  normalizedPhone: string;
  website?: string | null;
  category?: string | null;
  businessType?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  techStack?: string | string[] | null;
  seoScore?: number | null;
  loadTime?: number | null;
  websiteStatus?: string | null;
  hasSSL?: boolean | null;
  hasTitle?: boolean | null;
  hasMeta?: boolean | null;
  rating?: number | null;
  reviewCount?: number | null;
  opportunity?: string | null;
  leadReason?: string | null;
  businessScore?: number | null;
  pipelineStage?: string | null;
  leadStatus?: string | null;
  existingOutreachMessage?: string | null;
  previousOutreachCount?: number;
  campaignId?: string | null;
  pipelineRunId: string;
  tenantConfig: TenantBrandConfig;
  primaryObservation: string;
  primaryOpportunity: string;
  recommendedService: string;
  businessValue: string;
  evidenceList: string[];
}

export interface StructuredAIMessageResponse {
  message: string;
  observation: string;
  opportunity: string;
  cta: string;
}

// ─────────────────────────────────────────────────────────────
// 4. VALIDATION RESULT
// ─────────────────────────────────────────────────────────────

export interface MessageValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  wordCount: number;
  charCount: number;
  hasCTA: boolean;
  hasPersonalization: boolean;
  hasUnsupportedClaims: boolean;
  hasUnresolvedPlaceholders: boolean;
  isDuplicate: boolean;
}

// ─────────────────────────────────────────────────────────────
// 5. GENERATED MESSAGE RECORD
// ─────────────────────────────────────────────────────────────

export interface GeneratedMessageRecord {
  messageId: string;
  leadId: string;
  businessId: number;
  pipelineRunId: string;
  tenantId: string;
  campaignId?: string | null;
  promptVersion: string;
  messageVersion: string;
  body: string;
  rawAIBody?: string;
  language: SupportedLanguage;
  wordCount: number;
  charCount: number;
  observation: string;
  opportunity: string;
  recommendedService: string;
  cta: string;
  personalization: PersonalizationTracking;
  sourceEvidence: string[];
  generationStatus: MessageGenerationStatus;
  validationStatus: 'VALID' | 'INVALID';
  validationErrors: string[];
  approvalStatus: MessageApprovalStatus;
  handoffStatus: MessageHandoffStatus;
  generationAttempts: number;
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
  generatedAt: string;
  approvedAt?: string;
}

// ─────────────────────────────────────────────────────────────
// 6. METRICS & COST TRACKING
// ─────────────────────────────────────────────────────────────

export interface MessageGenerationMetrics {
  totalSelected: number;
  generated: number;
  validated: number;
  rejected: number;
  regenerations: number;
  failed: number;
  readyToSend: number;
  pendingApproval: number;
}

export interface MessageGenerationCostTracking {
  aiRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  costPerMessage: number;
  costPerSelectedLead: number;
}

// ─────────────────────────────────────────────────────────────
// 7. P5.8 HANDOFF PAYLOAD
// ─────────────────────────────────────────────────────────────

export interface SingleLeadP58Handoff {
  pipelineRunId: string;
  tenantId: string;
  leadId: string;
  businessId: number;
  messageId: string;
  message: string;
  phone: string;
  normalizedPhone: string;
  businessName: string;
  status: 'READY_TO_SEND';
  promptVersion: string;
  messageVersion: string;
}

export interface MessageGenerationHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  selectedCount: number;
  generatedCount: number;
  validatedCount: number;
  rejectedCount: number;
  readyToSendCount: number;
  pendingApprovalCount: number;
  messages: GeneratedMessageRecord[];
  readyToSendLeads: SingleLeadP58Handoff[];
  metrics: MessageGenerationMetrics;
  costTracking: MessageGenerationCostTracking;
  status: 'GENERATION_COMPLETED' | 'GENERATION_PARTIAL' | 'GENERATION_FAILED';
  handoffTo: 'P5.8_WHATSAPP_DELIVERY';
  timestamp: string;
}

// ─────────────────────────────────────────────────────────────
// 8. INPUT PARAMS
// ─────────────────────────────────────────────────────────────

export interface MessageGenerationParams {
  pipelineRunId: string;
  tenantId: string;
  runDate?: string;
  leadIds: (string | number)[];
  userId?: number;
  campaignId?: string;
  tenantConfig?: Partial<TenantBrandConfig>;
  forceRegenerate?: boolean;
  useAI?: boolean;
  aiModel?: string;
  aiApiKey?: string;
  approvalMode?: ApprovalMode;
  maxMessageLength?: number;
  maxGenerationAttempts?: number;
  timeoutMs?: number;
  concurrency?: number;
}
