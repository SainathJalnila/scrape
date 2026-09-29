/**
 * P5.10.4 — Follow-Up Scheduling & Timing Engine Contract
 *
 * Defines canonical schedule types, scheduling decisions, business hours models,
 * priority classes, idempotency, retry schemas, audit logging, and metrics.
 */

import { z } from 'zod';

export const P5104_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. SCHEDULE TYPES (Section 3)
// ─────────────────────────────────────────────────────────────

export const ScheduleType = {
  IMMEDIATE: 'IMMEDIATE',
  DELAYED: 'DELAYED',
  LEAD_REQUESTED: 'LEAD_REQUESTED',
  CAMPAIGN_FOLLOW_UP: 'CAMPAIGN_FOLLOW_UP',
  RETRY: 'RETRY',
} as const;

export type ScheduleType = (typeof ScheduleType)[keyof typeof ScheduleType];
export const ScheduleTypeSchema = z.nativeEnum(ScheduleType);

// ─────────────────────────────────────────────────────────────
// 2. SCHEDULED ACTION STATUSES (Section 17)
// ─────────────────────────────────────────────────────────────

export const ScheduledActionStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
} as const;

export type ScheduledActionStatus =
  (typeof ScheduledActionStatus)[keyof typeof ScheduledActionStatus];
export const ScheduledActionStatusSchema = z.nativeEnum(ScheduledActionStatus);

// ─────────────────────────────────────────────────────────────
// 3. SCHEDULING DECISION ACTIONS (Section 2)
// ─────────────────────────────────────────────────────────────

export const SchedulingDecisionAction = {
  SEND_NOW: 'SEND_NOW',
  SCHEDULE: 'SCHEDULE',
  WAIT_BUSINESS_HOURS: 'WAIT_BUSINESS_HOURS',
  FOLLOW_UP_LATER: 'FOLLOW_UP_LATER',
  HUMAN_REVIEW: 'HUMAN_REVIEW',
  CANCEL: 'CANCEL',
} as const;

export type SchedulingDecisionAction =
  (typeof SchedulingDecisionAction)[keyof typeof SchedulingDecisionAction];
export const SchedulingDecisionActionSchema = z.nativeEnum(
  SchedulingDecisionAction
);

// ─────────────────────────────────────────────────────────────
// 4. SCHEDULE PRIORITIES (Section 31)
// ─────────────────────────────────────────────────────────────

export const SchedulePriority = {
  P0_STOP_TAKEOVER: 0,
  P1_REQUESTED_OR_IMMEDIATE: 1,
  P2_FOLLOW_UP_SEQUENCE: 2,
  P3_RETRY: 3,
} as const;

export type SchedulePriority =
  (typeof SchedulePriority)[keyof typeof SchedulePriority];

// ─────────────────────────────────────────────────────────────
// 5. BUSINESS HOURS & TENANT CONFIG (Section 8, 9, 10, 12)
// ─────────────────────────────────────────────────────────────

export interface DayScheduleConfig {
  enabled: boolean;
  start?: string; // "HH:MM" 24h format, e.g. "09:00"
  end?: string;   // "HH:MM" 24h format, e.g. "18:00"
}

export interface FollowUpSequenceStep {
  step: number;
  delayHours: number;
}

export interface TenantScheduleConfig {
  tenantId?: string;
  timezone: string;
  allow24x7: boolean;
  minimumResponseDelaySeconds: number; // Cooldown (Section 10)
  debounceSeconds: number;             // Inbound debounce window (Section 11)
  maxFollowUpSteps: number;           // Section 12
  followUps: FollowUpSequenceStep[];
  monday: DayScheduleConfig;
  tuesday: DayScheduleConfig;
  wednesday: DayScheduleConfig;
  thursday: DayScheduleConfig;
  friday: DayScheduleConfig;
  saturday: DayScheduleConfig;
  sunday: DayScheduleConfig;
}

export const DefaultTenantScheduleConfig: TenantScheduleConfig = {
  timezone: 'Asia/Kolkata',
  allow24x7: false,
  minimumResponseDelaySeconds: 30, // 30s cooldown
  debounceSeconds: 15,
  maxFollowUpSteps: 3,
  followUps: [
    { step: 1, delayHours: 24 },
    { step: 2, delayHours: 72 },
  ],
  monday: { enabled: true, start: '09:00', end: '18:00' },
  tuesday: { enabled: true, start: '09:00', end: '18:00' },
  wednesday: { enabled: true, start: '09:00', end: '18:00' },
  thursday: { enabled: true, start: '09:00', end: '18:00' },
  friday: { enabled: true, start: '09:00', end: '18:00' },
  saturday: { enabled: false },
  sunday: { enabled: false },
};

// ─────────────────────────────────────────────────────────────
// 6. SCHEDULING INPUT SCHEMAS (Section 4, 5, 6, 12, 18)
// ─────────────────────────────────────────────────────────────

export const ScheduleApprovedResponseInputSchema = z.object({
  tenantId: z.string().optional().default('default'),
  conversationId: z.string().min(1),
  leadId: z.union([z.string(), z.number()]),
  decisionId: z.string().optional(),
  responseId: z.string().min(1),
  approvedText: z.string().min(1),
  nextAction: z.string().optional().default('RESPOND'),
  extractedTiming: z.string().nullable().optional(),
  inboundText: z.string().nullable().optional(),
  campaignId: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  leadTimezone: z.string().nullable().optional(),
  scheduledFor: z.union([z.string(), z.date()]).optional(),
  automationEnabled: z.boolean().optional().default(true),
  humanTakeover: z.boolean().optional().default(false),
  idempotencyKey: z.string().optional(),
});

export type ScheduleApprovedResponseInput = z.input<
  typeof ScheduleApprovedResponseInputSchema
>;

export const ScheduleCampaignFollowUpInputSchema = z.object({
  tenantId: z.string().optional().default('default'),
  conversationId: z.string().min(1),
  leadId: z.union([z.string(), z.number()]),
  campaignId: z.string().nullable().optional(),
  step: z.number().int().min(1).optional().default(1),
  delayHours: z.number().optional(),
  scheduledFor: z.union([z.string(), z.date()]).optional(),
  phone: z.string().nullable().optional(),
  leadTimezone: z.string().nullable().optional(),
  templateText: z.string().optional(),
});

export type ScheduleCampaignFollowUpInput = z.input<
  typeof ScheduleCampaignFollowUpInputSchema
>;

// ─────────────────────────────────────────────────────────────
// 7. SCHEDULING DECISION RESULT SCHEMA (Section 2 & 35)
// ─────────────────────────────────────────────────────────────

export interface SchedulingDecisionResult {
  action: SchedulingDecisionAction;
  scheduledActionId?: string;
  scheduleType: ScheduleType;
  scheduledFor: string; // ISO format
  timezone: string;
  isWithinBusinessHours: boolean;
  cooldownAppliedSeconds: number;
  reason: string;
  priority: number;
  idempotent: boolean;
  metadata?: Record<string, unknown>;
}

// ─────────────────────────────────────────────────────────────
// 8. AUDIT LOG & METRICS (Section 35 & 36)
// ─────────────────────────────────────────────────────────────

export interface SchedulingAuditLog {
  tenantId: string;
  leadId: number | null;
  conversationId: string;
  campaignId: string | null;
  actionId: string;
  actionType: string;
  scheduledFor: string;
  timezone: string;
  status: ScheduledActionStatus;
  attempts: number;
  cancelReason: string | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface SchedulingMetrics {
  scheduled: number;
  sent: number;
  cancelled: number;
  delayed: number;
  failed: number;
  retried: number;
  skipped: number;
  optOutCancellations: number;
  humanTakeoverCancellations: number;
  campaignCancellations: number;
  averageSchedulingDelayMs: number;
  averageSendDelayMs: number;
  followUpCompletionRate: number;
}

// ─────────────────────────────────────────────────────────────
// 9. WORKER OPTIONS & EXECUTION REPORT (Section 33)
// ─────────────────────────────────────────────────────────────

export interface ProcessScheduledActionsOptions {
  tenantId?: string;
  conversationId?: string;
  actionIds?: string[];
  limit?: number;
  now?: Date;
  workerId?: string;
  checkWhatsAppConnection?: boolean;
  dispatchToWhatsApp?: boolean;
}

export interface WorkerExecutionReport {
  processedCount: number;
  sentCount: number;
  delayedCount: number;
  cancelledCount: number;
  failedCount: number;
  retriedCount: number;
  actionIds: string[];
}
