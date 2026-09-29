/**
 * P5.10.6 — WhatsApp Send & Final Execution Contract
 *
 * Canonical schemas, status enums, execution payloads, failure reasons,
 * security event classifications, and metrics definitions for the final
 * execution layer of the automated lead-conversation pipeline.
 */

import { z } from 'zod';

export const P5106_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. STATUS ENUMS
// ─────────────────────────────────────────────────────────────

export const WhatsAppExecutionStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  SENT: 'SENT', // Single tick (✓)
  DELIVERED: 'DELIVERED', // Double tick (✓✓)
  READ: 'READ', // Blue tick (✓✓ blue)
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  BLOCKED: 'BLOCKED',
} as const;

export type WhatsAppExecutionStatus =
  (typeof WhatsAppExecutionStatus)[keyof typeof WhatsAppExecutionStatus];

export const WhatsAppMessageType = {
  TEXT: 'TEXT',
  IMAGE: 'IMAGE',
  DOCUMENT: 'DOCUMENT',
  VIDEO: 'VIDEO',
  AUDIO: 'AUDIO',
  LOCATION: 'LOCATION',
  BUTTON: 'BUTTON',
  TEMPLATE: 'TEMPLATE',
} as const;

export type WhatsAppMessageType =
  (typeof WhatsAppMessageType)[keyof typeof WhatsAppMessageType];

export const WhatsAppExecutionErrorCode = {
  INVALID_RECIPIENT: 'INVALID_RECIPIENT',
  INVALID_PHONE: 'INVALID_PHONE',
  OPTED_OUT: 'OPTED_OUT',
  HUMAN_TAKEOVER: 'HUMAN_TAKEOVER',
  MANUAL_ONLY: 'MANUAL_ONLY',
  CONVERSATION_PAUSED: 'CONVERSATION_PAUSED',
  CAMPAIGN_PAUSED: 'CAMPAIGN_PAUSED',
  CAMPAIGN_STOPPED: 'CAMPAIGN_STOPPED',
  STALE_RESPONSE: 'STALE_RESPONSE',
  HUMAN_INTERFERENCE: 'HUMAN_INTERFERENCE',
  MESSAGE_EXPIRED: 'MESSAGE_EXPIRED',
  CROSS_TENANT_SESSION: 'CROSS_TENANT_SESSION',
  WHATSAPP_DISCONNECTED: 'WHATSAPP_DISCONNECTED',
  WHATSAPP_SESSION_LOGGED_OUT: 'WHATSAPP_SESSION_LOGGED_OUT',
  RATE_LIMIT: 'RATE_LIMIT',
  MEDIA_VALIDATION_FAILED: 'MEDIA_VALIDATION_FAILED',
  MEDIA_SIZE_EXCEEDED: 'MEDIA_SIZE_EXCEEDED',
  NETWORK_ERROR: 'NETWORK_ERROR',
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  LOCK_ACQUISITION_FAILED: 'LOCK_ACQUISITION_FAILED',
  DUPLICATE_WORKER: 'DUPLICATE_WORKER',
  MESSAGE_NOT_SENDABLE: 'MESSAGE_NOT_SENDABLE',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

export type WhatsAppExecutionErrorCode =
  (typeof WhatsAppExecutionErrorCode)[keyof typeof WhatsAppExecutionErrorCode];

export const WhatsAppSecurityEventType = {
  CROSS_TENANT_SESSION: 'CROSS_TENANT_SESSION',
  UNAUTHORIZED_SEND: 'UNAUTHORIZED_SEND',
  OPT_OUT_BYPASS_ATTEMPT: 'OPT_OUT_BYPASS_ATTEMPT',
  INVALID_SESSION: 'INVALID_SESSION',
} as const;

export type WhatsAppSecurityEventType =
  (typeof WhatsAppSecurityEventType)[keyof typeof WhatsAppSecurityEventType];

// ─────────────────────────────────────────────────────────────
// 2. INPUT SCHEMAS (Section 2, 7, 8, 10, 38)
// ─────────────────────────────────────────────────────────────

export const WhatsAppExecutionInputSchema = z.object({
  messageId: z.string().min(1, 'messageId is required'),
  responseId: z.string().optional().nullable(),
  conversationId: z.string().min(1, 'conversationId is required'),
  leadId: z.union([z.string(), z.number()]).optional().nullable(),
  tenantId: z.string().min(1, 'tenantId is required'),
  scheduledActionId: z.string().optional().nullable(),
  campaignId: z.string().optional().nullable(),
  messageType: z
    .enum([
      'TEXT',
      'IMAGE',
      'DOCUMENT',
      'VIDEO',
      'AUDIO',
      'LOCATION',
      'BUTTON',
      'TEMPLATE',
    ])
    .default('TEXT'),
  content: z.string().optional().nullable(),
  mediaUrl: z.string().url().optional().nullable(),
  mediaMimeType: z.string().optional().nullable(),
  mediaFileName: z.string().optional().nullable(),
  mediaSizeBytes: z.number().int().positive().optional().nullable(),
  recipientPhone: z.string().optional().nullable(),
  recipientJid: z.string().optional().nullable(),
  expiresAt: z.union([z.string(), z.date()]).optional().nullable(),
  maxRetries: z.number().int().min(0).max(10).default(3),
  idempotencyKey: z.string().optional().nullable(),
  connectionId: z.string().optional().nullable(),
  testMode: z.boolean().default(false),
});

export type WhatsAppExecutionInput = z.input<typeof WhatsAppExecutionInputSchema>;
export type WhatsAppExecutionParsedInput = z.infer<typeof WhatsAppExecutionInputSchema>;

// ─────────────────────────────────────────────────────────────
// 3. EXECUTION OUTCOME & REPORT
// ─────────────────────────────────────────────────────────────

export interface WhatsAppExecutionResult {
  success: boolean;
  executionId: string;
  messageId: string;
  tenantId: string;
  conversationId: string;
  leadId?: number | null;
  status: WhatsAppExecutionStatus;
  providerMessageId?: string | null;
  phone?: string;
  jid?: string;
  attempt: number;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  cancelledAt?: string | null;
  failedAt?: string | null;
  cancelReason?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  latencyMs?: number;
  timelineId?: number;
}

// ─────────────────────────────────────────────────────────────
// 4. METRICS & AUDIT TYPES (Section 39, 40, 41)
// ─────────────────────────────────────────────────────────────

export interface WhatsAppExecutionMetrics {
  messagesAttempted: number;
  messagesSent: number;
  messagesDelivered: number;
  messagesRead: number;
  messagesFailed: number;
  messagesCancelled: number;
  retryCount: number;
  connectionFailures: number;
  rateLimitDelays: number;
  averageSendLatencyMs: number;
  deliveryRate: number;
  readRate: number;
  failureRate: number;
}

export interface WhatsAppExecutionAuditRecord {
  executionId: string;
  messageId: string;
  tenantId: string;
  leadId?: number | null;
  conversationId: string;
  campaignId?: string | null;
  providerMessageId?: string | null;
  status: WhatsAppExecutionStatus;
  attempt: number;
  scheduledAt?: string | null;
  processingAt?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  failedAt?: string | null;
  cancelledAt?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface WhatsAppSecurityAuditRecord {
  tenantId: string;
  conversationId?: string | null;
  leadId?: number | null;
  eventType: WhatsAppSecurityEventType;
  details: string;
  metadata?: Record<string, unknown> | null;
  timestamp: string;
}

// ─────────────────────────────────────────────────────────────
// 5. STATUS EVENT INGESTION SCHEMA (Section 22)
// ─────────────────────────────────────────────────────────────

export const WhatsAppStatusEventSchema = z.object({
  tenantId: z.string().min(1),
  providerMessageId: z.string().optional().nullable(),
  messageId: z.string().optional().nullable(),
  executionId: z.string().optional().nullable(),
  status: z.enum([
    'sent',
    'delivered',
    'read',
    'failed',
    'SENT',
    'DELIVERED',
    'READ',
    'FAILED',
  ]),
  timestamp: z.union([z.string(), z.date()]).optional(),
  errorCode: z.string().optional(),
  errorMessage: z.string().optional(),
});

export type WhatsAppStatusEvent = z.infer<typeof WhatsAppStatusEventSchema>;
