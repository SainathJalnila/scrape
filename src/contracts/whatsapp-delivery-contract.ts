/**
 * P5.8 — WhatsApp Delivery & Humanized Sending Contract
 *
 * Canonical data contracts, status enums, recipient schemas, sending policies,
 * failure classifications, audit logging types, and P5.9 handoff structures
 * for the Extractly <-> WhatsApp Auto Sender integration layer.
 */

import { z } from 'zod';

export const P58_CONTRACT_VERSION = '1.0' as const;
export const DEFAULT_MIN_DELAY_MS = 1500;
export const DEFAULT_MAX_DELAY_MS = 3000;
export const DEFAULT_TYPING_DURATION_MS = 1200;
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_DAILY_SEND_LIMIT = 10;

// ─────────────────────────────────────────────────────────────
// 1. STATUS ENUMS
// ─────────────────────────────────────────────────────────────

/**
 * Internal orchestration lifecycle status
 */
export const InternalMessageStatus = {
  QUEUED: 'QUEUED',
  PROCESSING: 'PROCESSING',
  READY_TO_SEND: 'READY_TO_SEND',
  WAITING_FOR_CONNECTION: 'WAITING_FOR_CONNECTION',
} as const;

export type InternalMessageStatus =
  (typeof InternalMessageStatus)[keyof typeof InternalMessageStatus];

/**
 * WhatsApp delivery state (normalized ticks & outcomes)
 */
export const WhatsAppDeliveryStatus = {
  SENT: 'SENT', // Single tick
  DELIVERED: 'DELIVERED', // Double tick
  READ: 'READ', // Blue tick
  REPLIED: 'REPLIED', // Inbound customer response
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
  SKIPPED_DUPLICATE: 'SKIPPED_DUPLICATE',
} as const;

export type WhatsAppDeliveryStatus =
  (typeof WhatsAppDeliveryStatus)[keyof typeof WhatsAppDeliveryStatus];

/**
 * Structured Failure Categories (Section 29)
 */
export const DeliveryFailureReason = {
  INVALID_RECIPIENT: 'INVALID_RECIPIENT',
  WHATSAPP_DISCONNECTED: 'WHATSAPP_DISCONNECTED',
  WHATSAPP_NOT_AVAILABLE: 'WHATSAPP_NOT_AVAILABLE',
  RATE_LIMIT: 'RATE_LIMIT',
  NETWORK_ERROR: 'NETWORK_ERROR',
  API_ERROR: 'API_ERROR',
  SESSION_ERROR: 'SESSION_ERROR',
  DUPLICATE: 'DUPLICATE',
  OPTED_OUT: 'OPTED_OUT',
  TENANT_MISMATCH: 'TENANT_MISMATCH',
  UNKNOWN: 'UNKNOWN',
} as const;

export type DeliveryFailureReason =
  (typeof DeliveryFailureReason)[keyof typeof DeliveryFailureReason];

// ─────────────────────────────────────────────────────────────
// 2. RECIPIENT & MESSAGE INPUT SCHEMA (Section 5)
// ─────────────────────────────────────────────────────────────

export const RecipientEntitySchema = z.object({
  phone: z.string().min(5, 'Phone number is required'),
  name: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
});

export type RecipientEntity = z.infer<typeof RecipientEntitySchema>;

export const P58MessageInputSchema = z.object({
  tenantId: z.string().min(1, 'tenantId is required'),
  pipelineRunId: z.string().min(1, 'pipelineRunId is required'),
  leadId: z.union([z.string(), z.number()]),
  businessId: z.number().optional(),
  messageId: z.string().min(1, 'messageId is required'),
  recipient: RecipientEntitySchema,
  message: z.string().min(10, 'Outreach message must have content'),
  campaignId: z.string().optional().nullable(),
  whatsappConnectionId: z.string().optional().nullable(),
  businessName: z.string().optional().nullable(),
  idempotencyKey: z.string().optional(),
  maxRetries: z.number().int().min(0).max(10).optional(),
});

export type P58MessageInput = z.infer<typeof P58MessageInputSchema>;

// ─────────────────────────────────────────────────────────────
// 3. SENDING POLICY CONFIGURATION (Section 11, 12, 13, 28)
// ─────────────────────────────────────────────────────────────

export interface SendingPolicyConfig {
  minDelayMs: number;
  maxDelayMs: number;
  typingEnabled: boolean;
  typingDurationMs: number;
  maxRetries: number;
  dailyLimit: number;
  respectSendWindow?: boolean;
  sendWindowStartHour?: number; // 0-23
  sendWindowEndHour?: number; // 0-23
  testMode?: boolean;
}

export const DefaultSendingPolicy: SendingPolicyConfig = {
  minDelayMs: DEFAULT_MIN_DELAY_MS,
  maxDelayMs: DEFAULT_MAX_DELAY_MS,
  typingEnabled: true,
  typingDurationMs: DEFAULT_TYPING_DURATION_MS,
  maxRetries: DEFAULT_MAX_RETRIES,
  dailyLimit: DEFAULT_DAILY_SEND_LIMIT,
  respectSendWindow: false,
  sendWindowStartHour: 9,
  sendWindowEndHour: 21,
  testMode: false,
};

// ─────────────────────────────────────────────────────────────
// 4. WHATSAPP CONNECTION STATUS (Section 7 & 8)
// ─────────────────────────────────────────────────────────────

export interface WhatsAppConnectionState {
  isConnected: boolean;
  status: 'CONNECTED' | 'DISCONNECTED' | 'WAITING_FOR_CONNECTION' | 'AUTH_FAILED' | 'UNKNOWN';
  connectionId?: string | null;
  phoneNumber?: string | null;
  tenantId?: string | null;
  error?: string | null;
}

// ─────────────────────────────────────────────────────────────
// 5. QUEUED OUTBOUND JOB & AUDIT LOG
// ─────────────────────────────────────────────────────────────

export interface OutboundJobRecord {
  jobId: string;
  internalMessageId: string;
  idempotencyKey: string;
  tenantId: string;
  pipelineRunId: string;
  leadId: number;
  phone: string;
  normalizedPhone: string;
  businessName?: string;
  message: string;
  campaignId?: string;
  whatsappConnectionId?: string;
  internalStatus: InternalMessageStatus;
  deliveryStatus?: WhatsAppDeliveryStatus;
  providerMessageId?: string | null;
  attemptCount: number;
  maxRetries: number;
  failureReason?: DeliveryFailureReason | null;
  failureMessage?: string | null;
  queuedAt: string;
  processingStartedAt?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  repliedAt?: string | null;
}

export interface OutboundMessageAuditRecord {
  tenantId: string;
  pipelineRunId: string;
  leadId: number;
  messageId: string;
  whatsappSession?: string | null;
  attempt: number;
  status: string;
  providerMessageId?: string | null;
  timestamp: string;
  failureReason?: string | null;
  phoneNumber: string;
}

// ─────────────────────────────────────────────────────────────
// 6. DELIVERY METRICS & CAMPAIGN REPORT (Section 31 & 32)
// ─────────────────────────────────────────────────────────────

export interface WhatsAppDeliveryMetrics {
  selected: number;
  queued: number;
  processing: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  replies: number;
  messagesAttempted: number;
  retriesCount: number;
}

export interface DailyCampaignReport {
  pipelineRunId: string;
  tenantId: string;
  campaignId?: string;
  runDate: string;
  selected: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  replies: number;
  deliveryRatePercent: number;
  readRatePercent: number;
  replyRatePercent: number;
  timestamp: string;
}

// ─────────────────────────────────────────────────────────────
// 7. INBOUND REPLY RECORD (Section 19)
// ─────────────────────────────────────────────────────────────

export interface InboundReplyRecord {
  replyId: string;
  tenantId: string;
  leadId: number;
  campaignId?: string | null;
  pipelineRunId?: string | null;
  contactPhone: string;
  content: string;
  replyToMessageId?: string | null;
  receivedAt: string;
}

// ─────────────────────────────────────────────────────────────
// 8. P5.9 HANDOFF PAYLOAD (Section 33)
// ─────────────────────────────────────────────────────────────

export interface OutboundDeliveryResult {
  leadId: number;
  businessName: string;
  phone: string;
  messageId: string;
  providerMessageId?: string | null;
  status: WhatsAppDeliveryStatus;
  internalStatus: InternalMessageStatus;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  repliedAt?: string | null;
  failureReason?: DeliveryFailureReason | null;
  isDuplicate?: boolean;
}

export interface P58DeliveryHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  campaignId?: string;
  runDate: string;
  status: 'DELIVERY_COMPLETED' | 'DELIVERY_PARTIAL' | 'DELIVERY_WAITING_CONNECTION' | 'DELIVERY_FAILED';
  metrics: WhatsAppDeliveryMetrics;
  report: DailyCampaignReport;
  deliveredMessages: OutboundDeliveryResult[];
  inboundReplies: InboundReplyRecord[];
  handoffTo: 'P5.9_REPLY_PROCESSING';
  timestamp: string;
}
