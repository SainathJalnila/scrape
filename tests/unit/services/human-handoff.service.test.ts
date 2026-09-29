/**
 * P5.10.5 — Human Handoff & Sales Task Management Unit & Integration Tests
 *
 * Validates all required test cases from specification (Section 36):
 * - Test 1: Meeting request (HUMAN_HANDOFF -> MEETING_REQUEST task)
 * - Test 2: Pricing negotiation (HUMAN_HANDOFF -> PRICING_DISCUSSION task)
 * - Test 3: High-value lead (Task created if threshold/configuration allows)
 * - Test 4: AI uncertainty (HUMAN_REVIEW task created)
 * - Test 5: Duplicate handoff (ONE open task, duplicate protected)
 * - Test 6: Tenant isolation (Cross-tenant assignment blocked)
 * - Test 7: Human takeover (Automation paused, pending follow-ups cancelled)
 * - Test 8: Task completion (COMPLETED -> automation remains paused unless configured)
 * - Test 9: Manual resume (Automation resumes after status checks pass)
 * - Test 10: STOP after handoff (Automation remains disabled for opted out lead)
 * - Test 11: Race condition (Old automated message blocked after human takeover)
 * - Test 12: Notification (One notification for one handoff, idempotent)
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { humanHandoffService } from '../../../src/services/human-handoff.service';
import { followUpSchedulingService } from '../../../src/services/follow-up-scheduling.service';
import {
  AutomationStatus,
  ConversationOwnership,
  HandoffTrigger,
  HumanHandoffCreatedEvent,
  NotificationType,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '../../../src/contracts/human-handoff-contract';
import {
  ScheduledActionStatus,
} from '../../../src/contracts/follow-up-scheduling-contract';
import { BusinessStatus, LeadStatus } from '../../../src/generated/client';

describe('P5.10.5: Human Handoff & Sales Task Management', () => {
  const TENANT_A = 'tenant_p5105_alpha';
  const TENANT_B = 'tenant_p5105_beta';

  let testUserAId = 1;
  let testUserBId = 2;
  const createdBusinessIds: number[] = [];
  const createdTaskIds: string[] = [];
  const createdActionIds: string[] = [];

  before(async () => {
    // Setup test users for Tenant A and Tenant B
    const userA = await prisma.user.create({
      data: {
        email: `test_user_a_${Date.now()}@extractly.ai`,
        password: 'password_a',
      },
    });
    testUserAId = userA.id;

    const userB = await prisma.user.create({
      data: {
        email: `test_user_b_${Date.now()}@extractly.ai`,
        password: 'password_b',
      },
    });
    testUserBId = userB.id;

    // Configure Tenant A
    humanHandoffService.setTenantConfig(TENANT_A, {
      tenantId: TENANT_A,
      enableHighValueHandoff: true,
      highValueThreshold: 80,
      autoResumeOnTaskCompletion: false,
      roundRobinUserIds: [testUserAId],
      slaMinutes: {
        P0: 30,
        P1: 120,
        P2: 240,
        P3: 1440,
      },
    });

    // Configure Tenant B
    humanHandoffService.setTenantConfig(TENANT_B, {
      tenantId: TENANT_B,
      roundRobinUserIds: [testUserBId],
    });
  });

  after(async () => {
    // Cleanup tasks
    if (createdTaskIds.length > 0) {
      await prisma.taskNotification.deleteMany({
        where: { taskId: { in: createdTaskIds } },
      });
      await prisma.salesHandoffActivity.deleteMany({
        where: { taskId: { in: createdTaskIds } },
      });
      await prisma.salesTask.deleteMany({
        where: { id: { in: createdTaskIds } },
      });
    }

    // Cleanup scheduled actions
    if (createdActionIds.length > 0) {
      await prisma.scheduledAction.deleteMany({
        where: { id: { in: createdActionIds } },
      });
    }

    // Cleanup conversation controls
    await prisma.conversationControl.deleteMany({
      where: { tenantId: { in: [TENANT_A, TENANT_B] } },
    });

    // Cleanup businesses
    if (createdBusinessIds.length > 0) {
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      });
    }

    // Cleanup users
    await prisma.user.deleteMany({
      where: { id: { in: [testUserAId, testUserBId] } },
    });
  });

  beforeEach(() => {
    humanHandoffService.clearEventListeners();
  });

  // Helper to create a test business lead
  async function createTestLead(
    tenantId: string,
    overrides: {
      userId?: number;
      businessScore?: number;
      status?: BusinessStatus;
      leadStatus?: LeadStatus;
      lifecycleStatus?: string;
    } = {}
  ) {
    const timestamp = Date.now();
    const b = await prisma.business.create({
      data: {
        userId: overrides.userId || testUserAId,
        name: `Test Lead ${timestamp}`,
        phone: `+9198765${Math.floor(10000 + Math.random() * 90000)}`,
        jobId: tenantId,
        fingerprint: `fp_p5105_${timestamp}_${Math.random()}`,
        businessScore: overrides.businessScore ?? 70,
        status: overrides.status ?? BusinessStatus.LEAD,
        leadStatus: overrides.leadStatus ?? LeadStatus.CONTACTED,
        lifecycleStatus: overrides.lifecycleStatus ?? 'ENGAGED',
        category: 'Dental Clinic',
        city: 'Mumbai',
      },
    });
    createdBusinessIds.push(b.id);
    return b;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1: MEETING REQUEST
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Meeting request: Detects meeting intent and creates MEETING_REQUEST task', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test1_${Date.now()}`;

    let capturedEvent: any = null;
    humanHandoffService.registerEventListener((evt) => {
      capturedEvent = evt;
    });

    const result = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'I want to discuss this with someone. Can we schedule a meeting tomorrow?',
      classification: 'MEETING_REQUEST',
    });

    assert.equal(result.handoffTriggered, true);
    assert.equal(result.reason, HandoffTrigger.MEETING_REQUEST);
    assert.ok(result.task);
    createdTaskIds.push(result.task.id);

    assert.equal(result.task.type, TaskType.MEETING_REQUEST);
    assert.equal(result.task.priority, TaskPriority.P1);
    assert.equal(result.task.status, TaskStatus.OPEN);
    assert.equal(result.automationStatus, AutomationStatus.HUMAN_HANDOFF);
    assert.equal(result.ownership, ConversationOwnership.HUMAN);
    assert.ok(result.task.title.includes('Respond to meeting request'));

    // Verify HumanHandoffCreated event was emitted (Section 29)
    assert.ok(capturedEvent);
    assert.equal(capturedEvent.eventName, 'HumanHandoffCreated');
    assert.equal(capturedEvent.taskId, result.task.id);
    assert.equal(capturedEvent.reason, HandoffTrigger.MEETING_REQUEST);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: PRICING NEGOTIATION
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Pricing negotiation: Detects discount/price request and creates PRICING_DISCUSSION task', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test2_${Date.now()}`;

    const result = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Can you reduce the price? That seems too high for our clinic.',
      classification: 'QUESTION',
    });

    assert.equal(result.handoffTriggered, true);
    assert.equal(result.reason, HandoffTrigger.PRICING_NEGOTIATION);
    assert.ok(result.task);
    createdTaskIds.push(result.task.id);

    assert.equal(result.task.type, TaskType.PRICING_DISCUSSION);
    assert.equal(result.task.priority, TaskPriority.P1);
    assert.ok(result.task.title.includes('Review pricing request'));
    assert.ok(result.task.description.includes('pricing discussion'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: HIGH-VALUE LEAD
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — High-value lead: Creates review task when leadScore exceeds configured threshold', async () => {
    const lead = await createTestLead(TENANT_A, { businessScore: 92 });
    const convId = `conv_test3_${Date.now()}`;

    // Tenant threshold is 80; lead score is 92
    const result = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      leadScore: 92,
      inboundText: 'Hello, sounds interesting.',
    });

    assert.equal(result.handoffTriggered, true);
    assert.equal(result.reason, HandoffTrigger.HIGH_VALUE_LEAD);
    assert.ok(result.task);
    createdTaskIds.push(result.task.id);

    assert.equal(result.task.type, TaskType.QUALIFY_LEAD);
    assert.equal(result.task.priority, TaskPriority.P1);
    assert.ok(result.task.title.includes('Review high-value lead'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: AI UNCERTAINTY
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — AI uncertainty: Routes low confidence or unclear reply to HUMAN_REVIEW task', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test4_${Date.now()}`;

    const result = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      classification: 'UNCLEAR',
      aiConfidence: 0.42,
      inboundText: 'Maybe later or blue?',
    });

    assert.equal(result.handoffTriggered, true);
    assert.equal(result.reason, HandoffTrigger.AI_UNCERTAIN);
    assert.ok(result.task);
    createdTaskIds.push(result.task.id);

    assert.equal(result.task.type, TaskType.HUMAN_REVIEW);
    assert.equal(result.task.status, TaskStatus.OPEN);
    assert.ok(result.task.title.includes('Review uncertain AI response'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: DUPLICATE HANDOFF PROTECTION
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Duplicate handoff: Ensures ONE open task exists for the same handoff reason', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test5_${Date.now()}`;

    // First handoff
    const firstResult = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Can you call me now? It is urgent.',
      classification: 'CALL_REQUEST',
    });

    assert.equal(firstResult.handoffTriggered, true);
    assert.equal(firstResult.isDuplicate, false);
    assert.ok(firstResult.task);
    createdTaskIds.push(firstResult.task.id);

    // Second handoff attempt for same conversation and reason
    const secondResult = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Please call me directly!',
      classification: 'CALL_REQUEST',
    });

    assert.equal(secondResult.handoffTriggered, true);
    assert.equal(secondResult.isDuplicate, true);
    assert.equal(secondResult.task?.id, firstResult.task.id);

    // Verify DB count: strictly 1 task created
    const taskCount = await prisma.salesTask.count({
      where: {
        tenantId: TENANT_A,
        conversationId: convId,
        reason: HandoffTrigger.HUMAN_REQUESTED,
        status: { in: [TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.WAITING] },
      },
    });
    assert.equal(taskCount, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Tenant isolation: Cross-tenant assignment attempt is strictly BLOCKED', async () => {
    const leadA = await createTestLead(TENANT_A);
    const convId = `conv_test6_${Date.now()}`;

    // Attempt to assign User B (belonging to Tenant B) into Tenant A handoff
    await assert.rejects(
      async () => {
        await humanHandoffService.processHandoff({
          tenantId: TENANT_A,
          conversationId: convId,
          leadId: leadA.id,
          assignedUserId: testUserBId, // Cross-tenant user!
          inboundText: 'Need to speak to a person.',
        });
      },
      (err: Error) => {
        assert.ok(
          err.message.includes('Tenant isolation violation') ||
            err.message.includes('does not belong to workspace')
        );
        return true;
      }
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: HUMAN TAKEOVER & AUTOMATION PAUSE
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Human takeover: Pauses automation and cancels pending scheduled follow-ups', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test7_${Date.now()}`;

    // First schedule a pending follow-up message using P5.10.4
    const scheduled = await followUpSchedulingService.scheduleApprovedResponse({
      conversationId: convId,
      leadId: lead.id,
      tenantId: TENANT_A,
      responseId: `resp_${convId}`,
      approvedText: 'Hi, we are checking your inquiry.',
      phone: lead.phone || '+919876543210',
      nextAction: 'RESPOND',
    });
    assert.ok(scheduled.scheduledActionId);
    createdActionIds.push(scheduled.scheduledActionId!);

    // Verify action is PENDING
    const beforeAction = await prisma.scheduledAction.findUnique({
      where: { id: scheduled.scheduledActionId },
    });
    assert.equal(beforeAction?.status, ScheduledActionStatus.PENDING);

    // Human Takeover triggered
    const handoffResult = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      manualTakeover: true,
      inboundText: 'I am taking over this lead manually.',
    });

    assert.equal(handoffResult.handoffTriggered, true);
    assert.equal(handoffResult.reason, HandoffTrigger.MANUAL_TAKEOVER);
    assert.equal(handoffResult.automationStatus, AutomationStatus.MANUAL_ONLY);
    assert.ok(handoffResult.task);
    createdTaskIds.push(handoffResult.task.id);

    // Verify scheduled action was automatically cancelled
    const afterAction = await prisma.scheduledAction.findUnique({
      where: { id: scheduled.scheduledActionId },
    });
    assert.equal(afterAction?.status, ScheduledActionStatus.CANCELLED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: TASK COMPLETION
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Task completion: Sets status to COMPLETED; automation remains paused unless configured', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test8_${Date.now()}`;

    const handoff = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Can you call me?',
    });
    assert.ok(handoff.task);
    createdTaskIds.push(handoff.task.id);

    // Complete the task without explicit resume
    const completed = await humanHandoffService.updateTaskStatus(
      handoff.task.id,
      TaskStatus.COMPLETED,
      { actor: 'agent@extractly.ai', resumeAutomation: false }
    );

    assert.equal(completed.status, TaskStatus.COMPLETED);
    assert.ok(completed.completedAt);

    // Automation must remain paused (Section 21)
    const control = await prisma.conversationControl.findUnique({
      where: { conversationId: convId },
    });
    assert.equal(control?.automationStatus, AutomationStatus.HUMAN_HANDOFF);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: MANUAL RESUME
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Manual resume: Resumes automation after status and opt-out checks pass', async () => {
    const lead = await createTestLead(TENANT_A, {
      status: BusinessStatus.LEAD,
      leadStatus: LeadStatus.REPLIED,
      lifecycleStatus: 'ENGAGED',
    });
    const convId = `conv_test9_${Date.now()}`;

    const handoff = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Let us meet next week.',
    });
    assert.ok(handoff.task);
    createdTaskIds.push(handoff.task.id);

    // Complete task and explicitly resume automation
    await humanHandoffService.updateTaskStatus(
      handoff.task.id,
      TaskStatus.COMPLETED,
      { resumeAutomation: true }
    );

    const control = await prisma.conversationControl.findUnique({
      where: { conversationId: convId },
    });
    assert.equal(control?.automationStatus, AutomationStatus.ACTIVE);
    assert.equal(control?.ownership, ConversationOwnership.AI);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: STOP AFTER HANDOFF
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — STOP after handoff: Automation remains disabled and resume is rejected', async () => {
    const lead = await createTestLead(TENANT_A, {
      status: BusinessStatus.ARCHIVED,
      lifecycleStatus: 'OPTED_OUT',
      leadStatus: LeadStatus.LOST,
    });
    const convId = `conv_test10_${Date.now()}`;

    const handoff = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Can someone call me? STOP messaging me though.',
    });
    assert.ok(handoff.task);
    createdTaskIds.push(handoff.task.id);

    // Attempting to resume automation for an opted out lead must be REJECTED
    await assert.rejects(
      async () => {
        await humanHandoffService.resumeAutomation(convId, {
          tenantId: TENANT_A,
          actor: 'agent@extractly.ai',
        });
      },
      (err: Error) => {
        assert.ok(
          err.message.includes('opted out') ||
            err.message.includes('OPTED_OUT')
        );
        return true;
      }
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11: RACE CONDITION PROTECTION
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Race condition: Old automated message is BLOCKED by pre-send check after handoff', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test11_${Date.now()}`;

    // 1. Pre-condition: Check send before handoff -> allowed
    const beforeCheck = await humanHandoffService.isAutomationAllowedForSend(
      convId,
      lead.id
    );
    assert.equal(beforeCheck.allowed, true);

    // 2. Human handoff occurs
    const handoff = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: 'Can you call me right now?',
    });
    assert.ok(handoff.task);
    createdTaskIds.push(handoff.task.id);

    // 3. Post-condition: Check send after handoff -> strictly BLOCKED
    const afterCheck = await humanHandoffService.isAutomationAllowedForSend(
      convId,
      lead.id
    );
    assert.equal(afterCheck.allowed, false);
    assert.ok(
      afterCheck.reason?.includes('HUMAN_HANDOFF') ||
        afterCheck.reason?.includes('Open human task')
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12: NOTIFICATION IDEMPOTENCY
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Notification: Exactly ONE notification is sent for one handoff (idempotent)', async () => {
    const lead = await createTestLead(TENANT_A);
    const convId = `conv_test12_${Date.now()}`;

    const handoff = await humanHandoffService.processHandoff({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      assignedUserId: testUserAId,
      inboundText: 'Need to discuss pricing details.',
    });
    assert.ok(handoff.task);
    createdTaskIds.push(handoff.task.id);
    assert.equal(handoff.notificationSent, true);

    // Verify notification in DB
    const notifCount = await prisma.taskNotification.count({
      where: {
        taskId: handoff.task.id,
        notificationType: NotificationType.TASK_ASSIGNED,
      },
    });
    assert.equal(notifCount, 1);

    // Second dispatch attempt for the exact same task and notification type
    const reDispatched = await humanHandoffService.dispatchTaskNotification(
      TENANT_A,
      handoff.task.id,
      testUserAId,
      NotificationType.TASK_ASSIGNED,
      'Duplicate title',
      'Duplicate message'
    );
    assert.equal(reDispatched, false); // Blocked idempotently

    const finalNotifCount = await prisma.taskNotification.count({
      where: {
        taskId: handoff.task.id,
        notificationType: NotificationType.TASK_ASSIGNED,
      },
    });
    assert.equal(finalNotifCount, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 13: DASHBOARD METRICS & AUDIT LOGS
  // ─────────────────────────────────────────────────────────────
  it('Test 13 — Dashboard metrics: Aggregates open tasks, priorities, overdue, and audit activity', async () => {
    const metrics = await humanHandoffService.getDashboardMetrics(TENANT_A);

    assert.ok(typeof metrics.openTasks === 'number');
    assert.ok(typeof metrics.highPriorityTasks === 'number');
    assert.ok(typeof metrics.assignedTasks === 'number');
    assert.ok(typeof metrics.handoffsByReason === 'object');
    assert.ok(metrics.openTasks >= 1);

    // Check activity log records exist
    const activities = await prisma.salesHandoffActivity.findMany({
      where: { tenantId: TENANT_A },
    });
    assert.ok(activities.length > 0);
  });
});
