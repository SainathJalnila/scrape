/**
 * P5.10.5 — Human Handoff & Sales Task Management Contract
 *
 * Defines the triggers, task types, priorities, conversation ownership,
 * automation statuses, SLA policies, tenant configs, and audit event models
 * for human handoff and sales operations.
 */

import { z } from 'zod';

export const P5105_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. HUMAN HANDOFF TRIGGERS (Section 2)
// ─────────────────────────────────────────────────────────────

export const HandoffTrigger = {
  HUMAN_REQUESTED: 'HUMAN_REQUESTED',
  COMPLEX_QUERY: 'COMPLEX_QUERY',
  PRICING_NEGOTIATION: 'PRICING_NEGOTIATION',
  MEETING_REQUEST: 'MEETING_REQUEST',
  PURCHASE_INTENT: 'PURCHASE_INTENT',
  COMPLAINT: 'COMPLAINT',
  HIGH_VALUE_LEAD: 'HIGH_VALUE_LEAD',
  AI_UNCERTAIN: 'AI_UNCERTAIN',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  AUTOMATION_DISABLED: 'AUTOMATION_DISABLED',
  MANUAL_TAKEOVER: 'MANUAL_TAKEOVER',
} as const;

export type HandoffTrigger = (typeof HandoffTrigger)[keyof typeof HandoffTrigger];
export const HandoffTriggerSchema = z.nativeEnum(HandoffTrigger);

// ─────────────────────────────────────────────────────────────
// 2. TASK TYPES (Section 11)
// ─────────────────────────────────────────────────────────────

export const TaskType = {
  CALL_LEAD: 'CALL_LEAD',
  REPLY_TO_LEAD: 'REPLY_TO_LEAD',
  MEETING_REQUEST: 'MEETING_REQUEST',
  PRICING_DISCUSSION: 'PRICING_DISCUSSION',
  QUALIFY_LEAD: 'QUALIFY_LEAD',
  HUMAN_REVIEW: 'HUMAN_REVIEW',
  GENERAL_FOLLOW_UP: 'GENERAL_FOLLOW_UP',
} as const;

export type TaskType = (typeof TaskType)[keyof typeof TaskType];
export const TaskTypeSchema = z.nativeEnum(TaskType);

// ─────────────────────────────────────────────────────────────
// 3. TASK PRIORITY (Section 12)
// ─────────────────────────────────────────────────────────────

export const TaskPriority = {
  P0: 'P0', // URGENT
  P1: 'P1', // HIGH
  P2: 'P2', // NORMAL
  P3: 'P3', // LOW
} as const;

export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];
export const TaskPrioritySchema = z.nativeEnum(TaskPriority);

// ─────────────────────────────────────────────────────────────
// 4. TASK STATUS (Section 20)
// ─────────────────────────────────────────────────────────────

export const TaskStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  WAITING: 'WAITING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];
export const TaskStatusSchema = z.nativeEnum(TaskStatus);

// ─────────────────────────────────────────────────────────────
// 5. CONVERSATION OWNERSHIP & AUTOMATION STATUS (Section 9, 23, 32)
// ─────────────────────────────────────────────────────────────

export const ConversationOwnership = {
  AI: 'AI',
  HUMAN: 'HUMAN',
  MANUAL_ONLY: 'MANUAL_ONLY',
} as const;

export type ConversationOwnership =
  (typeof ConversationOwnership)[keyof typeof ConversationOwnership];

export const AutomationStatus = {
  ACTIVE: 'ACTIVE',
  HUMAN_HANDOFF: 'HUMAN_HANDOFF',
  PAUSED: 'PAUSED',
  MANUAL_ONLY: 'MANUAL_ONLY',
  STOPPED: 'STOPPED',
} as const;

export type AutomationStatus =
  (typeof AutomationStatus)[keyof typeof AutomationStatus];

// ─────────────────────────────────────────────────────────────
// 6. ACTIVITY LOG ACTIONS (Section 33)
// ─────────────────────────────────────────────────────────────

export const HandoffActivityType = {
  HUMAN_HANDOFF_CREATED: 'HUMAN_HANDOFF_CREATED',
  TASK_ASSIGNED: 'TASK_ASSIGNED',
  TASK_STARTED: 'TASK_STARTED',
  TASK_COMPLETED: 'TASK_COMPLETED',
  AUTOMATION_PAUSED: 'AUTOMATION_PAUSED',
  AUTOMATION_RESUMED: 'AUTOMATION_RESUMED',
  MANUAL_TAKEOVER: 'MANUAL_TAKEOVER',
} as const;

export type HandoffActivityType =
  (typeof HandoffActivityType)[keyof typeof HandoffActivityType];

// ─────────────────────────────────────────────────────────────
// 7. NOTIFICATION TYPES (Section 24, 25)
// ─────────────────────────────────────────────────────────────

export const NotificationType = {
  TASK_ASSIGNED: 'TASK_ASSIGNED',
  TASK_OVERDUE: 'TASK_OVERDUE',
  TASK_ESCALATION: 'TASK_ESCALATION',
} as const;

export type NotificationType =
  (typeof NotificationType)[keyof typeof NotificationType];

// ─────────────────────────────────────────────────────────────
// 8. EVENT EMISSION (Section 29)
// ─────────────────────────────────────────────────────────────

export interface HumanHandoffCreatedEvent {
  eventName: 'HumanHandoffCreated';
  taskId: string;
  tenantId: string;
  leadId: string | number;
  conversationId: string;
  reason: HandoffTrigger;
  priority: TaskPriority;
  assignedUserId?: number | null;
  timestamp: string;
}

// ─────────────────────────────────────────────────────────────
// 9. CONFIGURATION & SLA (Section 6, 26, 28)
// ─────────────────────────────────────────────────────────────

export interface TenantHandoffConfig {
  tenantId: string;
  highValueThreshold: number; // score threshold to trigger handoff (e.g. 80)
  enableHighValueHandoff: boolean;
  autoResumeOnTaskCompletion: boolean; // default false
  businessHoursStart: string; // "09:00"
  businessHoursEnd: string; // "18:00"
  timezone: string; // "Asia/Kolkata"
  slaMinutes: {
    P0: number; // e.g. 30 mins
    P1: number; // e.g. 120 mins
    P2: number; // e.g. 240 mins (4h)
    P3: number; // e.g. 1440 mins (24h)
  };
  roundRobinUserIds?: number[];
  activeTeams?: Record<string, number[]>; // teamId -> userIds
}

export const DefaultTenantHandoffConfig: TenantHandoffConfig = {
  tenantId: 'default',
  highValueThreshold: 80,
  enableHighValueHandoff: true,
  autoResumeOnTaskCompletion: false,
  businessHoursStart: '09:00',
  businessHoursEnd: '18:00',
  timezone: 'Asia/Kolkata',
  slaMinutes: {
    P0: 30,
    P1: 120,
    P2: 240,
    P3: 1440,
  },
  roundRobinUserIds: [],
  activeTeams: {},
};

// ─────────────────────────────────────────────────────────────
// 10. EVALUATION & HANDOFF INPUT SCHEMAS (Section 2-8, 10)
// ─────────────────────────────────────────────────────────────

export const EvaluateHandoffInputSchema = z.object({
  tenantId: z.string().default('default'),
  conversationId: z.string().min(1, 'conversationId is required'),
  leadId: z.union([z.string(), z.number()]).optional().nullable(),
  inboundText: z.string().optional().nullable(),
  classification: z.string().optional().nullable(),
  aiConfidence: z.number().optional().nullable(),
  leadScore: z.number().optional().nullable(),
  validationStatus: z.string().optional().nullable(),
  validationIssues: z.array(z.string()).optional(),
  automationEnabled: z.boolean().default(true),
  manualTakeover: z.boolean().default(false),
  campaignId: z.string().optional().nullable(),
  assignedUserId: z.number().optional().nullable(),
  assignedTeamId: z.string().optional().nullable(),
  explicitRequestedTiming: z.string().optional().nullable(),
  actor: z.string().default('SYSTEM'),
  actorId: z.number().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type EvaluateHandoffInput = z.input<typeof EvaluateHandoffInputSchema>;
export type EvaluateHandoffParsedInput = z.infer<typeof EvaluateHandoffInputSchema>;

export interface SalesTaskRecord {
  id: string;
  tenantId: string;
  leadId: number | null;
  conversationId: string;
  campaignId: string | null;
  assignedUserId: number | null;
  assignedTeamId: string | null;
  type: TaskType;
  priority: TaskPriority;
  reason: HandoffTrigger;
  title: string;
  description: string;
  status: TaskStatus;
  dueAt: Date | null;
  resumedAutomation: boolean;
  manualOnly: boolean;
  completedAt: Date | null;
  completedBy: number | null;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface HandoffResult {
  handoffTriggered: boolean;
  reason: HandoffTrigger | null;
  task: SalesTaskRecord | null;
  isDuplicate: boolean;
  automationStatus: AutomationStatus;
  ownership: ConversationOwnership;
  notificationSent: boolean;
  pendingActionsCancelled: number;
}

// ─────────────────────────────────────────────────────────────
// 11. DASHBOARD & METRICS SCHEMAS (Section 34, 35)
// ─────────────────────────────────────────────────────────────

export interface HandoffDashboardMetrics {
  openTasks: number;
  highPriorityTasks: number;
  overdueTasks: number;
  assignedTasks: number;
  unassignedTasks: number;
  completedToday: number;
  handoffsByReason: Record<string, number>;
  handoffsByCampaign: Record<string, number>;
  handoffsBySalesperson: Record<string, number>;
  averageResponseToHandoffTimeMs: number;
  averageTaskCompletionTimeMs: number;
  automationResumedCount: number;
  manualOnlyConversationsCount: number;
}
