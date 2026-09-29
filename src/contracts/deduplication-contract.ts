/**
 * P5.4 — Deduplication & Lead Eligibility Contract
 *
 * Defines canonical data contracts, interfaces, status enums, reason codes,
 * and handoff payloads for the Extractly deduplication and eligibility pipeline stage.
 */

export const P54_CONTRACT_VERSION = '1.0' as const;

export const EligibilityStatus = {
  ELIGIBLE: 'ELIGIBLE',
  DUPLICATE: 'DUPLICATE',
  INVALID: 'INVALID',
  ALREADY_PROCESSED: 'ALREADY_PROCESSED',
  ALREADY_CONTACTED: 'ALREADY_CONTACTED',
  OPTED_OUT: 'OPTED_OUT',
  BLOCKED: 'BLOCKED',
  NOT_CONTACTABLE: 'NOT_CONTACTABLE',
  TENANT_MISMATCH: 'TENANT_MISMATCH',
} as const;

export type EligibilityStatus = (typeof EligibilityStatus)[keyof typeof EligibilityStatus];

export const EligibilityReasonCode = {
  ELIGIBLE: 'ELIGIBLE',
  EXACT_DUPLICATE_PHONE: 'EXACT_DUPLICATE_PHONE',
  EXACT_DUPLICATE_EMAIL: 'EXACT_DUPLICATE_EMAIL',
  EXACT_DUPLICATE_FINGERPRINT: 'EXACT_DUPLICATE_FINGERPRINT',
  CROSS_SOURCE_DUPLICATE: 'CROSS_SOURCE_DUPLICATE',
  WEBSITE_MATCH_DUPLICATE: 'WEBSITE_MATCH_DUPLICATE',
  MISSING_BUSINESS_NAME: 'MISSING_BUSINESS_NAME',
  INVALID_PHONE: 'INVALID_PHONE',
  INVALID_EMAIL: 'INVALID_EMAIL',
  ALREADY_CONTACTED: 'ALREADY_CONTACTED',
  ALREADY_PROCESSED: 'ALREADY_PROCESSED',
  OPTED_OUT: 'OPTED_OUT',
  BLOCKED: 'BLOCKED',
  NOT_CONTACTABLE: 'NOT_CONTACTABLE',
  TENANT_MISMATCH: 'TENANT_MISMATCH',
} as const;

export type EligibilityReasonCode =
  (typeof EligibilityReasonCode)[keyof typeof EligibilityReasonCode];

export interface NormalizedBusinessRecord {
  id?: number;
  jobId?: string | null;
  originalName: string;
  normalizedName: string;
  originalPhone?: string | null;
  normalizedPhone?: string | null;
  originalEmail?: string | null;
  normalizedEmail?: string | null;
  originalWebsite?: string | null;
  canonicalDomain?: string | null;
  originalAddress?: string | null;
  normalizedAddress?: string | null;
  city?: string | null;
  normalizedCity?: string | null;
  category?: string | null;
  location?: string | null;
  source: string;
  sourceUrl?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  fingerprint: string;
  sources: string[];
  sourceUrls: string[];
}

export interface RecordEligibilityResult {
  recordId?: number;
  businessName: string;
  canonicalBusinessId?: number;
  eligible: boolean;
  whatsappContactable: boolean;
  status: EligibilityStatus;
  reasonCode: EligibilityReasonCode;
  reasonDetails?: string;
  isDuplicate: boolean;
  duplicateOfId?: number;
  sources: string[];
}

export interface DeduplicationMetrics {
  recordsReceived: number;
  uniqueRecords: number;
  duplicates: number;
  invalid: number;
  alreadyProcessed: number;
  alreadyContacted: number;
  optedOut: number;
  blocked: number;
  notContactable: number;
  eligible: number;
}

export type DeduplicationPipelineStatus =
  | 'DEDUPLICATION_COMPLETED'
  | 'DEDUPLICATION_PARTIAL'
  | 'NO_ELIGIBLE_LEADS';

export interface DeduplicationHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  target: number;
  metrics: DeduplicationMetrics;
  eligibleBusinessIds: number[];
  results: RecordEligibilityResult[];
  status: DeduplicationPipelineStatus;
  handoffTo: 'P5.5_ANALYSIS_AND_QUALIFICATION';
  timestamp: string;
}

export interface DeduplicationExecutionParams {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  userId?: number;
  target?: number;
  candidateBusinessIds?: number[];
  rawBusinesses?: NormalizedBusinessRecord[];
  requireWhatsAppContactable?: boolean;
}
