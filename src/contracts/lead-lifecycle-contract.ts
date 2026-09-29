/**
 * P4.6 — Lead Lifecycle Synchronization Contract
 *
 * Defines the canonical lead lifecycle states, ownership, valid transitions,
 * event schemas, and transition validation functions between Extractly and Sandesh.
 */

import { z } from 'zod';

export const LIFECYCLE_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. CANONICAL LIFECYCLE STATUSES
// ─────────────────────────────────────────────────────────────

export const LeadLifecycleStatus = {
  // Extractly Owned
  DISCOVERED: 'DISCOVERED',
  ANALYZED: 'ANALYZED',
  QUALIFIED: 'QUALIFIED',
  OUTREACH_READY: 'OUTREACH_READY',

  // Sandesh / WhatsApp Owned
  QUEUED: 'QUEUED',
  SENDING: 'SENDING',
  SENT: 'SENT',
  DELIVERED: 'DELIVERED',
  READ: 'READ',
  REPLIED: 'REPLIED',

  // Sales CRM Owned
  INTERESTED: 'INTERESTED',
  OPPORTUNITY: 'OPPORTUNITY',
  CUSTOMER: 'CUSTOMER',

  // Alternative Terminal State
  LOST: 'LOST',
} as const;

export type LeadLifecycleStatus =
  (typeof LeadLifecycleStatus)[keyof typeof LeadLifecycleStatus];

export const LeadLifecycleStatusSchema = z.nativeEnum(LeadLifecycleStatus);

// ─────────────────────────────────────────────────────────────
// 2. STATUS OWNERSHIP
// ─────────────────────────────────────────────────────────────

export const StatusOwner = {
  EXTRACTLY: 'EXTRACTLY',
  SANDESH: 'SANDESH',
  WHATSAPP: 'WHATSAPP',
  SALES: 'SALES',
} as const;

export type StatusOwner = (typeof StatusOwner)[keyof typeof StatusOwner];

export const STATUS_OWNERSHIP_MAP: Record<LeadLifecycleStatus, StatusOwner> = {
  DISCOVERED: StatusOwner.EXTRACTLY,
  ANALYZED: StatusOwner.EXTRACTLY,
  QUALIFIED: StatusOwner.EXTRACTLY,
  OUTREACH_READY: StatusOwner.EXTRACTLY,

  QUEUED: StatusOwner.SANDESH,
  SENDING: StatusOwner.SANDESH,
  SENT: StatusOwner.WHATSAPP,
  DELIVERED: StatusOwner.WHATSAPP,
  READ: StatusOwner.WHATSAPP,
  REPLIED: StatusOwner.WHATSAPP,

  INTERESTED: StatusOwner.SALES,
  OPPORTUNITY: StatusOwner.SALES,
  CUSTOMER: StatusOwner.SALES,
  LOST: StatusOwner.SALES,
};

// ─────────────────────────────────────────────────────────────
// 3. MONOTONIC PRIORITY / HIERARCHY
// ─────────────────────────────────────────────────────────────

export const LIFECYCLE_STATUS_PRIORITY: Record<LeadLifecycleStatus, number> = {
  DISCOVERED: 10,
  ANALYZED: 20,
  QUALIFIED: 30,
  OUTREACH_READY: 40,
  QUEUED: 50,
  SENDING: 60,
  SENT: 70,
  DELIVERED: 80,
  READ: 90,
  REPLIED: 100,
  INTERESTED: 110,
  OPPORTUNITY: 120,
  CUSTOMER: 130,
  LOST: 130, // Terminal
};

// ─────────────────────────────────────────────────────────────
// 4. ALLOWED TRANSITIONS & VALID SHORTCUTS (Step 3 & 5)
// ─────────────────────────────────────────────────────────────

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<
  LeadLifecycleStatus,
  LeadLifecycleStatus[]
> = {
  DISCOVERED: [
    LeadLifecycleStatus.ANALYZED,
    LeadLifecycleStatus.QUALIFIED,
    LeadLifecycleStatus.LOST,
  ],
  ANALYZED: [
    LeadLifecycleStatus.QUALIFIED,
    LeadLifecycleStatus.OUTREACH_READY,
    LeadLifecycleStatus.LOST,
  ],
  QUALIFIED: [
    LeadLifecycleStatus.OUTREACH_READY,
    LeadLifecycleStatus.QUEUED,
    LeadLifecycleStatus.LOST,
  ],
  OUTREACH_READY: [
    LeadLifecycleStatus.QUEUED,
    LeadLifecycleStatus.SENDING,
    LeadLifecycleStatus.SENT,
    LeadLifecycleStatus.LOST,
  ],
  QUEUED: [
    LeadLifecycleStatus.SENDING,
    LeadLifecycleStatus.SENT,
    LeadLifecycleStatus.LOST,
  ],
  SENDING: [
    LeadLifecycleStatus.SENT,
    LeadLifecycleStatus.DELIVERED,
    LeadLifecycleStatus.LOST,
  ],
  SENT: [
    LeadLifecycleStatus.DELIVERED,
    LeadLifecycleStatus.READ,
    LeadLifecycleStatus.REPLIED, // Valid shortcut: reply received without delivery/read receipt
    LeadLifecycleStatus.LOST,
  ],
  DELIVERED: [
    LeadLifecycleStatus.READ,
    LeadLifecycleStatus.REPLIED, // Valid shortcut: reply received without read receipt
    LeadLifecycleStatus.LOST,
  ],
  READ: [
    LeadLifecycleStatus.REPLIED,
    LeadLifecycleStatus.INTERESTED,
    LeadLifecycleStatus.LOST,
  ],
  REPLIED: [
    LeadLifecycleStatus.INTERESTED,
    LeadLifecycleStatus.OPPORTUNITY,
    LeadLifecycleStatus.CUSTOMER,
    LeadLifecycleStatus.LOST,
  ],
  INTERESTED: [
    LeadLifecycleStatus.OPPORTUNITY,
    LeadLifecycleStatus.CUSTOMER,
    LeadLifecycleStatus.LOST,
  ],
  OPPORTUNITY: [
    LeadLifecycleStatus.CUSTOMER,
    LeadLifecycleStatus.LOST,
  ],
  CUSTOMER: [], // Terminal State: Cannot transition back to outreach/sending
  LOST: [],     // Terminal State
};

export const TERMINAL_STATES: ReadonlySet<LeadLifecycleStatus> = new Set([
  LeadLifecycleStatus.CUSTOMER,
  LeadLifecycleStatus.LOST,
]);

/**
 * Checks whether a proposed lifecycle transition is valid according to the state machine rules.
 */
export function canTransitionLifecycle(
  currentStatus: LeadLifecycleStatus | string | null | undefined,
  targetStatus: LeadLifecycleStatus,
  options: { allowManualOverride?: boolean } = {}
): {
  allowed: boolean;
  isSameStatus?: boolean;
  isConflict?: boolean;
  reason?: string;
} {
  if (!currentStatus) {
    // New or uninitialized lead can transition into early states
    return { allowed: true };
  }

  const current = currentStatus as LeadLifecycleStatus;

  // Idempotent: transition to same status is allowed but a no-op
  if (current === targetStatus) {
    return { allowed: true, isSameStatus: true };
  }

  // Terminal state protections (Step 17)
  if (TERMINAL_STATES.has(current)) {
    if (options.allowManualOverride) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Cannot transition from terminal state '${current}' to '${targetStatus}'. Lead has already reached completion.`,
    };
  }

  // Conflict / Out-of-order resolution (Step 15):
  // If an older event arrives after a newer event (e.g. SENT arrives after READ),
  // protect the advanced state.
  const currentPriority = LIFECYCLE_STATUS_PRIORITY[current] ?? 0;
  const targetPriority = LIFECYCLE_STATUS_PRIORITY[targetStatus] ?? 0;

  if (targetPriority < currentPriority) {
    return {
      allowed: false,
      isConflict: true,
      reason: `Out-of-order status update rejected: Target status '${targetStatus}' (priority ${targetPriority}) is lower than current status '${current}' (priority ${currentPriority}). Preserving higher status.`,
    };
  }

  // Standard transition lookup
  const allowedTargets = ALLOWED_LIFECYCLE_TRANSITIONS[current] || [];
  if (allowedTargets.includes(targetStatus)) {
    return { allowed: true };
  }

  // Manual manager overrides (Step 18)
  if (options.allowManualOverride) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Invalid transition: Direct transition from '${current}' to '${targetStatus}' is not permitted. Allowed targets: [${allowedTargets.join(', ')}].`,
  };
}

// ─────────────────────────────────────────────────────────────
// 5. EVENT CONTRACT SCHEMA (Step 20)
// ─────────────────────────────────────────────────────────────

export const LifecycleEventType = {
  LEAD_DISCOVERED: 'LEAD_DISCOVERED',
  LEAD_ANALYZED: 'LEAD_ANALYZED',
  LEAD_QUALIFIED: 'LEAD_QUALIFIED',
  LEAD_OUTREACH_READY: 'LEAD_OUTREACH_READY',
  MESSAGE_QUEUED: 'MESSAGE_QUEUED',
  MESSAGE_SENDING: 'MESSAGE_SENDING',
  MESSAGE_SENT: 'MESSAGE_SENT',
  MESSAGE_DELIVERED: 'MESSAGE_DELIVERED',
  MESSAGE_READ: 'MESSAGE_READ',
  LEAD_REPLIED: 'LEAD_REPLIED',
  LEAD_INTERESTED: 'LEAD_INTERESTED',
  LEAD_OPPORTUNITY: 'LEAD_OPPORTUNITY',
  OPPORTUNITY_CREATED: 'OPPORTUNITY_CREATED',
  LEAD_WON: 'LEAD_WON',
  CUSTOMER_CREATED: 'CUSTOMER_CREATED',
  REVENUE_RECORDED: 'REVENUE_RECORDED',
  LEAD_LOST: 'LEAD_LOST',
  MANUAL_OVERRIDE: 'MANUAL_OVERRIDE',
} as const;

export type LifecycleEventType =
  (typeof LifecycleEventType)[keyof typeof LifecycleEventType];

export const EVENT_TYPE_TO_STATUS: Record<LifecycleEventType, LeadLifecycleStatus> = {
  LEAD_DISCOVERED: LeadLifecycleStatus.DISCOVERED,
  LEAD_ANALYZED: LeadLifecycleStatus.ANALYZED,
  LEAD_QUALIFIED: LeadLifecycleStatus.QUALIFIED,
  LEAD_OUTREACH_READY: LeadLifecycleStatus.OUTREACH_READY,
  MESSAGE_QUEUED: LeadLifecycleStatus.QUEUED,
  MESSAGE_SENDING: LeadLifecycleStatus.SENDING,
  MESSAGE_SENT: LeadLifecycleStatus.SENT,
  MESSAGE_DELIVERED: LeadLifecycleStatus.DELIVERED,
  MESSAGE_READ: LeadLifecycleStatus.READ,
  LEAD_REPLIED: LeadLifecycleStatus.REPLIED,
  LEAD_INTERESTED: LeadLifecycleStatus.INTERESTED,
  LEAD_OPPORTUNITY: LeadLifecycleStatus.OPPORTUNITY,
  OPPORTUNITY_CREATED: LeadLifecycleStatus.OPPORTUNITY,
  LEAD_WON: LeadLifecycleStatus.CUSTOMER,
  CUSTOMER_CREATED: LeadLifecycleStatus.CUSTOMER,
  REVENUE_RECORDED: LeadLifecycleStatus.CUSTOMER,
  LEAD_LOST: LeadLifecycleStatus.LOST,
  MANUAL_OVERRIDE: LeadLifecycleStatus.OUTREACH_READY,
};

export const LifecycleEventEnvelopeSchema = z.object({
  eventId: z.string().min(1, 'eventId is required'),
  eventType: z.string().min(1, 'eventType is required'),
  source: z.string().min(1, 'source is required'),
  contractVersion: z.string().default(LIFECYCLE_CONTRACT_VERSION),
  tenantId: z.string().min(1, 'tenantId is required'),
  leadId: z.union([z.string(), z.number()]),
  contactId: z.string().optional().nullable(),
  campaignId: z.string().optional().nullable(),
  messageId: z.string().optional().nullable(),
  correlationId: z.string().optional().nullable(),
  targetStatus: LeadLifecycleStatusSchema.optional(),
  reason: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.any()).optional().nullable(),
  timestamp: z.union([z.string(), z.date()]).optional(),
});

export type LifecycleEventEnvelope = z.infer<typeof LifecycleEventEnvelopeSchema>;
