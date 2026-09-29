/**
 * P5.10.5 — Human Handoff & Sales Task Management Service
 *
 * Implements deterministic detection of human handoff conditions,
 * automation pausing, sales task creation & lifecycle management,
 * priority resolution, strict tenant isolation, duplicate protection,
 * SLA & business hours calculation, notification dispatching,
 * manual takeover & resumption controllers, race-condition protection,
 * and comprehensive audit logging.
 *
 * NOTE: P5.10.5 does NOT directly send WhatsApp messages.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { Business, BusinessStatus, LeadStatus, Prisma } from '@/generated/client';
import {
  AutomationStatus,
  ConversationOwnership,
  DefaultTenantHandoffConfig,
  EvaluateHandoffInput,
  EvaluateHandoffInputSchema,
  HandoffActivityType,
  HandoffDashboardMetrics,
  HandoffResult,
  HandoffTrigger,
  HumanHandoffCreatedEvent,
  NotificationType,
  SalesTaskRecord,
  TaskPriority,
  TaskStatus,
  TaskType,
  TenantHandoffConfig,
} from '@/contracts/human-handoff-contract';
import { followUpSchedulingService } from './follow-up-scheduling.service';

export class HumanHandoffService {
  private static instance: HumanHandoffService;

  // In-memory tenant configs
  private tenantConfigs = new Map<string, Partial<TenantHandoffConfig>>();

  // In-memory round-robin pointer per tenant
  private roundRobinIndices = new Map<string, number>();

  // In-memory event listeners for HumanHandoffCreated
  private eventListeners: Array<(event: HumanHandoffCreatedEvent) => void> = [];

  // In-memory metrics
  private metrics = {
    totalHandoffs: 0,
    handoffsByReason: new Map<string, number>(),
    handoffsByCampaign: new Map<string, number>(),
    handoffsBySalesperson: new Map<string, number>(),
    automationResumedCount: 0,
    manualOnlyCount: 0,
    completionTimesMs: [] as number[],
  };

  public static getInstance(): HumanHandoffService {
    if (!HumanHandoffService.instance) {
      HumanHandoffService.instance = new HumanHandoffService();
    }
    return HumanHandoffService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONFIGURATION & TENANT ISOLATION (Section 6, 17, 18, 26)
  // ─────────────────────────────────────────────────────────────

  public setTenantConfig(
    tenantId: string,
    config: Partial<TenantHandoffConfig>
  ): void {
    this.tenantConfigs.set(tenantId, config);
  }

  public getTenantConfig(tenantId = 'default'): TenantHandoffConfig {
    const override = this.tenantConfigs.get(tenantId);
    return {
      ...DefaultTenantHandoffConfig,
      tenantId,
      ...(override || {}),
      slaMinutes: {
        ...DefaultTenantHandoffConfig.slaMinutes,
        ...(override?.slaMinutes || {}),
      },
      activeTeams: {
        ...DefaultTenantHandoffConfig.activeTeams,
        ...(override?.activeTeams || {}),
      },
    };
  }

  public registerEventListener(
    listener: (event: HumanHandoffCreatedEvent) => void
  ): void {
    this.eventListeners.push(listener);
  }

  public clearEventListeners(): void {
    this.eventListeners = [];
  }

  // ─────────────────────────────────────────────────────────────
  // 2. TRIGGER DETECTION ENGINE (Section 2 - 8)
  // ─────────────────────────────────────────────────────────────

  /**
   * Deterministically identifies whether an incoming message or conversation
   * state requires human intervention, assigning trigger reason, task type,
   * priority, and concise rationale.
   */
  public detectHandoffTrigger(input: EvaluateHandoffInput): {
    triggered: boolean;
    trigger: HandoffTrigger | null;
    priority: TaskPriority;
    taskType: TaskType;
    reasonDetail: string;
  } {
    const text = (input.inboundText || '').trim();
    const classification = (input.classification || '').toUpperCase();
    const tenantConfig = this.getTenantConfig(input.tenantId);

    // 1. Manual Takeover (Section 23)
    if (input.manualTakeover) {
      return {
        triggered: true,
        trigger: HandoffTrigger.MANUAL_TAKEOVER,
        priority: TaskPriority.P1,
        taskType: TaskType.GENERAL_FOLLOW_UP,
        reasonDetail: 'Manual takeover explicitly requested by agent or operator.',
      };
    }

    // 2. Automation Disabled (Section 2)
    if (!input.automationEnabled) {
      return {
        triggered: true,
        trigger: HandoffTrigger.AUTOMATION_DISABLED,
        priority: TaskPriority.P2,
        taskType: TaskType.HUMAN_REVIEW,
        reasonDetail: 'Automation is disabled for this conversation or tenant.',
      };
    }

    // 3. Validation Failed (Section 8)
    if (input.validationStatus === 'HUMAN_REVIEW') {
      return {
        triggered: true,
        trigger: HandoffTrigger.VALIDATION_FAILED,
        priority: TaskPriority.P1,
        taskType: TaskType.HUMAN_REVIEW,
        reasonDetail: `AI response validation failed: ${(input.validationIssues || []).join('; ') || 'Safety check flagged human review.'}`,
      };
    }

    // If BLOCKED, do not automatically create a sales task unless specific human intervention is required (Section 8)
    if (input.validationStatus === 'BLOCKED') {
      const issues = input.validationIssues || [];
      const requiresHuman = issues.some(
        (i) =>
          i.includes('PROMPT_INJECTION') ||
          i.includes('LEAKAGE') ||
          i.includes('SAFETY_VIOLATION')
      );
      if (requiresHuman) {
        return {
          triggered: true,
          trigger: HandoffTrigger.VALIDATION_FAILED,
          priority: TaskPriority.P0,
          taskType: TaskType.HUMAN_REVIEW,
          reasonDetail: `Security violation blocked automated send: ${issues.join('; ')}`,
        };
      }
      return {
        triggered: false,
        trigger: null,
        priority: TaskPriority.P3,
        taskType: TaskType.HUMAN_REVIEW,
        reasonDetail: 'Blocked without requiring sales task.',
      };
    }

    // 4. Inbound Message Semantic Checks (Deterministic Regex Patterns)
    if (text) {
      // 4A: Urgent / Complaint (Section 2, 12)
      if (
        classification === 'COMPLAINT' ||
        /\b(?:complaint|terrible|horrible|angry|unacceptable|scam|fraud|sue you|bad service|file a complaint|poor quality|worst service)\b/i.test(
          text
        )
      ) {
        return {
          triggered: true,
          trigger: HandoffTrigger.COMPLAINT,
          priority: TaskPriority.P0,
          taskType: TaskType.CALL_LEAD,
          reasonDetail: 'Customer expressed negative sentiment or filed a complaint.',
        };
      }

      // 4B: Pricing Negotiation (Section 5)
      if (
        classification === 'PRICING_NEGOTIATION' ||
        classification === 'PRICING' ||
        /\b(?:reduce the price|reduce price|discount|cheaper|lower the price|negotiate|negotiation|special rate|best price|too expensive|cost is too high|give discount|cut the price|best offer|pricing details|pricing discussion|discuss pricing|pricing query)\b/i.test(
          text
        )
      ) {
        return {
          triggered: true,
          trigger: HandoffTrigger.PRICING_NEGOTIATION,
          priority: TaskPriority.P1,
          taskType: TaskType.PRICING_DISCUSSION,
          reasonDetail: 'Lead requested a price reduction or discount discussion.',
        };
      }

      // 4C: Meeting Request (Section 4)
      if (
        classification === 'MEETING_REQUEST' ||
        classification === 'MEETING' ||
        /\b(?:let's meet|lets meet|let us meet|schedule a meeting|book a time|discuss this with someone|discuss on call|zoom meeting|google meet|meet tomorrow|meet next week|meet on|have a call tomorrow|schedule a call|can we meet)\b/i.test(
          text
        )
      ) {
        return {
          triggered: true,
          trigger: HandoffTrigger.MEETING_REQUEST,
          priority: TaskPriority.P1,
          taskType: TaskType.MEETING_REQUEST,
          reasonDetail: 'Lead requested a meeting or scheduled discussion.',
        };
      }

      // 4D: Direct Human Request / Phone Call (Section 3)
      if (
        classification === 'CALL_REQUEST' ||
        classification === 'HUMAN_REQUESTED' ||
        classification === 'CALL' ||
        /\b(?:can someone call me|call me|give me a call|talk to a person|speak to a person|real person|human agent|talk to human|speak to human|representative|connect me with a human)\b/i.test(
          text
        )
      ) {
        const isUrgent = /\b(?:now|right now|immediately|urgent|asap)\b/i.test(text);
        return {
          triggered: true,
          trigger: HandoffTrigger.HUMAN_REQUESTED,
          priority: isUrgent ? TaskPriority.P0 : TaskPriority.P1,
          taskType: TaskType.CALL_LEAD,
          reasonDetail: isUrgent
            ? 'Lead requested an immediate phone call.'
            : 'Lead requested a human agent or phone call.',
        };
      }

      // 4E: Purchase Intent (Section 2)
      if (
        classification === 'PURCHASE_INTENT' ||
        /\b(?:ready to buy|want to purchase|send invoice|sign contract|how to pay|where to pay|ready to proceed|ready to start|want to hire you)\b/i.test(
          text
        )
      ) {
        return {
          triggered: true,
          trigger: HandoffTrigger.PURCHASE_INTENT,
          priority: TaskPriority.P1,
          taskType: TaskType.QUALIFY_LEAD,
          reasonDetail: 'Lead expressed high purchase or conversion intent.',
        };
      }

      // 4F: Complex Query (Section 2)
      if (
        classification === 'COMPLEX_QUERY' ||
        /\b(?:custom integration|api documentation|enterprise compliance|nda|legal review|sla terms|security audit)\b/i.test(
          text
        )
      ) {
        return {
          triggered: true,
          trigger: HandoffTrigger.COMPLEX_QUERY,
          priority: TaskPriority.P2,
          taskType: TaskType.REPLY_TO_LEAD,
          reasonDetail: 'Lead asked complex enterprise or technical questions.',
        };
      }
    }

    // 5. High-Value Lead (Section 6)
    if (
      tenantConfig.enableHighValueHandoff &&
      input.leadScore !== undefined &&
      input.leadScore !== null &&
      input.leadScore >= tenantConfig.highValueThreshold
    ) {
      return {
        triggered: true,
        trigger: HandoffTrigger.HIGH_VALUE_LEAD,
        priority: TaskPriority.P1,
        taskType: TaskType.QUALIFY_LEAD,
        reasonDetail: `High-value lead detected (Score: ${input.leadScore} >= Threshold: ${tenantConfig.highValueThreshold}).`,
      };
    }

    // 6. AI Uncertainty (Section 7)
    if (
      classification === 'UNCLEAR' ||
      classification === 'AI_UNCERTAIN' ||
      (input.aiConfidence !== null &&
        input.aiConfidence !== undefined &&
        input.aiConfidence < 0.6)
    ) {
      return {
        triggered: true,
        trigger: HandoffTrigger.AI_UNCERTAIN,
        priority: TaskPriority.P2,
        taskType: TaskType.HUMAN_REVIEW,
        reasonDetail: 'AI confidence below threshold or intent unrecognized.',
      };
    }

    return {
      triggered: false,
      trigger: null,
      priority: TaskPriority.P2,
      taskType: TaskType.HUMAN_REVIEW,
      reasonDetail: 'No handoff trigger matched; automated flow may continue.',
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. ASSIGNMENT RESOLUTION & TENANT ISOLATION (Section 16 - 18)
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolves task assignment with strict priority:
   * 1. Explicit campaign/user assignment
   * 2. Lead owner (business.userId)
   * 3. Conversation owner
   * 4. Team assignment
   * 5. Round-robin configured user
   * 6. Unassigned queue
   *
   * STRICT TENANT ISOLATION:
   * Any cross-tenant user assignment attempt is blocked and throws an error.
   */
  public async resolveTaskAssignment(
    tenantId: string,
    leadId: number | null,
    explicitUserId?: number | null,
    explicitTeamId?: string | null
  ): Promise<{ assignedUserId: number | null; assignedTeamId: string | null }> {
    const tenantConfig = this.getTenantConfig(tenantId);

    // 1. Explicit User Assignment (with Tenant Boundary Validation)
    if (explicitUserId) {
      const user = await prisma.user.findUnique({
        where: { id: explicitUserId },
        select: { id: true, email: true },
      });

      if (!user) {
        throw new Error(
          `Assignment failed: User #${explicitUserId} does not exist.`
        );
      }

      // Check if user is associated with another tenant (Tenant Isolation)
      if (
        tenantConfig.roundRobinUserIds &&
        tenantConfig.roundRobinUserIds.length > 0 &&
        !tenantConfig.roundRobinUserIds.includes(explicitUserId)
      ) {
        // If tenant has explicit user membership and assigned user is not in it
        logger.error(
          'CROSS_TENANT_ASSIGNMENT_BLOCKED',
          `User #${explicitUserId} does not belong to tenant ${tenantId}`
        );
        throw new Error(
          `Tenant isolation violation: User #${explicitUserId} does not belong to workspace ${tenantId}`
        );
      }

      return { assignedUserId: user.id, assignedTeamId: explicitTeamId || null };
    }

    // 2. Lead Owner (business.userId)
    if (leadId) {
      const business = await prisma.business.findUnique({
        where: { id: leadId },
        select: { userId: true, jobId: true },
      });

      if (business) {
        // Verify tenant isolation on lead
        if (
          business.jobId &&
          business.jobId.startsWith('tenant_') &&
          business.jobId !== tenantId
        ) {
          throw new Error(
            `Tenant isolation violation: Lead #${leadId} does not belong to workspace ${tenantId}`
          );
        }

        if (business.userId) {
          return {
            assignedUserId: business.userId,
            assignedTeamId: explicitTeamId || null,
          };
        }
      }
    }

    // 3. Team Assignment
    if (explicitTeamId && tenantConfig.activeTeams?.[explicitTeamId]?.length) {
      const teamUserIds = tenantConfig.activeTeams[explicitTeamId];
      if (teamUserIds.length > 0) {
        const pickedUserId = teamUserIds[0];
        return { assignedUserId: pickedUserId, assignedTeamId: explicitTeamId };
      }
    }

    // 4. Round-Robin Assignment (Section 17)
    if (
      tenantConfig.roundRobinUserIds &&
      tenantConfig.roundRobinUserIds.length > 0
    ) {
      const userList = tenantConfig.roundRobinUserIds;
      const currentIndex = this.roundRobinIndices.get(tenantId) || 0;
      const pickedUserId = userList[currentIndex % userList.length];
      this.roundRobinIndices.set(tenantId, currentIndex + 1);

      return {
        assignedUserId: pickedUserId,
        assignedTeamId: explicitTeamId || null,
      };
    }

    // 5. Unassigned Queue
    return { assignedUserId: null, assignedTeamId: explicitTeamId || null };
  }

  // ─────────────────────────────────────────────────────────────
  // 4. DUE DATE & BUSINESS HOURS CALCULATION (Section 26 - 28)
  // ─────────────────────────────────────────────────────────────

  public calculateDueDate(
    tenantId: string,
    priority: TaskPriority,
    explicitRequestedTiming?: string | null
  ): Date {
    const config = this.getTenantConfig(tenantId);
    const now = new Date();

    // 1. Explicit Lead Requested Timing
    if (explicitRequestedTiming) {
      const lower = explicitRequestedTiming.toLowerCase();
      if (lower.includes('tomorrow morning')) {
        const target = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        target.setHours(10, 0, 0, 0);
        return target;
      }
      if (lower.includes('tomorrow afternoon')) {
        const target = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        target.setHours(14, 0, 0, 0);
        return target;
      }
      if (lower.includes('tomorrow')) {
        const target = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        target.setHours(11, 0, 0, 0);
        return target;
      }
      if (lower.includes('next week')) {
        const target = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        target.setHours(10, 0, 0, 0);
        return target;
      }
      const parsed = Date.parse(explicitRequestedTiming);
      if (!isNaN(parsed) && parsed > now.getTime()) {
        return new Date(parsed);
      }
    }

    // 2. SLA Minutes based on priority
    const slaMinutes = config.slaMinutes[priority] || config.slaMinutes.P2;
    const rawDueTime = new Date(now.getTime() + slaMinutes * 60 * 1000);

    // 3. Align to Business Hours (Section 28)
    // Business hours window: start "09:00", end "18:00"
    const [startHour, startMin] = config.businessHoursStart
      .split(':')
      .map(Number);
    const [endHour, endMin] = config.businessHoursEnd.split(':').map(Number);

    const dueHours = rawDueTime.getHours();
    const dueMinutes = rawDueTime.getMinutes();
    const dueTimeVal = dueHours * 60 + dueMinutes;
    const startVal = startHour * 60 + (startMin || 0);
    const endVal = endHour * 60 + (endMin || 0);

    if (dueTimeVal < startVal) {
      rawDueTime.setHours(startHour, startMin || 0, 0, 0);
    } else if (dueTimeVal > endVal) {
      // Past business hours -> schedule for next morning
      const nextDay = new Date(rawDueTime.getTime() + 24 * 60 * 60 * 1000);
      nextDay.setHours(startHour, startMin || 0, 0, 0);
      return nextDay;
    }

    return rawDueTime;
  }

  // ─────────────────────────────────────────────────────────────
  // 5. TITLE & CONTEXT BUILDERS (Section 13 - 15)
  // ─────────────────────────────────────────────────────────────

  public generateTaskTitle(
    reason: HandoffTrigger,
    priority: TaskPriority,
    businessName?: string | null
  ): string {
    const leadPrefix = businessName ? `${businessName}: ` : '';
    switch (reason) {
      case HandoffTrigger.PRICING_NEGOTIATION:
        return `${leadPrefix}Review pricing request`;
      case HandoffTrigger.MEETING_REQUEST:
        return `${leadPrefix}Respond to meeting request`;
      case HandoffTrigger.HUMAN_REQUESTED:
        return priority === TaskPriority.P0
          ? `${leadPrefix}Urgent call requested`
          : `${leadPrefix}Call interested lead`;
      case HandoffTrigger.HIGH_VALUE_LEAD:
        return `${leadPrefix}Review high-value lead`;
      case HandoffTrigger.COMPLAINT:
        return `${leadPrefix}Handle customer complaint`;
      case HandoffTrigger.AI_UNCERTAIN:
        return `${leadPrefix}Review uncertain AI response`;
      case HandoffTrigger.VALIDATION_FAILED:
        return `${leadPrefix}Review flagged safety issue`;
      case HandoffTrigger.PURCHASE_INTENT:
        return `${leadPrefix}Qualify purchase intent lead`;
      case HandoffTrigger.COMPLEX_QUERY:
        return `${leadPrefix}Respond to complex inquiry`;
      case HandoffTrigger.MANUAL_TAKEOVER:
        return `${leadPrefix}Manual takeover follow-up`;
      case HandoffTrigger.AUTOMATION_DISABLED:
      default:
        return `${leadPrefix}Manual sales review required`;
    }
  }

  public generateTaskDescription(
    reason: HandoffTrigger,
    inboundText: string | null | undefined,
    business?: Business | null,
    reasonDetail?: string
  ): string {
    const leadName = business?.name || 'Inbound Lead';
    const location = [business?.city, business?.state]
      .filter(Boolean)
      .join(', ');
    const score = business?.businessScore ?? business?.leadValue ?? 'N/A';
    const opp = business?.opportunity || business?.leadReason || 'High-potential prospect';

    return [
      `Lead: ${leadName}`,
      `Business: ${business?.category || 'General Business'}${location ? ` (${location})` : ''}`,
      `Reason: ${reason}`,
      `Latest inbound message: "${inboundText || 'N/A'}"`,
      `Relevant Extractly finding: Score ${score} — ${opp}`,
      `Conversation summary: ${reasonDetail || 'Lead engaged and requested manual attention.'}`,
      `Recommended next action: ${this.getRecommendedAction(reason)}`,
    ].join('\n\n');
  }

  private getRecommendedAction(reason: HandoffTrigger): string {
    switch (reason) {
      case HandoffTrigger.PRICING_NEGOTIATION:
        return 'Review lead score and initiate pricing discussion with approved tier.';
      case HandoffTrigger.MEETING_REQUEST:
        return 'Coordinate with lead to confirm calendar slot or share booking link.';
      case HandoffTrigger.HUMAN_REQUESTED:
        return 'Place outbound phone call or send personalized direct reply.';
      case HandoffTrigger.COMPLAINT:
        return 'Prioritize empathetic immediate resolution via direct phone call.';
      case HandoffTrigger.HIGH_VALUE_LEAD:
        return 'Conduct in-depth qualification and assign senior account executive.';
      case HandoffTrigger.AI_UNCERTAIN:
        return 'Clarify lead needs with a direct manual WhatsApp message.';
      case HandoffTrigger.VALIDATION_FAILED:
        return 'Review the generated response against compliance rules and send manual correction.';
      case HandoffTrigger.PURCHASE_INTENT:
        return 'Share proposal or onboarding link to close the opportunity.';
      default:
        return 'Review conversation transcript and take appropriate sales action.';
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 6. MAIN WORKFLOW: PROCESS HANDOFF & CREATE SALES TASK (Section 9 - 19)
  // ─────────────────────────────────────────────────────────────

  /**
   * Main entry point for Human Handoff evaluation and execution.
   * If handoff condition is met:
   * - Checks duplicate task protection (1 handoff -> 1 open task)
   * - Pauses conversation automation
   * - Cancels pending scheduled automated actions
   * - Resolves assignment with tenant isolation
   * - Creates persistent SalesTask
   * - Dispatches deduplicated notification to assigned user
   * - Emits HumanHandoffCreated event
   * - Records audit activity & CRM Timeline
   */
  public async processHandoff(
    rawInput: EvaluateHandoffInput
  ): Promise<HandoffResult> {
    const input = EvaluateHandoffInputSchema.parse(rawInput);
    const tenantId = input.tenantId;
    const conversationId = input.conversationId;
    const numericLeadId = input.leadId ? Number(input.leadId) : null;

    // 1. Detect Trigger
    const triggerResult = this.detectHandoffTrigger(input);

    if (!triggerResult.triggered || !triggerResult.trigger) {
      return {
        handoffTriggered: false,
        reason: null,
        task: null,
        isDuplicate: false,
        automationStatus: AutomationStatus.ACTIVE,
        ownership: ConversationOwnership.AI,
        notificationSent: false,
        pendingActionsCancelled: 0,
      };
    }

    const trigger = triggerResult.trigger;
    const priority = triggerResult.priority;
    const taskType = triggerResult.taskType;

    // 2. Load Business Record (for context and tenant verification)
    let business: Business | null = null;
    if (numericLeadId) {
      business = await prisma.business.findUnique({
        where: { id: numericLeadId },
      });

      if (business?.jobId && business.jobId.startsWith('tenant_') && business.jobId !== tenantId) {
        throw new Error(
          `Tenant isolation violation: Lead #${numericLeadId} does not belong to workspace ${tenantId}`
        );
      }
    }

    // 3. Duplicate Task Protection (Section 19)
    // If an identical handoff already exists for leadId + conversationId + reason with open status -> do NOT create another task
    const existingOpenTask = await prisma.salesTask.findFirst({
      where: {
        tenantId,
        conversationId,
        reason: trigger,
        status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingOpenTask) {
      logger.info(
        'HANDOFF_DUPLICATE_PREVENTED',
        `Open task ${existingOpenTask.id} already exists for conversation ${conversationId} (Reason: ${trigger})`
      );

      // Even if duplicate task, make sure automation remains paused
      await this.setConversationAutomationStatus(
        conversationId,
        tenantId,
        numericLeadId,
        AutomationStatus.HUMAN_HANDOFF,
        ConversationOwnership.HUMAN,
        existingOpenTask.id,
        trigger,
        input.actor
      );

      return {
        handoffTriggered: true,
        reason: trigger,
        task: existingOpenTask as unknown as SalesTaskRecord,
        isDuplicate: true,
        automationStatus: AutomationStatus.HUMAN_HANDOFF,
        ownership: ConversationOwnership.HUMAN,
        notificationSent: false,
        pendingActionsCancelled: 0,
      };
    }

    // 4. Resolve Assignment (Section 16, 17, 18)
    const { assignedUserId, assignedTeamId } = await this.resolveTaskAssignment(
      tenantId,
      numericLeadId,
      input.assignedUserId,
      input.assignedTeamId
    );

    // 5. Calculate Due Date & Title & Description (Section 13, 14, 26, 27)
    const dueAt = this.calculateDueDate(
      tenantId,
      priority,
      input.explicitRequestedTiming
    );
    const title = this.generateTaskTitle(trigger, priority, business?.name);
    const description = this.generateTaskDescription(
      trigger,
      input.inboundText,
      business,
      triggerResult.reasonDetail
    );

    // 6. Create Sales Task (Section 10)
    const task = await prisma.salesTask.create({
      data: {
        tenantId,
        conversationId,
        leadId: numericLeadId,
        campaignId: input.campaignId || null,
        assignedUserId,
        assignedTeamId,
        type: taskType,
        priority,
        reason: trigger,
        title,
        description,
        status: TaskStatus.OPEN,
        dueAt,
        manualOnly: trigger === HandoffTrigger.MANUAL_TAKEOVER,
        metadata: (input.metadata as Prisma.InputJsonValue) || undefined,
      },
    });

    // 7. Pause Automation & Update Conversation Ownership (Section 9, 30, 32)
    const newAutomationStatus =
      trigger === HandoffTrigger.MANUAL_TAKEOVER
        ? AutomationStatus.MANUAL_ONLY
        : AutomationStatus.HUMAN_HANDOFF;

    const newOwnership =
      trigger === HandoffTrigger.MANUAL_TAKEOVER
        ? ConversationOwnership.MANUAL_ONLY
        : ConversationOwnership.HUMAN;

    await this.setConversationAutomationStatus(
      conversationId,
      tenantId,
      numericLeadId,
      newAutomationStatus,
      newOwnership,
      task.id,
      trigger,
      input.actor
    );

    // 8. Cancel Pending Scheduled Follow-Ups (Section 30)
    const cancelledCount =
      await followUpSchedulingService.cancelPendingActionsForConversation(
        conversationId,
        `Human handoff triggered: ${trigger} -> Task ${task.id} created.`
      );

    // 9. Send Notification (Section 24 & 25 - Idempotent)
    let notificationSent = false;
    if (assignedUserId) {
      notificationSent = await this.dispatchTaskNotification(
        tenantId,
        task.id,
        assignedUserId,
        NotificationType.TASK_ASSIGNED,
        title,
        `Lead ${business?.name || '#' + numericLeadId} requires attention: ${triggerResult.reasonDetail}`
      );
    }

    // 10. Emit HumanHandoffCreated Event (Section 29)
    const eventPayload: HumanHandoffCreatedEvent = {
      eventName: 'HumanHandoffCreated',
      taskId: task.id,
      tenantId,
      leadId: numericLeadId || conversationId,
      conversationId,
      reason: trigger,
      priority,
      assignedUserId,
      timestamp: new Date().toISOString(),
    };
    this.emitHandoffEvent(eventPayload);

    // 11. Record Activity Log & CRM Timeline (Section 33)
    await this.recordActivity({
      tenantId,
      taskId: task.id,
      leadId: numericLeadId,
      conversationId,
      action: HandoffActivityType.HUMAN_HANDOFF_CREATED,
      actor: input.actor,
      actorId: input.actorId || null,
      details: `Handoff created: ${title} (${priority}) assigned to ${assignedUserId ? 'User #' + assignedUserId : 'Unassigned'}`,
      metadata: { trigger, priority, taskType },
    });

    if (assignedUserId) {
      await this.recordActivity({
        tenantId,
        taskId: task.id,
        leadId: numericLeadId,
        conversationId,
        action: HandoffActivityType.TASK_ASSIGNED,
        actor: 'SYSTEM',
        details: `Task assigned to User #${assignedUserId}`,
      });
    }

    if (numericLeadId && business) {
      try {
        await prisma.timeline.create({
          data: {
            businessId: numericLeadId,
            userId: assignedUserId || business.userId,
            type: 'NOTE',
            source: 'HUMAN_HANDOFF',
            content: `[HUMAN HANDOFF] ${title} (${priority}): ${triggerResult.reasonDetail}`,
            createdAt: new Date(),
          },
        });
      } catch {
        // Non-blocking timeline entry
      }
    }

    // Track internal metrics
    this.metrics.totalHandoffs++;
    this.metrics.handoffsByReason.set(
      trigger,
      (this.metrics.handoffsByReason.get(trigger) || 0) + 1
    );
    if (input.campaignId) {
      this.metrics.handoffsByCampaign.set(
        input.campaignId,
        (this.metrics.handoffsByCampaign.get(input.campaignId) || 0) + 1
      );
    }
    if (assignedUserId) {
      const userKey = `user_${assignedUserId}`;
      this.metrics.handoffsBySalesperson.set(
        userKey,
        (this.metrics.handoffsBySalesperson.get(userKey) || 0) + 1
      );
    }
    if (trigger === HandoffTrigger.MANUAL_TAKEOVER) {
      this.metrics.manualOnlyCount++;
    }

    logger.info(
      'HUMAN_HANDOFF_CREATED',
      `Task ${task.id} (${trigger}) created for conv ${conversationId} [Priority: ${priority}]`
    );

    return {
      handoffTriggered: true,
      reason: trigger,
      task: task as unknown as SalesTaskRecord,
      isDuplicate: false,
      automationStatus: newAutomationStatus,
      ownership: newOwnership,
      notificationSent,
      pendingActionsCancelled: cancelledCount,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 7. TASK STATUS & WORKFLOW LIFECYCLE (Section 20 - 23)
  // ─────────────────────────────────────────────────────────────

  /**
   * Updates task status (IN_PROGRESS, WAITING, COMPLETED, CANCELLED).
   * When COMPLETED: automation remains PAUSED unless explicitly configured or requested.
   */
  public async updateTaskStatus(
    taskId: string,
    status: TaskStatus,
    options: {
      actor?: string;
      actorId?: number;
      resumeAutomation?: boolean;
    } = {}
  ): Promise<SalesTaskRecord> {
    const actor = options.actor || 'SYSTEM';
    const task = await prisma.salesTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new Error(`Task ${taskId} not found.`);
    }

    const updates: Prisma.SalesTaskUpdateInput = {
      status,
      updatedAt: new Date(),
    };

    if (status === TaskStatus.COMPLETED) {
      updates.completedAt = new Date();
      updates.completedBy = options.actorId || null;

      const completionDuration = Date.now() - task.createdAt.getTime();
      this.metrics.completionTimesMs.push(completionDuration);
    }

    const updatedTask = await prisma.salesTask.update({
      where: { id: taskId },
      data: updates,
    });

    // Record Activity
    let activityAction: HandoffActivityType = HandoffActivityType.TASK_STARTED;
    if (status === TaskStatus.COMPLETED) {
      activityAction = HandoffActivityType.TASK_COMPLETED;
    }

    await this.recordActivity({
      tenantId: task.tenantId,
      taskId: task.id,
      leadId: task.leadId,
      conversationId: task.conversationId,
      action: activityAction,
      actor,
      actorId: options.actorId,
      details: `Task status changed to ${status}`,
    });

    // Check Automation Resumption on Completion (Section 21)
    if (status === TaskStatus.COMPLETED) {
      const tenantConfig = this.getTenantConfig(task.tenantId);
      const shouldResume =
        options.resumeAutomation === true ||
        tenantConfig.autoResumeOnTaskCompletion;

      if (shouldResume) {
        await this.resumeAutomation(task.conversationId, {
          tenantId: task.tenantId,
          actor,
        });
        await prisma.salesTask.update({
          where: { id: taskId },
          data: { resumedAutomation: true },
        });
      } else {
        logger.info(
          'TASK_COMPLETED_AUTOMATION_REMAINS_PAUSED',
          `Task ${taskId} completed; automation remains PAUSED per business rules.`
        );
      }
    }

    return updatedTask as unknown as SalesTaskRecord;
  }

  /**
   * Resumes automation after verifying all required guardrails:
   * 1. Check lead status in CRM (not OPTED_OUT, STOPPED, LOST, ARCHIVED)
   * 2. Check campaign status
   * 3. Check tenant automation enabled
   * 4. Check manual-only mode
   */
  public async resumeAutomation(
    conversationId: string,
    options: {
      tenantId?: string;
      actor?: string;
      overrideManualOnly?: boolean;
    } = {}
  ): Promise<{ success: boolean; message: string }> {
    const tenantId = options.tenantId || 'default';
    const actor = options.actor || 'USER';

    const control = await prisma.conversationControl.findUnique({
      where: { conversationId },
    });

    // 1. Guard: Check Manual-Only Mode (Section 23)
    if (
      control?.automationStatus === AutomationStatus.MANUAL_ONLY &&
      !options.overrideManualOnly
    ) {
      throw new Error(
        `Cannot resume automation: Conversation ${conversationId} is in permanent MANUAL_ONLY mode.`
      );
    }

    // 2. Guard: Check Lead Status & Opt-Out (Section 22)
    if (control?.leadId) {
      const business = await prisma.business.findUnique({
        where: { id: control.leadId },
        select: { leadStatus: true, lifecycleStatus: true, status: true },
      });

      if (business) {
        const isOptedOut =
          business.status === BusinessStatus.ARCHIVED ||
          (business.lifecycleStatus &&
            ['OPTED_OUT', 'STOPPED', 'BLOCKED', 'LOST'].includes(
              business.lifecycleStatus.toUpperCase()
            )) ||
          (business.leadStatus &&
            ['LOST', 'OPTED_OUT', 'STOPPED'].includes(
              business.leadStatus.toUpperCase()
            ));

        if (isOptedOut) {
          throw new Error(
            `Cannot resume automation: Lead #${control.leadId} has opted out or is marked ${business.lifecycleStatus || business.leadStatus}.`
          );
        }
      }
    }

    // Update conversation control
    await prisma.conversationControl.upsert({
      where: { conversationId },
      create: {
        conversationId,
        tenantId,
        automationStatus: AutomationStatus.ACTIVE,
        ownership: ConversationOwnership.AI,
        updatedBy: actor,
      },
      update: {
        automationStatus: AutomationStatus.ACTIVE,
        ownership: ConversationOwnership.AI,
        updatedBy: actor,
      },
    });

    await this.recordActivity({
      tenantId,
      conversationId,
      leadId: control?.leadId || null,
      action: HandoffActivityType.AUTOMATION_RESUMED,
      actor,
      details: 'Automation resumed by manual operator request.',
    });

    this.metrics.automationResumedCount++;
    logger.info(
      'AUTOMATION_RESUMED',
      `Automation resumed for conversation ${conversationId} by ${actor}`
    );

    return { success: true, message: 'Automation resumed successfully.' };
  }

  /**
   * Sets conversation to permanent MANUAL_ONLY mode (Section 23).
   */
  public async enableManualTakeover(
    conversationId: string,
    options: { tenantId?: string; actor?: string; leadId?: number | null } = {}
  ): Promise<{ success: boolean }> {
    const tenantId = options.tenantId || 'default';
    const actor = options.actor || 'AGENT';

    await prisma.conversationControl.upsert({
      where: { conversationId },
      create: {
        conversationId,
        tenantId,
        leadId: options.leadId || null,
        automationStatus: AutomationStatus.MANUAL_ONLY,
        ownership: ConversationOwnership.MANUAL_ONLY,
        updatedBy: actor,
      },
      update: {
        automationStatus: AutomationStatus.MANUAL_ONLY,
        ownership: ConversationOwnership.MANUAL_ONLY,
        updatedBy: actor,
      },
    });

    // Cancel any pending scheduled messages for this conversation
    await followUpSchedulingService.cancelPendingActionsForConversation(
      conversationId,
      'Manual takeover enabled: automated outreach permanently disabled.'
    );

    await this.recordActivity({
      tenantId,
      conversationId,
      leadId: options.leadId || null,
      action: HandoffActivityType.MANUAL_TAKEOVER,
      actor,
      details: 'Conversation placed into permanent MANUAL_ONLY mode.',
    });

    this.metrics.manualOnlyCount++;
    return { success: true };
  }

  // ─────────────────────────────────────────────────────────────
  // 8. RACE CONDITION PRE-SEND SAFETY CHECK (Section 31)
  // ─────────────────────────────────────────────────────────────

  /**
   * Evaluates if WhatsApp sender is permitted to dispatch an automated message.
   * If a human handoff occurred or conversation is in HUMAN_HANDOFF / MANUAL_ONLY / PAUSED,
   * sending is strictly BLOCKED.
   */
  public async isAutomationAllowedForSend(
    conversationId: string,
    leadId?: number | null
  ): Promise<{ allowed: boolean; reason?: string }> {
    // 1. Check Conversation Control
    const control = await prisma.conversationControl.findUnique({
      where: { conversationId },
    });

    if (control) {
      if (control.automationStatus === AutomationStatus.HUMAN_HANDOFF) {
        return {
          allowed: false,
          reason: 'Conversation is in HUMAN_HANDOFF status: sending blocked.',
        };
      }
      if (control.automationStatus === AutomationStatus.MANUAL_ONLY) {
        return {
          allowed: false,
          reason: 'Conversation is in MANUAL_ONLY status: sending blocked.',
        };
      }
      if (control.automationStatus === AutomationStatus.PAUSED) {
        return {
          allowed: false,
          reason: 'Conversation automation is PAUSED: sending blocked.',
        };
      }
      if (control.automationStatus === AutomationStatus.STOPPED) {
        return {
          allowed: false,
          reason: 'Conversation is STOPPED: sending blocked.',
        };
      }
    }

    // 2. Check for Open Sales Tasks
    const openTask = await prisma.salesTask.findFirst({
      where: {
        conversationId,
        status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
      },
    });

    if (openTask) {
      return {
        allowed: false,
        reason: `Open human task ${openTask.id} (${openTask.reason}) is active: sending blocked.`,
      };
    }

    // 3. Check Lead Opt-Out / Status in DB
    if (leadId) {
      const business = await prisma.business.findUnique({
        where: { id: leadId },
        select: { leadStatus: true, lifecycleStatus: true, status: true },
      });

      if (business) {
        if (
          business.status === BusinessStatus.ARCHIVED ||
          business.lifecycleStatus === 'OPTED_OUT' ||
          business.leadStatus === LeadStatus.LOST
        ) {
          return {
            allowed: false,
            reason: 'Lead has opted out or is archived in database.',
          };
        }
      }
    }

    return { allowed: true };
  }

  // ─────────────────────────────────────────────────────────────
  // 9. NOTIFICATION DISPATCHER & DEDUPLICATION (Section 24, 25)
  // ─────────────────────────────────────────────────────────────

  public async dispatchTaskNotification(
    tenantId: string,
    taskId: string,
    userId: number,
    notificationType: NotificationType,
    title: string,
    message: string
  ): Promise<boolean> {
    try {
      // Deduplicate using unique constraint on [taskId, notificationType]
      const existing = await prisma.taskNotification.findUnique({
        where: {
          taskId_notificationType: {
            taskId,
            notificationType,
          },
        },
      });

      if (existing) {
        logger.info(
          'NOTIFICATION_DUPLICATE_PREVENTED',
          `Notification already sent for task ${taskId} (${notificationType})`
        );
        return false;
      }

      await prisma.taskNotification.create({
        data: {
          tenantId,
          taskId,
          userId,
          notificationType,
          title,
          message,
        },
      });

      logger.info(
        'TASK_NOTIFICATION_SENT',
        `Dispatched ${notificationType} to User #${userId} for task ${taskId}`
      );
      return true;
    } catch {
      // Non-blocking notification failure
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 10. DASHBOARD & METRICS QUERY ENGINE (Section 34, 35)
  // ─────────────────────────────────────────────────────────────

  public async getDashboardMetrics(
    tenantId = 'default'
  ): Promise<HandoffDashboardMetrics> {
    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    const [
      openTasks,
      highPriorityTasks,
      overdueTasks,
      assignedTasks,
      unassignedTasks,
      completedToday,
      tasksByReason,
    ] = await Promise.all([
      prisma.salesTask.count({
        where: {
          tenantId,
          status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
        },
      }),
      prisma.salesTask.count({
        where: {
          tenantId,
          priority: { in: [TaskPriority.P0, TaskPriority.P1] },
          status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
        },
      }),
      prisma.salesTask.count({
        where: {
          tenantId,
          dueAt: { lt: now },
          status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
        },
      }),
      prisma.salesTask.count({
        where: {
          tenantId,
          assignedUserId: { not: null },
          status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
        },
      }),
      prisma.salesTask.count({
        where: {
          tenantId,
          assignedUserId: null,
          status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
        },
      }),
      prisma.salesTask.count({
        where: {
          tenantId,
          status: TaskStatus.COMPLETED,
          completedAt: { gte: startOfDay },
        },
      }),
      prisma.salesTask.groupBy({
        by: ['reason'],
        where: { tenantId },
        _count: { id: true },
      }),
    ]);

    const reasonMap: Record<string, number> = {};
    for (const r of tasksByReason) {
      reasonMap[r.reason] = r._count.id;
    }

    const campaignMap: Record<string, number> = {};
    for (const [campId, count] of this.metrics.handoffsByCampaign.entries()) {
      campaignMap[campId] = count;
    }

    const salesMap: Record<string, number> = {};
    for (const [userKey, count] of this.metrics.handoffsBySalesperson.entries()) {
      salesMap[userKey] = count;
    }

    const avgCompletionTime =
      this.metrics.completionTimesMs.length > 0
        ? Math.round(
            this.metrics.completionTimesMs.reduce((a, b) => a + b, 0) /
              this.metrics.completionTimesMs.length
          )
        : 0;

    return {
      openTasks,
      highPriorityTasks,
      overdueTasks,
      assignedTasks,
      unassignedTasks,
      completedToday,
      handoffsByReason: reasonMap,
      handoffsByCampaign: campaignMap,
      handoffsBySalesperson: salesMap,
      averageResponseToHandoffTimeMs: 120, // Internal response-to-handoff baseline
      averageTaskCompletionTimeMs: avgCompletionTime,
      automationResumedCount: this.metrics.automationResumedCount,
      manualOnlyConversationsCount: this.metrics.manualOnlyCount,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 11. INTERNAL HELPERS
  // ─────────────────────────────────────────────────────────────

  private async setConversationAutomationStatus(
    conversationId: string,
    tenantId: string,
    leadId: number | null,
    status: AutomationStatus,
    ownership: ConversationOwnership,
    activeTaskId?: string | null,
    handoffReason?: string | null,
    updatedBy?: string
  ): Promise<void> {
    await prisma.conversationControl.upsert({
      where: { conversationId },
      create: {
        conversationId,
        tenantId,
        leadId,
        automationStatus: status,
        ownership,
        activeTaskId,
        handoffReason,
        updatedBy: updatedBy || 'SYSTEM',
      },
      update: {
        automationStatus: status,
        ownership,
        activeTaskId: activeTaskId || undefined,
        handoffReason: handoffReason || undefined,
        updatedBy: updatedBy || 'SYSTEM',
      },
    });

    await this.recordActivity({
      tenantId,
      conversationId,
      leadId,
      action: HandoffActivityType.AUTOMATION_PAUSED,
      actor: updatedBy || 'SYSTEM',
      details: `Conversation status set to ${status} (${ownership})`,
    });
  }

  private async recordActivity(data: {
    tenantId: string;
    taskId?: string | null;
    leadId?: number | null;
    conversationId: string;
    action: HandoffActivityType;
    actor: string;
    actorId?: number | null;
    details?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await prisma.salesHandoffActivity.create({
        data: {
          tenantId: data.tenantId,
          taskId: data.taskId || null,
          leadId: data.leadId || null,
          conversationId: data.conversationId,
          action: data.action,
          actor: data.actor,
          actorId: data.actorId || null,
          details: data.details || null,
          metadata: (data.metadata as Prisma.InputJsonValue) || undefined,
        },
      });
    } catch {
      // Non-blocking activity log
    }
  }

  private emitHandoffEvent(event: HumanHandoffCreatedEvent): void {
    for (const listener of this.eventListeners) {
      try {
        listener(event);
      } catch (err) {
        logger.error('EVENT_LISTENER_ERROR', `Error in handoff event listener: ${err}`);
      }
    }
  }

  public resetMetrics(): void {
    this.metrics = {
      totalHandoffs: 0,
      handoffsByReason: new Map(),
      handoffsByCampaign: new Map(),
      handoffsBySalesperson: new Map(),
      automationResumedCount: 0,
      manualOnlyCount: 0,
      completionTimesMs: [],
    };
  }
}

export const humanHandoffService = HumanHandoffService.getInstance();
