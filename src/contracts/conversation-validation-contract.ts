/**
 * P5.10.3 — Automated Response Validation & Safety Engine Contract
 *
 * Defines validation statuses, issue types, severities, input/output schemas,
 * detailed checks structure, validation audit records, and metrics.
 */

import { z } from 'zod';
import { ResponseTenantBrandConfig } from './conversation-response-contract';

export const VALIDATION_VERSION = 'v1.0' as const;
export const MAX_REGENERATION_ATTEMPTS = 3;
export const DEFAULT_MAX_WHATSAPP_LENGTH = 1000;

// ─────────────────────────────────────────────────────────────
// 1. STATUSES & SEVERITIES
// ─────────────────────────────────────────────────────────────

export const ValidationStatus = {
  APPROVED: 'APPROVED',
  REGENERATE: 'REGENERATE',
  HUMAN_REVIEW: 'HUMAN_REVIEW',
  BLOCKED: 'BLOCKED',
} as const;

export type ValidationStatus =
  (typeof ValidationStatus)[keyof typeof ValidationStatus];

export const ValidationStatusSchema = z.enum([
  'APPROVED',
  'REGENERATE',
  'HUMAN_REVIEW',
  'BLOCKED',
]);

export const ValidationIssueSeverity = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  CRITICAL: 'CRITICAL',
} as const;

export type ValidationIssueSeverity =
  (typeof ValidationIssueSeverity)[keyof typeof ValidationIssueSeverity];

export const ValidationIssueSeveritySchema = z.enum([
  'LOW',
  'MEDIUM',
  'CRITICAL',
]);

// ─────────────────────────────────────────────────────────────
// 2. ISSUE TYPES
// ─────────────────────────────────────────────────────────────

export const ValidationIssueType = {
  EMPTY_RESPONSE: 'EMPTY_RESPONSE',
  LENGTH_EXCEEDED: 'LENGTH_EXCEEDED',
  IRRELEVANT_RESPONSE: 'IRRELEVANT_RESPONSE',
  UNANSWERED_QUESTION: 'UNANSWERED_QUESTION',
  UNSUPPORTED_PRICING: 'UNSUPPORTED_PRICING',
  UNSUPPORTED_GUARANTEE: 'UNSUPPORTED_GUARANTEE',
  UNSUPPORTED_CLAIM: 'UNSUPPORTED_CLAIM',
  UNSUPPORTED_PERSONALIZATION: 'UNSUPPORTED_PERSONALIZATION',
  FALSE_MEETING_CONFIRMATION: 'FALSE_MEETING_CONFIRMATION',
  FOLLOW_UP_CONTRADICTION: 'FOLLOW_UP_CONTRADICTION',
  CROSS_TENANT_VIOLATION: 'CROSS_TENANT_VIOLATION',
  OPT_OUT_VIOLATION: 'OPT_OUT_VIOLATION',
  HUMAN_TAKEOVER_REQUIRED: 'HUMAN_TAKEOVER_REQUIRED',
  DUPLICATE_RESPONSE: 'DUPLICATE_RESPONSE',
  UNAPPROVED_URL: 'UNAPPROVED_URL',
  COMPETING_CTA: 'COMPETING_CTA',
  PROMOTIONAL_SPAM: 'PROMOTIONAL_SPAM',
  SENSITIVE_DATA_LEAK: 'SENSITIVE_DATA_LEAK',
  PROMPT_INJECTION_LEAK: 'PROMPT_INJECTION_LEAK',
  CLASSIFICATION_ACTION_MISMATCH: 'CLASSIFICATION_ACTION_MISMATCH',
  FORMAT_VIOLATION: 'FORMAT_VIOLATION',
} as const;

export type ValidationIssueType =
  (typeof ValidationIssueType)[keyof typeof ValidationIssueType];

// ─────────────────────────────────────────────────────────────
// 3. VALIDATION ISSUE & CHECKS STRUCTURES
// ─────────────────────────────────────────────────────────────

export interface ValidationIssue {
  type: ValidationIssueType;
  severity: ValidationIssueSeverity;
  reason: string;
  details?: Record<string, unknown>;
}

export interface ValidationChecks {
  basic: boolean;
  leadStatus: boolean;
  optOut: boolean;
  automationStatus: boolean;
  tenantIsolation: boolean;
  relevance: boolean;
  questionAnswer: boolean;
  classificationMatch: boolean;
  factualGrounding: boolean;
  pricing: boolean;
  guarantee: boolean;
  meeting: boolean;
  followUp: boolean;
  sensitiveData: boolean;
  promptInjection: boolean;
  urls: boolean;
  duplicate: boolean;
  length: boolean;
  format: boolean;
  cta: boolean;
  personalization: boolean;
  spam: boolean;
}

// ─────────────────────────────────────────────────────────────
// 4. INPUT INTERFACE & SCHEMA
// ─────────────────────────────────────────────────────────────

export interface P5103ValidationInput {
  conversationId: string;
  leadId: string | number;
  decisionId: string;
  responseId: string;
  generatedResponse: string;
  nextAction?: string;
  tenantId?: string;
  inboundText?: string | null;
  classification?: string | null;
  state?: string | null;
  automationEnabled?: boolean;
  humanTakeover?: boolean;
  requiresHuman?: boolean;
  attemptNumber?: number;
  brandConfig?: Partial<ResponseTenantBrandConfig>;
  hasConfirmedBooking?: boolean;
  metadata?: Record<string, unknown>;
}

export const P5103ValidationInputSchema = z.object({
  conversationId: z.string().min(1, 'conversationId is required'),
  leadId: z.union([z.string(), z.number()]),
  decisionId: z.string().min(1, 'decisionId is required'),
  responseId: z.string().min(1, 'responseId is required'),
  generatedResponse: z.string(),
  nextAction: z.string().optional(),
  tenantId: z.string().optional(),
  inboundText: z.string().nullable().optional(),
  classification: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  automationEnabled: z.boolean().optional(),
  humanTakeover: z.boolean().optional(),
  requiresHuman: z.boolean().optional(),
  attemptNumber: z.number().int().min(1).optional(),
  brandConfig: z.custom<Partial<ResponseTenantBrandConfig>>().optional(),
  hasConfirmedBooking: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// ─────────────────────────────────────────────────────────────
// 5. OUTPUT INTERFACE & RESULT
// ─────────────────────────────────────────────────────────────

export interface P5103ValidationResult {
  status: ValidationStatus;
  responseId: string;
  conversationId: string;
  leadId: string | number;
  tenantId: string;
  decisionId?: string;
  checks: ValidationChecks;
  issues: ValidationIssue[];
  validationVersion: string;
  attemptNumber: number;
  maxAttemptsReached: boolean;
  validatedAt: string;
  auditLogId?: string;
  metrics?: {
    deterministicChecksCount: number;
    aiValidationCount: number;
    executionTimeMs: number;
  };
}

// ─────────────────────────────────────────────────────────────
// 6. ENGINE METRICS
// ─────────────────────────────────────────────────────────────

export interface ResponseValidationMetrics {
  totalValidations: number;
  approved: number;
  regenerated: number;
  humanReview: number;
  blocked: number;
  aiValidationCalls: number;
  totalValidationTimeMs: number;
  averageValidationTimeMs: number;
  estimatedCostUsd: number;
}
