/**
 * P5.9 — Reply Detection & Lead Conversation Processing Contract
 *
 * Canonical data contracts, status enums, classification categories,
 * deterministic patterns, sales action models, and P5.10 handoff schemas.
 */

import { z } from 'zod';

export const P59_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. CLASSIFICATION CATEGORIES (Section 10)
// ─────────────────────────────────────────────────────────────

export const ReplyCategory = {
  INTERESTED: 'INTERESTED',
  QUESTION: 'QUESTION',
  REQUEST_DETAILS: 'REQUEST_DETAILS',
  CALL_REQUEST: 'CALL_REQUEST',
  MEETING_REQUEST: 'MEETING_REQUEST',
  NOT_INTERESTED: 'NOT_INTERESTED',
  STOP: 'STOP',
  LATER: 'LATER',
  UNCLEAR: 'UNCLEAR',
} as const;

export type ReplyCategory = (typeof ReplyCategory)[keyof typeof ReplyCategory];

export const ReplyCategorySchema = z.nativeEnum(ReplyCategory);

// ─────────────────────────────────────────────────────────────
// 2. SALES ACTION TYPES (Section 27)
// ─────────────────────────────────────────────────────────────

export const SalesActionType = {
  SALES_FOLLOW_UP: 'SALES_FOLLOW_UP',
  RESPOND_INQUIRY: 'RESPOND_INQUIRY',
  SCHEDULE_MEETING: 'SCHEDULE_MEETING',
  CALL_LEAD: 'CALL_LEAD',
  FOLLOW_UP_LATER: 'FOLLOW_UP_LATER',
  STOP_CAMPAIGN: 'STOP_CAMPAIGN',
  BLOCK_OUTREACH: 'BLOCK_OUTREACH',
  HUMAN_REVIEW: 'HUMAN_REVIEW',
  LOG_UNKNOWN: 'LOG_UNKNOWN',
} as const;

export type SalesActionType = (typeof SalesActionType)[keyof typeof SalesActionType];

export interface SalesAction {
  actionType: SalesActionType;
  actionTitle: string;
  description: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  suggestedFollowUpDate?: string | null;
  timelineId?: number;
}

// ─────────────────────────────────────────────────────────────
// 3. INBOUND MESSAGE INPUT SCHEMA (Section 3)
// ─────────────────────────────────────────────────────────────

export const InboundMessageInputSchema = z.object({
  tenantId: z.string().min(1, 'tenantId is required'),
  chatId: z.string().optional().nullable(),
  messageId: z.string().min(1, 'messageId is required'),
  from: z.string().optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  text: z.string().optional().nullable(),
  content: z.string().optional().nullable(),
  timestamp: z.union([z.string(), z.date()]).optional(),
  replyToMessageId: z.string().optional().nullable(),
  leadId: z.union([z.string(), z.number()]).optional().nullable(),
  campaignId: z.string().optional().nullable(),
  pipelineRunId: z.string().optional().nullable(),
});

export type InboundMessageInput = z.infer<typeof InboundMessageInputSchema>;

// ─────────────────────────────────────────────────────────────
// 4. CLASSIFICATION RESULT
// ─────────────────────────────────────────────────────────────

export interface ReplyClassificationResult {
  category: ReplyCategory;
  confidence: number;
  reason: string;
  method: 'DETERMINISTIC' | 'AI' | 'FALLBACK';
  extractedTiming?: string | null;
}

// ─────────────────────────────────────────────────────────────
// 5. PROCESSED REPLY RECORD (Section 7 & 8)
// ─────────────────────────────────────────────────────────────

export interface ProcessedReplyRecord {
  replyId: string;
  tenantId: string;
  leadId?: number | null;
  businessId?: number | null;
  businessName?: string | null;
  campaignId?: string | null;
  pipelineRunId?: string | null;
  chatId?: string | null;
  providerMessageId: string;
  direction: 'INBOUND';
  messageText: string;
  timestamp: string;
  classification: ReplyClassificationResult;
  previousLeadStatus?: string | null;
  newLeadStatus: string;
  newLifecycleStatus: string;
  salesAction: SalesAction;
  isUnknownContact: boolean;
  isDuplicate: boolean;
  conversationContextSummary?: string;
}

// ─────────────────────────────────────────────────────────────
// 6. REPLY METRICS (Section 28)
// ─────────────────────────────────────────────────────────────

export interface ReplyProcessingMetrics {
  totalInbound: number;
  matchedReplies: number;
  unknownContacts: number;
  interested: number;
  questions: number;
  requestDetails: number;
  callRequests: number;
  meetingRequests: number;
  notInterested: number;
  optOuts: number;
  later: number;
  unclear: number;
  deterministicCount: number;
  aiCount: number;
  fallbackCount: number;
}

// ─────────────────────────────────────────────────────────────
// 7. P5.10 HANDOFF PAYLOAD (Section 33)
// ─────────────────────────────────────────────────────────────

export interface P510ConversationHandoffPayload {
  leadId: string | number;
  businessId?: number | null;
  businessName?: string | null;
  tenantId: string;
  campaignId?: string | null;
  pipelineRunId?: string | null;
  classification: ReplyCategory;
  leadStatus: string;
  lifecycleStatus: string;
  conversationStatus:
    | 'NEEDS_FOLLOW_UP'
    | 'ENGAGED'
    | 'MEETING_PENDING'
    | 'BLOCKED'
    | 'ARCHIVED'
    | 'UNCLEAR'
    | 'UNKNOWN_CONTACT';
  nextAction: SalesActionType;
  actionDetails: SalesAction;
  lastInboundMessage: {
    providerMessageId: string;
    text: string;
    timestamp: string;
  };
  suggestedResponse?: string | null;
  handoffTo: 'P5.10_FOLLOWUP_ENGINE';
  timestamp: string;
}
