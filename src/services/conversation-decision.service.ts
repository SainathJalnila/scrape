/**
 * P5.10.1 — Conversation State & Decision Rules Service
 *
 * Deterministic decision engine that receives P5.9 reply classifications,
 * resolves conversation states, applies strict rule priorities (P0-P3),
 * determines next sales actions, enforces opt-out/STOP, human takeover,
 * idempotency, conversation locking, tenant isolation, and metrics tracking.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';
import { BusinessStatus, LeadStatus } from '@/generated/client';
import {
  ReplyCategory,
  ProcessedReplyRecord,
  P510ConversationHandoffPayload,
} from '@/contracts/reply-processing-contract';
import {
  ALLOWED_CONVERSATION_TRANSITIONS,
  ConversationDecision,
  ConversationDecisionAuditLog,
  ConversationDecisionInput,
  ConversationState,
  DecisionEngineMetrics,
  DecisionRulePriority,
  NextAction,
} from '@/contracts/conversation-decision-contract';

export class ConversationDecisionService {
  private static instance: ConversationDecisionService;
  private activeLocks = new Set<string>();
  private decisionCache = new Map<string, ConversationDecision>();
  private metrics: DecisionEngineMetrics = {
    totalDecisions: 0,
    interested: 0,
    questions: 0,
    detailsRequests: 0,
    meetingRequests: 0,
    followUpRequests: 0,
    notInterested: 0,
    optOuts: 0,
    unclear: 0,
    humanReviews: 0,
  };

  public static getInstance(): ConversationDecisionService {
    if (!ConversationDecisionService.instance) {
      ConversationDecisionService.instance = new ConversationDecisionService();
    }
    return ConversationDecisionService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONCURRENCY CONTROL / CONVERSATION LOCK (Section 15)
  // ─────────────────────────────────────────────────────────────

  private async acquireLock(lockKey: string, maxWaitMs = 3000): Promise<() => void> {
    const startTime = Date.now();
    while (this.activeLocks.has(lockKey)) {
      if (Date.now() - startTime > maxWaitMs) {
        logger.warn('CONVERSATION_LOCK_TIMEOUT', `Timeout waiting for lock: ${lockKey}`);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    this.activeLocks.add(lockKey);
    return () => {
      this.activeLocks.delete(lockKey);
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 2. BUSINESS HOURS CHECK (Section 19)
  // ─────────────────────────────────────────────────────────────

  public isWithinBusinessHours(startHour = 9, endHour = 21): boolean {
    const currentHour = new Date().getHours();
    return currentHour >= startHour && currentHour < endHour;
  }

  // ─────────────────────────────────────────────────────────────
  // 3. DETERMINISTIC DECISION ENGINE (Section 5, 6, 23, 24)
  // ─────────────────────────────────────────────────────────────

  /**
   * Evaluates deterministic decision rules based on priority:
   * P0: STOP / Opt-Out, Human Takeover, Blocked Lead
   * P1: Meeting Request, Not Interested, Follow-up Request
   * P2: Question, Request Details, Interested
   * P3: Unclear / Fallback
   */
  public evaluateRules(input: {
    classification: string;
    currentState?: ConversationState | null;
    automationEnabled: boolean;
    humanTakeover: boolean;
    extractedTiming?: string | null;
    suggestedFollowUpDate?: string | null;
    isOptedOutLead?: boolean;
    isHumanReplied?: boolean;
  }): {
    state: ConversationState;
    nextAction: NextAction;
    automationAllowed: boolean;
    requiresHuman: boolean;
    reason: string;
    priority: number;
    suggestedFollowUpDate?: string | null;
  } {
    const classification = (input.classification || '').toUpperCase();

    // ── P0: STOP / OPT-OUT (Highest priority, deterministic) ──
    if (classification === ReplyCategory.STOP || input.isOptedOutLead) {
      return {
        state: ConversationState.OPTED_OUT,
        nextAction: NextAction.STOP,
        automationAllowed: false,
        requiresHuman: false,
        reason: 'Lead explicitly opted out or requested stop; outreach blocked immediately.',
        priority: DecisionRulePriority.P0_STOP_OPT_OUT,
      };
    }

    // ── P0: HUMAN TAKEOVER / AUTOMATION PAUSED ──
    if (input.humanTakeover || input.isHumanReplied || !input.automationEnabled) {
      return {
        state: ConversationState.HUMAN_REVIEW,
        nextAction: NextAction.REQUEST_HUMAN,
        automationAllowed: false,
        requiresHuman: true,
        reason: input.humanTakeover || input.isHumanReplied
          ? 'Human agent has taken over the conversation; automated replies paused.'
          : 'Conversation automation is disabled by configuration; manual review required.',
        priority: DecisionRulePriority.P0_HUMAN_TAKEOVER,
      };
    }

    // ── P1: MEETING / CALL REQUEST ──
    if (
      classification === ReplyCategory.MEETING_REQUEST ||
      classification === ReplyCategory.CALL_REQUEST ||
      classification === 'MEETING' ||
      classification === 'CALL'
    ) {
      return {
        state: ConversationState.MEETING_REQUESTED,
        nextAction: NextAction.REQUEST_HUMAN,
        automationAllowed: false,
        requiresHuman: true,
        reason: 'Lead requested a meeting or direct phone call; human scheduling required.',
        priority: DecisionRulePriority.P1_MEETING_REQUEST,
      };
    }

    // ── P1: NOT INTERESTED ──
    if (
      classification === ReplyCategory.NOT_INTERESTED ||
      classification === 'NOT_INTERESTED'
    ) {
      return {
        state: ConversationState.NOT_INTERESTED,
        nextAction: NextAction.NO_ACTION,
        automationAllowed: false,
        requiresHuman: false,
        reason: 'Lead declined offer or expressed disinterest; no automated action scheduled.',
        priority: DecisionRulePriority.P1_NOT_INTERESTED,
      };
    }

    // ── P1: FOLLOW UP LATER (LATER) ──
    if (
      classification === ReplyCategory.LATER ||
      classification === 'FOLLOW_UP_LATER' ||
      classification === 'LATER'
    ) {
      return {
        state: ConversationState.FOLLOW_UP_REQUIRED,
        nextAction: NextAction.FOLLOW_UP_LATER,
        automationAllowed: true,
        requiresHuman: false,
        reason: 'Lead requested follow-up at a later date; scheduled for later contact.',
        priority: DecisionRulePriority.P1_FOLLOW_UP_LATER,
        suggestedFollowUpDate: input.suggestedFollowUpDate || input.extractedTiming || null,
      };
    }

    // ── P2: REQUEST DETAILS ──
    if (
      classification === ReplyCategory.REQUEST_DETAILS ||
      classification === 'REQUEST_DETAILS' ||
      classification === 'SEND_DETAILS'
    ) {
      return {
        state: ConversationState.ENGAGED,
        nextAction: NextAction.SEND_DETAILS,
        automationAllowed: true,
        requiresHuman: false,
        reason: 'Lead requested brochure, presentation, pricing, or product details.',
        priority: DecisionRulePriority.P2_REQUEST_DETAILS,
      };
    }

    // ── P2: QUESTION ──
    if (
      classification === ReplyCategory.QUESTION ||
      classification === 'QUESTION'
    ) {
      return {
        state: ConversationState.QUESTION,
        nextAction: NextAction.RESPOND,
        automationAllowed: true,
        requiresHuman: false,
        reason: 'Lead asked a question requiring informational response.',
        priority: DecisionRulePriority.P2_QUESTION,
      };
    }

    // ── P2: INTERESTED ──
    if (
      classification === ReplyCategory.INTERESTED ||
      classification === 'INTERESTED'
    ) {
      return {
        state: ConversationState.INTERESTED,
        nextAction: NextAction.RESPOND,
        automationAllowed: true,
        requiresHuman: false,
        reason: 'Lead expressed positive interest; automated sales response required.',
        priority: DecisionRulePriority.P2_INTERESTED,
      };
    }

    // ── P3: UNCLEAR / AMBIGUOUS / FALLBACK ──
    return {
      state: ConversationState.HUMAN_REVIEW,
      nextAction: NextAction.REQUEST_HUMAN,
      automationAllowed: false,
      requiresHuman: true,
      reason: 'Message intent is ambiguous or unrecognized; routed to human review.',
      priority: DecisionRulePriority.P3_UNCLEAR,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 4. MAIN DECISION EVALUATION PIPELINE
  // ─────────────────────────────────────────────────────────────

  public async evaluateDecision(
    input: ConversationDecisionInput
  ): Promise<ConversationDecision> {
    const tenantId = input.tenantId;
    const conversationId = input.conversationId || `conv_${input.leadId}`;
    const leadId = input.leadId;
    const inboundMessageId = input.inboundMessageId || null;
    const idempotencyKey = `${tenantId}:${conversationId}:${inboundMessageId || 'default'}`;

    // 4A: Check In-Memory Idempotency (Section 25)
    if (inboundMessageId && this.decisionCache.has(idempotencyKey)) {
      logger.info('DECISION_IDEMPOTENCY_HIT', `Returning existing decision for ${idempotencyKey}`);
      return this.decisionCache.get(idempotencyKey)!;
    }

    // 4B: Acquire Conversation Lock (Section 15)
    const lockKey = `${tenantId}:${conversationId}`;
    const releaseLock = await this.acquireLock(lockKey);

    try {
      // 4C: Check DB Idempotency (Section 25)
      if (inboundMessageId) {
        try {
          const existingDbDecision = await prisma.conversationDecision.findFirst({
            where: {
              tenantId,
              conversationId,
              inboundMessageId,
            },
          });

          if (existingDbDecision) {
            const decision: ConversationDecision = {
              decisionId: existingDbDecision.id,
              conversationId: existingDbDecision.conversationId,
              leadId: existingDbDecision.leadId || leadId,
              tenantId: existingDbDecision.tenantId,
              inboundMessageId: existingDbDecision.inboundMessageId,
              state: existingDbDecision.state as ConversationState,
              previousState: (existingDbDecision.previousState as ConversationState) || null,
              nextAction: existingDbDecision.nextAction as NextAction,
              automationAllowed: existingDbDecision.automationAllowed,
              requiresHuman: existingDbDecision.requiresHuman,
              reason: existingDbDecision.reason || '',
              priority: existingDbDecision.priority,
              suggestedFollowUpDate: existingDbDecision.suggestedFollowUpDate
                ? existingDbDecision.suggestedFollowUpDate.toISOString().split('T')[0]
                : null,
              isWithinBusinessHours: this.isWithinBusinessHours(),
              metadata: (existingDbDecision.metadata as Record<string, unknown>) || undefined,
              createdAt: existingDbDecision.createdAt.toISOString(),
            };

            this.decisionCache.set(idempotencyKey, decision);
            return decision;
          }
        } catch {
          // If table not yet accessible, proceed
        }
      }

      // 4D: Resolve Lead & Tenant Isolation (Section 30 Test 10/11)
      let isOptedOutLead = false;
      let isHumanReplied = false;
      let previousState: ConversationState = input.previousState || input.currentState || ConversationState.ENGAGED;
      const numLeadId = Number(leadId);

      if (!isNaN(numLeadId) && numLeadId > 0) {
        const business = await prisma.business.findUnique({
          where: { id: numLeadId },
          include: {
            timelines: {
              where: { type: 'WHATSAPP' },
              orderBy: { createdAt: 'desc' },
              take: 3,
            },
          },
        });

        if (business) {
          // Strict Tenant Isolation Check
          if (business.jobId && business.jobId.startsWith('tenant_') && business.jobId !== tenantId) {
            logger.error(
              'TENANT_ISOLATION_VIOLATION',
              `Tenant ${tenantId} cannot evaluate conversation for lead #${numLeadId} owned by ${business.jobId}`
            );
            throw new Error(`Tenant isolation violation: Lead #${numLeadId} does not belong to workspace ${tenantId}`);
          }

          // Check if already opted out
          if (
            business.lifecycleStatus === 'OPTED_OUT' ||
            business.status === BusinessStatus.ARCHIVED
          ) {
            isOptedOutLead = true;
          }

          // Check if recent message was human agent manual message (Section 17)
          const latestTimeline = business.timelines?.[0];
          if (latestTimeline && latestTimeline.source === 'MANUAL_HUMAN') {
            isHumanReplied = true;
          }

          // Map existing business lifecycle status to conversation state if not provided
          if (!input.currentState && business.lifecycleStatus) {
            previousState = this.mapLifecycleToConversationState(business.lifecycleStatus);
          }
        }
      }

      // 4E: Evaluate Deterministic Rules
      const ruleResult = this.evaluateRules({
        classification: String(input.classification),
        currentState: previousState,
        automationEnabled: input.automationEnabled ?? true,
        humanTakeover: input.humanTakeover ?? false,
        extractedTiming: input.extractedTiming || null,
        suggestedFollowUpDate: input.suggestedFollowUpDate || null,
        isOptedOutLead,
        isHumanReplied,
      });

      // 4F: Validate State Transition (Section 4)
      const allowedTransitions = ALLOWED_CONVERSATION_TRANSITIONS[previousState] || [];
      const isValidTransition =
        previousState === ruleResult.state ||
        allowedTransitions.includes(ruleResult.state) ||
        ruleResult.state === ConversationState.OPTED_OUT; // Opt-out is always allowed from any state

      const finalState = isValidTransition ? ruleResult.state : previousState;

      // 4G: Database Persistence (Section 27)
      const decisionId = `dec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const now = new Date();
      const followUpDateObj = ruleResult.suggestedFollowUpDate
        ? new Date(ruleResult.suggestedFollowUpDate)
        : null;

      let persistedDbRecord = null;
      try {
        persistedDbRecord = await prisma.conversationDecision.create({
          data: {
            id: decisionId,
            tenantId,
            conversationId,
            leadId: !isNaN(numLeadId) && numLeadId > 0 ? numLeadId : null,
            inboundMessageId,
            state: finalState,
            previousState,
            nextAction: ruleResult.nextAction,
            automationAllowed: ruleResult.automationAllowed,
            requiresHuman: ruleResult.requiresHuman,
            reason: ruleResult.reason,
            priority: ruleResult.priority,
            suggestedFollowUpDate: followUpDateObj,
            metadata: input.metadata ? (input.metadata as object) : undefined,
            createdAt: now,
          },
        });
      } catch (err: unknown) {
        logger.warn('CONVERSATION_DECISION_DB_WRITE_WARN', `Could not persist ConversationDecision to database: ${err}`);
      }

      // 4H: Lead Lifecycle & Status Updates
      if (!isNaN(numLeadId) && numLeadId > 0) {
        // If Opted Out, enforce strict archiving and opt-out status (Section 13)
        if (finalState === ConversationState.OPTED_OUT) {
          await prisma.business.update({
            where: { id: numLeadId },
            data: {
              leadStatus: LeadStatus.LOST,
              lifecycleStatus: 'OPTED_OUT',
              status: BusinessStatus.ARCHIVED,
            },
          }).catch(() => null);
        } else if (finalState === ConversationState.INTERESTED) {
          await prisma.business.update({
            where: { id: numLeadId },
            data: {
              lifecycleStatus: LeadLifecycleStatus.INTERESTED,
            },
          }).catch(() => null);
        } else if (finalState === ConversationState.MEETING_REQUESTED) {
          await prisma.business.update({
            where: { id: numLeadId },
            data: {
              lifecycleStatus: 'MEETING_REQUESTED',
            },
          }).catch(() => null);
        } else if (finalState === ConversationState.FOLLOW_UP_REQUIRED) {
          await prisma.business.update({
            where: { id: numLeadId },
            data: {
              lifecycleStatus: 'FOLLOW_UP_LATER',
            },
          }).catch(() => null);
        }

        // Record LeadLifecycleEvent
        await leadLifecycleService.recordLifecycleTransition({
          leadId: numLeadId,
          tenantId,
          campaignId: input.campaignId || null,
          targetStatus: finalState as unknown as LeadLifecycleStatus,
          eventType: 'STATUS_CHANGED',
          source: 'EXTRACTLY',
          eventId: `evt_dec_${numLeadId}_${inboundMessageId || Date.now()}`,
          messageId: inboundMessageId || null,
          reason: ruleResult.reason,
          timestamp: now,
          metadata: {
            decisionId,
            nextAction: ruleResult.nextAction,
            automationAllowed: ruleResult.automationAllowed,
            requiresHuman: ruleResult.requiresHuman,
            priority: ruleResult.priority,
          },
        }).catch(() => null);
      }

      // 4I: Build Normalized Decision Object
      const decision: ConversationDecision = {
        decisionId: persistedDbRecord?.id || decisionId,
        conversationId,
        leadId,
        tenantId,
        inboundMessageId,
        state: finalState,
        previousState,
        nextAction: ruleResult.nextAction,
        automationAllowed: ruleResult.automationAllowed,
        requiresHuman: ruleResult.requiresHuman,
        reason: ruleResult.reason,
        priority: ruleResult.priority,
        suggestedFollowUpDate: ruleResult.suggestedFollowUpDate || null,
        isWithinBusinessHours: this.isWithinBusinessHours(),
        metadata: input.metadata,
        createdAt: now.toISOString(),
      };

      // 4J: Audit Logging (Section 28)
      const auditLog: ConversationDecisionAuditLog = {
        tenantId,
        conversationId,
        leadId,
        inboundMessageId,
        previousState,
        newState: finalState,
        classification: String(input.classification),
        nextAction: ruleResult.nextAction,
        automationAllowed: ruleResult.automationAllowed,
        requiresHuman: ruleResult.requiresHuman,
        reason: ruleResult.reason,
        timestamp: now.toISOString(),
      };

      logger.info('CONVERSATION_DECISION_GENERATED', `Decision for lead #${leadId}: ${finalState} -> ${ruleResult.nextAction}`, auditLog as unknown as Record<string, unknown>);

      // 4K: Update Metrics (Section 29)
      this.updateMetrics(finalState, ruleResult.nextAction);

      // Cache decision for idempotency
      this.decisionCache.set(idempotencyKey, decision);

      return decision;
    } finally {
      releaseLock();
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 5. P5.9 HANDOFF CONSUMER (Section 2 & 26)
  // ─────────────────────────────────────────────────────────────

  /**
   * Consumes P5.9 ProcessedReplyRecord directly.
   */
  public async evaluateFromP59Record(
    record: ProcessedReplyRecord,
    options: {
      humanTakeover?: boolean;
      automationEnabled?: boolean;
    } = {}
  ): Promise<ConversationDecision> {
    return this.evaluateDecision({
      tenantId: record.tenantId,
      conversationId: `conv_${record.leadId || record.providerMessageId}`,
      leadId: record.leadId || 'unknown',
      classification: record.classification.category,
      inboundMessageId: record.providerMessageId,
      messageText: record.messageText,
      extractedTiming: record.classification.extractedTiming,
      suggestedFollowUpDate: record.salesAction.suggestedFollowUpDate,
      campaignId: record.campaignId,
      pipelineRunId: record.pipelineRunId,
      humanTakeover: options.humanTakeover ?? false,
      automationEnabled: options.automationEnabled ?? true,
      metadata: {
        method: record.classification.method,
        confidence: record.classification.confidence,
        salesActionTitle: record.salesAction.actionTitle,
      },
    });
  }

  /**
   * Consumes P5.9 Handoff Payload directly.
   */
  public async evaluateFromP510Payload(
    payload: P510ConversationHandoffPayload,
    options: {
      humanTakeover?: boolean;
      automationEnabled?: boolean;
    } = {}
  ): Promise<ConversationDecision> {
    return this.evaluateDecision({
      tenantId: payload.tenantId,
      conversationId: `conv_${payload.leadId}`,
      leadId: payload.leadId,
      classification: payload.classification,
      inboundMessageId: payload.lastInboundMessage?.providerMessageId,
      messageText: payload.lastInboundMessage?.text,
      campaignId: payload.campaignId,
      pipelineRunId: payload.pipelineRunId,
      humanTakeover: options.humanTakeover ?? false,
      automationEnabled: options.automationEnabled ?? true,
      suggestedFollowUpDate: payload.actionDetails?.suggestedFollowUpDate,
      metadata: {
        actionTitle: payload.actionDetails?.actionTitle,
      },
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 6. METRICS & MAPPINGS (Section 29)
  // ─────────────────────────────────────────────────────────────

  private updateMetrics(state: ConversationState, nextAction: NextAction): void {
    this.metrics.totalDecisions++;
    if (state === ConversationState.INTERESTED || nextAction === NextAction.RESPOND) {
      this.metrics.interested++;
    }
    if (state === ConversationState.QUESTION) {
      this.metrics.questions++;
    }
    if (nextAction === NextAction.SEND_DETAILS) {
      this.metrics.detailsRequests++;
    }
    if (state === ConversationState.MEETING_REQUESTED) {
      this.metrics.meetingRequests++;
    }
    if (state === ConversationState.FOLLOW_UP_REQUIRED || nextAction === NextAction.FOLLOW_UP_LATER) {
      this.metrics.followUpRequests++;
    }
    if (state === ConversationState.NOT_INTERESTED || nextAction === NextAction.NO_ACTION) {
      this.metrics.notInterested++;
    }
    if (state === ConversationState.OPTED_OUT || nextAction === NextAction.STOP) {
      this.metrics.optOuts++;
    }
    if (state === ConversationState.HUMAN_REVIEW) {
      this.metrics.humanReviews++;
    }
  }

  public getMetrics(): DecisionEngineMetrics {
    return { ...this.metrics };
  }

  public resetMetrics(): void {
    this.metrics = {
      totalDecisions: 0,
      interested: 0,
      questions: 0,
      detailsRequests: 0,
      meetingRequests: 0,
      followUpRequests: 0,
      notInterested: 0,
      optOuts: 0,
      unclear: 0,
      humanReviews: 0,
    };
    this.decisionCache.clear();
  }

  public mapLifecycleToConversationState(lifecycleStatus: string): ConversationState {
    switch (lifecycleStatus.toUpperCase()) {
      case 'OPTED_OUT':
        return ConversationState.OPTED_OUT;
      case 'INTERESTED':
        return ConversationState.INTERESTED;
      case 'MEETING_REQUESTED':
        return ConversationState.MEETING_REQUESTED;
      case 'FOLLOW_UP_LATER':
        return ConversationState.FOLLOW_UP_REQUIRED;
      case 'NOT_INTERESTED':
        return ConversationState.NOT_INTERESTED;
      case 'HUMAN_REVIEW':
        return ConversationState.HUMAN_REVIEW;
      case 'CUSTOMER':
      case 'WON':
        return ConversationState.CONVERTED;
      case 'LOST':
        return ConversationState.CLOSED;
      case 'SENT':
      case 'DELIVERED':
      case 'READ':
        return ConversationState.AWAITING_REPLY;
      case 'REPLIED':
      case 'ENGAGED':
      default:
        return ConversationState.ENGAGED;
    }
  }
}

export const conversationDecisionService = ConversationDecisionService.getInstance();
