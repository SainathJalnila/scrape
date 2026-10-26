/**
 * Extractly Opportunities Engine — Canonical Contracts & Validation
 *
 * Defines strict TypeScript types and Zod schemas for:
 * - Opportunity categories (Job Postings, Public Hiring Posts, Project Requests)
 * - Configurable search profiles
 * - Source adapter inputs and responses
 * - Normalized opportunity records
 * - Email qualification states and audit evidence
 * - Publication freshness and confidence
 * - Search run telemetry, counters, and lifecycle states
 */

import { z } from 'zod';

// ============================================================================
// 1. ENUMS & CONSTANTS
// ============================================================================

export const OpportunityCategoryEnum = {
  JOB_POSTING: 'JOB_POSTING',
  PUBLIC_HIRING_POST: 'PUBLIC_HIRING_POST',
  PROJECT_REQUEST: 'PROJECT_REQUEST',
} as const;

export type OpportunityCategory =
  (typeof OpportunityCategoryEnum)[keyof typeof OpportunityCategoryEnum];

export const OpportunityStatusEnum = {
  DISCOVERED: 'DISCOVERED',
  QUALIFIED: 'QUALIFIED',
  EXCLUDED_NO_QUALIFYING_EMAIL: 'EXCLUDED_NO_QUALIFYING_EMAIL',
  EXCLUDED_LOW_INTENT: 'EXCLUDED_LOW_INTENT',
  EXCLUDED_OUTSIDE_WINDOW: 'EXCLUDED_OUTSIDE_WINDOW',
  EXCLUDED_CATEGORY_MISMATCH: 'EXCLUDED_CATEGORY_MISMATCH',
  EXCLUDED_DUPLICATE: 'EXCLUDED_DUPLICATE',
  EXCLUDED_BLOCKED: 'EXCLUDED_BLOCKED',
  CONTACTED: 'CONTACTED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type OpportunityStatus =
  (typeof OpportunityStatusEnum)[keyof typeof OpportunityStatusEnum];

export const RemoteTypeEnum = {
  REMOTE: 'REMOTE',
  HYBRID: 'HYBRID',
  ONSITE: 'ONSITE',
  UNKNOWN: 'UNKNOWN',
} as const;

export type RemoteType = (typeof RemoteTypeEnum)[keyof typeof RemoteTypeEnum];

export const PublicationWindowEnum = {
  PAST_24_HOURS: 'PAST_24_HOURS',
  PAST_3_DAYS: 'PAST_3_DAYS',
  PAST_7_DAYS: 'PAST_7_DAYS',
  PAST_30_DAYS: 'PAST_30_DAYS',
  ANY: 'ANY',
} as const;

export type PublicationWindow =
  (typeof PublicationWindowEnum)[keyof typeof PublicationWindowEnum];

export const PublicationDateConfidenceEnum = {
  CONFIRMED: 'CONFIRMED',
  ESTIMATED: 'ESTIMATED',
  UNKNOWN: 'UNKNOWN',
} as const;

export type PublicationDateConfidence =
  (typeof PublicationDateConfidenceEnum)[keyof typeof PublicationDateConfidenceEnum];

export const EmailRequirementPolicyEnum = {
  REQUIRE_ANY_VALID: 'REQUIRE_ANY_VALID',
  REQUIRE_CORPORATE_ONLY: 'REQUIRE_CORPORATE_ONLY',
  OPTIONAL: 'OPTIONAL',
} as const;

export type EmailRequirementPolicy =
  (typeof EmailRequirementPolicyEnum)[keyof typeof EmailRequirementPolicyEnum];

export const EmailQualificationStatusEnum = {
  VERIFIED_CORPORATE: 'VERIFIED_CORPORATE',
  VERIFIED_CONSUMER: 'VERIFIED_CONSUMER',
  SYNTAX_ONLY_VALID: 'SYNTAX_ONLY_VALID',
  REJECTED_INVALID_SYNTAX: 'REJECTED_INVALID_SYNTAX',
  REJECTED_DISPOSABLE_DOMAIN: 'REJECTED_DISPOSABLE_DOMAIN',
  REJECTED_NO_MX_ROUTE: 'REJECTED_NO_MX_ROUTE',
  REJECTED_GENERIC_PROVIDER: 'REJECTED_GENERIC_PROVIDER',
  REJECTED_OPTED_OUT: 'REJECTED_OPTED_OUT',
  NOT_PROVIDED: 'NOT_PROVIDED',
} as const;

export type EmailQualificationStatus =
  (typeof EmailQualificationStatusEnum)[keyof typeof EmailQualificationStatusEnum];

export const SearchRunStatusEnum = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  PARTIAL: 'PARTIAL',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type SearchRunStatus =
  (typeof SearchRunStatusEnum)[keyof typeof SearchRunStatusEnum];

// ============================================================================
// 2. ZOD VALIDATION SCHEMAS
// ============================================================================

export const OpportunityCategorySchema = z.enum([
  OpportunityCategoryEnum.JOB_POSTING,
  OpportunityCategoryEnum.PUBLIC_HIRING_POST,
  OpportunityCategoryEnum.PROJECT_REQUEST,
]);

export const PublicationWindowSchema = z.enum([
  PublicationWindowEnum.PAST_24_HOURS,
  PublicationWindowEnum.PAST_3_DAYS,
  PublicationWindowEnum.PAST_7_DAYS,
  PublicationWindowEnum.PAST_30_DAYS,
  PublicationWindowEnum.ANY,
]);

export const EmailRequirementPolicySchema = z.enum([
  EmailRequirementPolicyEnum.REQUIRE_ANY_VALID,
  EmailRequirementPolicyEnum.REQUIRE_CORPORATE_ONLY,
  EmailRequirementPolicyEnum.OPTIONAL,
]);

export const RemoteTypeSchema = z.enum([
  RemoteTypeEnum.REMOTE,
  RemoteTypeEnum.HYBRID,
  RemoteTypeEnum.ONSITE,
  RemoteTypeEnum.UNKNOWN,
]);

export const PublicationDateConfidenceSchema = z.enum([
  PublicationDateConfidenceEnum.CONFIRMED,
  PublicationDateConfidenceEnum.ESTIMATED,
  PublicationDateConfidenceEnum.UNKNOWN,
]);

/**
 * Active Intent Rules Schema
 */
export const ActiveIntentRulesSchema = z.object({
  minConfidenceScore: z.number().min(0.0).max(1.0).default(0.6),
  requiredTriggerKeywords: z.array(z.string().min(1).max(50)).optional().default([]),
  negativeKeywords: z.array(z.string().min(1).max(50)).optional().default([]),
  excludeAgencies: z.boolean().default(false),
  minBudgetUsd: z.number().positive().optional(),
});

export type ActiveIntentRules = z.infer<typeof ActiveIntentRulesSchema>;

/**
 * Opportunity Search Profile Schema
 */
export const OpportunitySearchProfileSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.number().int().positive(),
  tenantId: z.string().min(1).default('default'),
  name: z.string().min(3, 'Profile name must be at least 3 characters').max(100),
  category: OpportunityCategorySchema.default(OpportunityCategoryEnum.PROJECT_REQUEST),
  keywords: z
    .array(z.string().min(1).max(50))
    .min(1, 'At least one search keyword is required')
    .max(30, 'Maximum 30 search keywords allowed'),
  negativeKeywords: z
    .array(z.string().min(1).max(50))
    .max(50, 'Maximum 50 negative keywords allowed')
    .optional()
    .default([]),
  location: z.string().max(100).optional().nullable(),
  publicationWindow: PublicationWindowSchema.default(PublicationWindowEnum.PAST_7_DAYS),
  activeIntentRules: ActiveIntentRulesSchema.default({
    minConfidenceScore: 0.6,
    requiredTriggerKeywords: [],
    negativeKeywords: [],
    excludeAgencies: false,
  }),
  emailPolicy: EmailRequirementPolicySchema.default(EmailRequirementPolicyEnum.REQUIRE_ANY_VALID),
  resultLimit: z
    .number()
    .int()
    .min(1, 'Result limit must be at least 1')
    .max(100, 'Result limit cannot exceed 100')
    .default(25),
  isEnabled: z.boolean().default(false),
  sources: z
    .array(z.string().min(1).max(50))
    .min(1, 'At least one source must be specified')
    .default(['MOCK_OPPORTUNITY_ADAPTER']),
});

export type OpportunitySearchProfileInput = z.infer<typeof OpportunitySearchProfileSchema>;

/**
 * Verified Email Evidence Schema
 */
export const EmailEvidenceSchema = z.object({
  rawEmail: z.string().email(),
  normalizedEmail: z.string().email(),
  snippet: z.string().max(200),
  sourceLocation: z.enum(['POST_BODY', 'STRUCTURED_FIELD', 'OFFICIAL_FEED', 'CONTACT_SECTION']),
  sourceUrl: z.string().url().or(z.string().min(1)),
  extractionMethod: z.literal('VERBATIM_SOURCE_REGEX'),
  extractedAt: z.string().datetime(),
  domain: z.string().min(1),
  domainType: z.enum(['CORPORATE', 'FREE_CONSUMER']),
  syntaxValid: z.boolean(),
  mxStatus: z.enum(['NOT_CHECKED', 'CONFIRMED', 'NO_MX_RECORDS', 'DNS_TIMEOUT', 'DNS_ERROR']),
  mxHosts: z.array(z.string()).default([]),
  isDisposable: z.boolean(),
  isBlocked: z.boolean(),
  qualificationStatus: z.nativeEnum(EmailQualificationStatusEnum),
  exclusionReason: z.string().optional().nullable(),
});

export type EmailEvidence = z.infer<typeof EmailEvidenceSchema>;

/**
 * Intent Evidence Schema
 */
export const IntentEvidenceSchema = z.object({
  score: z.number().min(0.0).max(1.0),
  matchedTriggers: z.array(z.string()),
  matchedNegativeKeywords: z.array(z.string()),
  detectedProjectType: z.string().optional(),
  detectedBudget: z
    .object({
      raw: z.string(),
      currency: z.string().optional(),
      amount: z.number().optional(),
    })
    .optional(),
  isQualified: z.boolean(),
  disqualificationReason: z.string().optional().nullable(),
});

export type IntentEvidence = z.infer<typeof IntentEvidenceSchema>;

/**
 * Outreach Draft Schema (Phase 3)
 */
export const OutreachDraftSchema = z.object({
  subject: z.string().min(1).max(250),
  body: z.string().min(1),
  targetEmail: z.string().email(),
  generatedAt: z.string().datetime(),
  status: z.enum(['DRAFT', 'REVIEWED', 'APPROVED']).default('DRAFT'),
  tone: z.enum(['PROFESSIONAL', 'CONSULTATIVE', 'DIRECT']).default('PROFESSIONAL'),
});

export type OutreachDraft = z.infer<typeof OutreachDraftSchema>;

/**
 * Source Capability Matrix Contract (Phase 3)
 */
export const SourceAccessStatusEnum = {
  ACTIVE_PERMITTED: 'ACTIVE_PERMITTED',
  RESTRICTED_COMMERCIAL: 'RESTRICTED_COMMERCIAL',
  UNAUTHORIZED: 'UNAUTHORIZED',
  OFFLINE_TEST: 'OFFLINE_TEST',
} as const;

export type SourceAccessStatus =
  (typeof SourceAccessStatusEnum)[keyof typeof SourceAccessStatusEnum];

export interface SourceCapability {
  sourceId: string;
  name: string;
  type: 'OFFICIAL_API' | 'PUBLIC_FEED' | 'AGGREGATOR' | 'MOCK';
  supportedCategories: OpportunityCategory[];
  accessStatus: SourceAccessStatus;
  attributionRequired: boolean;
  attributionText?: string;
  rateLimitGuidance: string;
  requiresPaidLicense: boolean;
  notes: string;
}

/**
 * Raw Source Opportunity Item (Produced by Source Adapters)
 */
export const SourceOpportunityItemSchema = z.object({
  sourceId: z.string().min(1),
  externalId: z.string().min(1),
  canonicalUrl: z.string().url().or(z.string().min(1)),
  category: OpportunityCategorySchema,
  title: z.string().min(1).max(300),
  sourceText: z.string().min(1),
  organizationName: z.string().max(150).optional().nullable(),
  authorName: z.string().max(100).optional().nullable(),
  authorProfileUrl: z.string().url().or(z.string().min(1)).optional().nullable(),
  authorHeadline: z.string().max(150).optional().nullable(),
  location: z.string().max(100).optional().nullable(),
  remoteType: RemoteTypeSchema.default(RemoteTypeEnum.UNKNOWN),
  publishedAt: z.string().datetime().optional().nullable(),
  dateConfidence: PublicationDateConfidenceSchema.default(PublicationDateConfidenceEnum.UNKNOWN),
  sourceProvidedEmail: z.string().optional().nullable(),
  sourceProvidedBudget: z.string().max(100).optional().nullable(),
  projectScope: z.string().max(100).optional().nullable(),
  retrievedAt: z.string().datetime(),
  rawPayload: z.record(z.string(), z.unknown()).optional(),
});

export type SourceOpportunityItem = z.infer<typeof SourceOpportunityItemSchema>;

/**
 * Adapter Response Envelope
 */
export const SourceAdapterResponseSchema = z.object({
  sourceId: z.string(),
  success: z.boolean(),
  items: z.array(SourceOpportunityItemSchema),
  totalFound: z.number().int().nonnegative(),
  durationMs: z.number().nonnegative(),
  error: z.string().optional().nullable(),
});

export type SourceAdapterResponse = z.infer<typeof SourceAdapterResponseSchema>;

/**
 * Normalized Opportunity Record Schema
 */
export const NormalizedOpportunityRecordSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.number().int().positive(),
  tenantId: z.string().min(1).default('default'),
  profileId: z.string().uuid().optional().nullable(),
  runId: z.string().uuid().optional().nullable(),
  category: OpportunityCategorySchema,
  source: z.string().min(1),
  externalId: z.string().min(1),
  sourceUrl: z.string().min(1),
  canonicalUrl: z.string().min(1),
  fingerprint: z.string().length(64, 'Fingerprint must be a 64-character SHA-256 hash'),
  title: z.string().min(1).max(300),
  description: z.string().min(1),
  organizationName: z.string().max(150).optional().nullable(),
  authorName: z.string().max(100).optional().nullable(),
  authorProfileUrl: z.string().optional().nullable(),
  authorHeadline: z.string().max(150).optional().nullable(),
  location: z.string().max(100).optional().nullable(),
  remoteType: RemoteTypeSchema.default(RemoteTypeEnum.UNKNOWN),
  budgetOrSalary: z.string().max(100).optional().nullable(),
  projectScope: z.string().max(100).optional().nullable(),
  publishedAt: z.string().datetime().optional().nullable(),
  dateConfidence: PublicationDateConfidenceSchema.default(PublicationDateConfidenceEnum.UNKNOWN),
  primaryEmail: z.string().email().optional().nullable(),
  hasQualifyingEmail: z.boolean().default(false),
  emailEvidence: EmailEvidenceSchema.optional().nullable(),
  intentScore: z.number().min(0.0).max(1.0).default(1.0),
  intentEvidence: IntentEvidenceSchema.optional().nullable(),
  status: z.nativeEnum(OpportunityStatusEnum).default(OpportunityStatusEnum.DISCOVERED),
  exclusionReason: z.string().optional().nullable(),
  outreachDraft: OutreachDraftSchema.optional().nullable(),
  firstSeenAt: z.string().datetime(),
  lastObservedAt: z.string().datetime(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type NormalizedOpportunityRecord = z.infer<typeof NormalizedOpportunityRecordSchema>;

/**
 * Search Run Telemetry and Counters Schema
 */
export const SearchRunMetricsSchema = z.object({
  totalDiscovered: z.number().int().nonnegative().default(0),
  totalQualified: z.number().int().nonnegative().default(0),
  totalExcludedNoEmail: z.number().int().nonnegative().default(0),
  totalExcludedLowIntent: z.number().int().nonnegative().default(0),
  totalExcludedOutsideWindow: z.number().int().nonnegative().default(0),
  totalExcludedCategoryMismatch: z.number().int().nonnegative().default(0),
  totalDuplicates: z.number().int().nonnegative().default(0),
  totalEnriched: z.number().int().nonnegative().default(0),
});

export type SearchRunMetrics = z.infer<typeof SearchRunMetricsSchema>;

export const SearchRunRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.number().int().positive(),
  tenantId: z.string().min(1).default('default'),
  profileId: z.string().uuid(),
  status: z.nativeEnum(SearchRunStatusEnum),
  metrics: SearchRunMetricsSchema,
  currentStep: z.string().optional().nullable(),
  errorMessage: z.string().optional().nullable(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional().nullable(),
});

export type SearchRunRecord = z.infer<typeof SearchRunRecordSchema>;
