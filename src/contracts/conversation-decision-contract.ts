/**
 * P5.10.1 — Conversation State & Decision Rules Contract
 *
 * Canonical conversation states, deterministic decision actions, rule priorities,
 * state transition matrices, normalized decision output schemas, and audit logs.
 */

import { z } from 'zod';
import { ReplyCategory } from './reply-processing-contract';

export const P5101_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. CONVERSATION STATES (Section 3)
// ─────────────────────────────────────────────────────────────

export const ConversationState = {
  NEW: 'NEW',
  OUTREACH_SENT: 'OUTREACH_SENT',
  AWAITING_REPLY: 'AWAITING_REPLY',
  ENGAGED: 'ENGAGED',
  INTERESTED: 'INTERESTED',
  QUESTION: 'QUESTION',
  FOLLOW_UP_REQUIRED: 'FOLLOW_UP_REQUIRED',
  MEETING_REQUESTED: 'MEETING_REQUESTED',
  HUMAN_REVIEW: 'HUMAN_REVIEW',
  NOT_INTERESTED: 'NOT_INTERESTED',
  OPTED_OUT: 'OPTED_OUT',
  CONVERTED: 'CONVERTED',
  CLOSED: 'CLOSED',
} as const;

export type ConversationState =
  (typeof ConversationState)[keyof typeof ConversationState];

export const ConversationStateSchema = z.nativeEnum(ConversationState);

// ─────────────────────────────────────────────────────────────
// 2. NEXT ACTIONS (Section 2)
// ─────────────────────────────────────────────────────────────

export const NextAction = {
  RESPOND: 'RESPOND',
  SEND_DETAILS: 'SEND_DETAILS',
  ASK_CLARIFICATION: 'ASK_CLARIFICATION',
  FOLLOW_UP_LATER: 'FOLLOW_UP_LATER',
  REQUEST_HUMAN: 'REQUEST_HUMAN',
  STOP: 'STOP',
  NO_ACTION: 'NO_ACTION',
} as const;

export type NextAction = (typeof NextAction)[keyof typeof NextAction];

export const NextActionSchema = z.nativeEnum(NextAction);

// ─────────────────────────────────────────────────────────────
// 3. RULE PRIORITIES (Section 23)
// ─────────────────────────────────────────────────────────────

export const DecisionRulePriority = {
  P0_STOP_OPT_OUT: 0,
  P0_HUMAN_TAKEOVER: 0,
  P0_BLOCKED_LEAD: 0,
  P1_MEETING_REQUEST: 1,
  P1_NOT_INTERESTED: 1,
  P1_FOLLOW_UP_LATER: 1,
  P2_QUESTION: 2,
  P2_REQUEST_DETAILS: 2,
  P2_INTERESTED: 2,
  P3_UNCLEAR: 3,
} as const;

// ─────────────────────────────────────────────────────────────
// 4. ALLOWED CONVERSATION TRANSITIONS (Section 4)
// ─────────────────────────────────────────────────────────────

export const ALLOWED_CONVERSATION_TRANSITIONS: Record<
  ConversationState,
  ConversationState[]
> = {
  NEW: [
    ConversationState.OUTREACH_SENT,
    ConversationState.ENGAGED,
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
  ],
  OUTREACH_SENT: [
    ConversationState.AWAITING_REPLY,
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.MEETING_REQUESTED,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.HUMAN_REVIEW,
    ConversationState.CLOSED,
  ],
  AWAITING_REPLY: [
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.MEETING_REQUESTED,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.HUMAN_REVIEW,
    ConversationState.CLOSED,
  ],
  ENGAGED: [
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.MEETING_REQUESTED,
    ConversationState.HUMAN_REVIEW,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CONVERTED,
    ConversationState.CLOSED,
  ],
  INTERESTED: [
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.ENGAGED,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.MEETING_REQUESTED,
    ConversationState.HUMAN_REVIEW,
    ConversationState.CONVERTED,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
  ],
  QUESTION: [
    ConversationState.QUESTION,
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.MEETING_REQUESTED,
    ConversationState.HUMAN_REVIEW,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
  ],
  FOLLOW_UP_REQUIRED: [
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.MEETING_REQUESTED,
    ConversationState.HUMAN_REVIEW,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
  ],
  MEETING_REQUESTED: [
    ConversationState.HUMAN_REVIEW,
    ConversationState.ENGAGED,
    ConversationState.CONVERTED,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
  ],
  HUMAN_REVIEW: [
    ConversationState.ENGAGED,
    ConversationState.INTERESTED,
    ConversationState.QUESTION,
    ConversationState.MEETING_REQUESTED,
    ConversationState.FOLLOW_UP_REQUIRED,
    ConversationState.NOT_INTERESTED,
    ConversationState.OPTED_OUT,
    ConversationState.CONVERTED,
    ConversationState.CLOSED,
  ],
  NOT_INTERESTED: [
    ConversationState.OPTED_OUT,
    ConversationState.CLOSED,
    ConversationState.ENGAGED, // In case prospect re-engages later
  ],
  OPTED_OUT: [
    // Terminal state - only explicit administrative override can transition
  ],
  CONVERTED: [
    ConversationState.CLOSED,
    ConversationState.ENGAGED,
  ],
  CLOSED: [
    ConversationState.ENGAGED,
    ConversationState.OPTED_OUT,
  ],
};

// ─────────────────────────────────────────────────────────────
// 5. DECISION ENGINE INPUT SCHEMA
// ─────────────────────────────────────────────────────────────

export const ConversationDecisionInputSchema = z.object({
  tenantId: z.string().min(1, 'tenantId is required'),
  conversationId: z.string().min(1, 'conversationId is required'),
  leadId: z.union([z.string(), z.number()]),
  classification: z.union([z.nativeEnum(ReplyCategory), z.string()]),
  inboundMessageId: z.string().optional().nullable(),
  messageText: z.string().optional().nullable(),
  currentState: z.nativeEnum(ConversationState).optional().nullable(),
  previousState: z.nativeEnum(ConversationState).optional().nullable(),
  automationEnabled: z.boolean().optional(),
  humanTakeover: z.boolean().optional(),
  extractedTiming: z.string().optional().nullable(),
  suggestedFollowUpDate: z.string().optional().nullable(),
  campaignId: z.string().optional().nullable(),
  pipelineRunId: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type ConversationDecisionInput = z.infer<
  typeof ConversationDecisionInputSchema
>;

// ─────────────────────────────────────────────────────────────
// 6. NORMALIZED DECISION OUTPUT OBJECT (Section 21 & 22)
// ─────────────────────────────────────────────────────────────

export interface ConversationDecision {
  decisionId: string;
  conversationId: string;
  leadId: string | number;
  tenantId: string;
  inboundMessageId?: string | null;
  state: ConversationState;
  previousState?: ConversationState | null;
  nextAction: NextAction;
  automationAllowed: boolean;
  requiresHuman: boolean;
  reason: string;
  priority: number;
  suggestedFollowUpDate?: string | null;
  isWithinBusinessHours?: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────
// 7. AUDIT LOG & METRICS (Section 28 & 29)
// ─────────────────────────────────────────────────────────────

export interface ConversationDecisionAuditLog {
  tenantId: string;
  conversationId: string;
  leadId: string | number;
  inboundMessageId?: string | null;
  previousState?: string | null;
  newState: string;
  classification: string;
  nextAction: string;
  automationAllowed: boolean;
  requiresHuman: boolean;
  reason: string;
  timestamp: string;
}

export interface DecisionEngineMetrics {
  totalDecisions: number;
  interested: number;
  questions: number;
  detailsRequests: number;
  meetingRequests: number;
  followUpRequests: number;
  notInterested: number;
  optOuts: number;
  unclear: number;
  humanReviews: number;
}
