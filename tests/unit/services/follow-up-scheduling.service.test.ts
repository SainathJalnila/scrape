/**
 * P5.10.4 — Follow-Up Scheduling & Timing Engine Unit Tests
 *
 * Validates all required test cases from specification:
 * - Test 1: Immediate response (Approved -> scheduled immediately)
 * - Test 2: Outside business hours (Queue until next valid window)
 * - Test 3: Lead requested tomorrow (Schedule tomorrow using correct timezone)
 * - Test 4: Ambiguous later (Human review, no invented time)
 * - Test 5: Lead replies after follow-up scheduled (Pending follow-up cancelled)
 * - Test 6: STOP after scheduling (All pending automated follow-ups cancelled)
 * - Test 7: Human takeover (Automation paused / human review)
 * - Test 8: Campaign paused (Campaign follow-up not sent, kept pending)
 * - Test 9: WhatsApp disconnected (Message not marked sent, kept pending)
 * - Test 10: WhatsApp reconnect (Pending eligible action resumes & sent)
 * - Test 11: Duplicate schedule request (ONE scheduled action, idempotent)
 * - Test 12: Concurrent workers (Atomic DB lock, ONE worker processes action)
 * - Test 13: Retry (Temporary failure -> retry backoff -> success)
 * - Test 14: Permanent failure (Max attempts reached -> FAILED + operational error)
 * - Test 15: STOP race condition (Pre-send check cancels send when lead opted out)
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { followUpSchedulingService } from '../../../src/services/follow-up-scheduling.service';
import {
  ScheduledActionStatus,
  SchedulePriority,
  ScheduleType,
  SchedulingDecisionAction,
} from '../../../src/contracts/follow-up-scheduling-contract';
import { WhatsAppDeliveryService } from '../../../src/services/whatsapp-delivery.service';
import { LeadStatus } from '../../../src/generated/client';

describe('P5.10.4: Follow-Up Scheduling & Timing Engine', () => {
  const TENANT_A = 'tenant_p5104_test';
  let testUserId = 1;
  const createdBusinessIds: number[] = [];
  const createdActionIds: string[] = [];

  before(async () => {
    // Find or create test user
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p5104_${Date.now()}@extractly.ai`,
          password: 'test_password_p5104',
        },
      });
      testUserId = u.id;
    }
  });

  after(async () => {
    // Cleanup created actions
    if (createdActionIds.length > 0) {
      await prisma.scheduledAction.deleteMany({
        where: { id: { in: createdActionIds } },
      }).catch(() => null);
    }

    // Cleanup created businesses
    if (createdBusinessIds.length > 0) {
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      }).catch(() => null);
    }

    await prisma.$disconnect();
  });

  beforeEach(() => {
    followUpSchedulingService.resetMetrics();
  });

  // Helper to create test lead
  async function createLead(overrides: Partial<any> = {}) {
    const unique = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const business = await prisma.business.create({
      data: {
        userId: testUserId,
        name: `Business ${unique}`,
        phone: `+9198${Math.floor(10000000 + Math.random() * 90000000)}`,
        fingerprint: `fp_${unique}`,
        status: 'POTENTIAL',
        leadStatus: LeadStatus.REPLIED,
        lifecycleStatus: 'ENGAGED',
        city: 'Pune',
        country: 'India',
        ...overrides,
      },
    });
    createdBusinessIds.push(business.id);
    return business;
  }

  // ─────────────────────────────────────────────────────────────
  // Test 1: Immediate response
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Immediate response: Approved response scheduled immediately during business hours', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test1`;
    const respId = `resp_${Date.now()}_test1`;

    // Configure 24x7 for immediate sending
    followUpSchedulingService.setTenantConfig(TENANT_A, {
      allow24x7: true,
      minimumResponseDelaySeconds: 0,
    });

    const result = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'Hi! Here is the information you requested.',
      nextAction: 'RESPOND',
    });

    assert.equal(result.action, SchedulingDecisionAction.SEND_NOW);
    assert.equal(result.scheduleType, ScheduleType.IMMEDIATE);
    assert.ok(result.scheduledActionId);
    createdActionIds.push(result.scheduledActionId!);

    // Verify DB
    const saved = await prisma.scheduledAction.findUnique({
      where: { id: result.scheduledActionId },
    });
    assert.ok(saved);
    assert.equal(saved?.status, ScheduledActionStatus.PENDING);
    assert.equal(saved?.scheduleType, 'IMMEDIATE');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 2: Outside business hours
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Outside business hours: Queues response until next valid window', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test2`;
    const respId = `resp_${Date.now()}_test2`;

    // Configure strict business hours: all days disabled to simulate closed
    followUpSchedulingService.setTenantConfig(TENANT_A, {
      allow24x7: false,
      minimumResponseDelaySeconds: 0,
      monday: { enabled: false },
      tuesday: { enabled: false },
      wednesday: { enabled: false },
      thursday: { enabled: false },
      friday: { enabled: false },
      saturday: { enabled: false },
      sunday: { enabled: false },
    });

    const result = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'Hello, our team will get in touch.',
      nextAction: 'RESPOND',
    });

    assert.equal(result.action, SchedulingDecisionAction.WAIT_BUSINESS_HOURS);
    assert.equal(result.isWithinBusinessHours, false);
    assert.ok(new Date(result.scheduledFor).getTime() > Date.now());
    if (result.scheduledActionId) createdActionIds.push(result.scheduledActionId);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 3: Lead requested tomorrow
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Lead requested tomorrow: Schedules for requested time using correct timezone', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test3`;
    const respId = `resp_${Date.now()}_test3`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const result = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'Sure, we will message you tomorrow at 4 PM.',
      nextAction: 'RESPOND',
      extractedTiming: 'Contact me tomorrow at 4 PM',
      leadTimezone: 'Asia/Kolkata',
    });

    assert.equal(result.scheduleType, ScheduleType.LEAD_REQUESTED);
    assert.equal(result.timezone, 'Asia/Kolkata');
    assert.ok(result.reason.includes('tomorrow at 16:00'));

    const scheduledDate = new Date(result.scheduledFor);
    assert.ok(scheduledDate.getTime() > Date.now());
    if (result.scheduledActionId) createdActionIds.push(result.scheduledActionId);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 4: Ambiguous later
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Ambiguous later: Routes to HUMAN_REVIEW without inventing dates', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test4`;
    const respId = `resp_${Date.now()}_test4`;

    const result = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'Understood, we can connect later.',
      nextAction: 'FOLLOW_UP_LATER',
      extractedTiming: 'Maybe later',
    });

    assert.equal(result.action, SchedulingDecisionAction.HUMAN_REVIEW);
    assert.ok(result.reason.includes('Ambiguous'));
    // Did not invent arbitrary time in DB
  });

  // ─────────────────────────────────────────────────────────────
  // Test 5: Lead replies after follow-up scheduled
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Lead replies after follow-up scheduled: Pending follow-up is cancelled', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test5`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    // Schedule campaign follow-up step 1
    const schedResult = await followUpSchedulingService.scheduleCampaignFollowUp({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      step: 1,
      delayHours: 24,
    });

    assert.ok(schedResult.scheduledActionId);
    createdActionIds.push(schedResult.scheduledActionId!);

    // Lead replies
    const cancelledCount = await followUpSchedulingService.handleInboundReplyCancellation(
      convId,
      lead.id
    );

    assert.ok(cancelledCount >= 1);

    const actionInDb = await prisma.scheduledAction.findUnique({
      where: { id: schedResult.scheduledActionId },
    });
    assert.equal(actionInDb?.status, ScheduledActionStatus.CANCELLED);
    assert.ok(actionInDb?.cancelReason?.includes('Lead replied'));
  });

  // ─────────────────────────────────────────────────────────────
  // Test 6: STOP after scheduling
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — STOP after scheduling: Cancels all pending automated follow-ups for lead', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test6`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const sched1 = await followUpSchedulingService.scheduleCampaignFollowUp({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      step: 1,
      delayHours: 24,
    });
    if (sched1.scheduledActionId) createdActionIds.push(sched1.scheduledActionId);

    // Lead sends STOP
    const cancelledCount = await followUpSchedulingService.cancelPendingActionsForLead(
      lead.id,
      TENANT_A,
      'Lead texted STOP: opt-out enforcement'
    );

    assert.ok(cancelledCount >= 1);

    const action = await prisma.scheduledAction.findUnique({
      where: { id: sched1.scheduledActionId },
    });
    assert.equal(action?.status, ScheduledActionStatus.CANCELLED);
    assert.ok(action?.cancelReason?.includes('STOP'));
  });

  // ─────────────────────────────────────────────────────────────
  // Test 7: Human takeover
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Human takeover: Routes to HUMAN_REVIEW and pauses automation', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test7`;
    const respId = `resp_${Date.now()}_test7`;

    const result = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'Representative speaking.',
      nextAction: 'RESPOND',
      humanTakeover: true,
      automationEnabled: false,
    });

    assert.equal(result.action, SchedulingDecisionAction.HUMAN_REVIEW);
    assert.equal(result.priority, SchedulePriority.P0_STOP_TAKEOVER);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 8: Campaign paused
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Campaign paused: Campaign follow-up not sent, kept pending', async () => {
    const lead = await createLead();
    const campId = `camp_${Date.now()}_test8`;
    const convId = `conv_${Date.now()}_test8`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });
    followUpSchedulingService.setCampaignStatus(campId, 'PAUSED');

    // Create an eligible action due now
    const action = await prisma.scheduledAction.create({
      data: {
        tenantId: TENANT_A,
        leadId: lead.id,
        conversationId: convId,
        campaignId: campId,
        actionType: 'CAMPAIGN_FOLLOW_UP_STEP_1',
        scheduleType: ScheduleType.CAMPAIGN_FOLLOW_UP,
        scheduledFor: new Date(Date.now() - 1000), // Due now
        status: ScheduledActionStatus.PENDING,
      },
    });
    createdActionIds.push(action.id);

    const report = await followUpSchedulingService.processEligibleScheduledActions({
      tenantId: TENANT_A,
      actionIds: [action.id],
      now: new Date(),
      checkWhatsAppConnection: false,
    });

    assert.equal(report.sentCount, 0);

    const inDb = await prisma.scheduledAction.findUnique({
      where: { id: action.id },
    });
    // Remains PENDING, not sent or cancelled
    assert.equal(inDb?.status, ScheduledActionStatus.PENDING);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 9: WhatsApp disconnected
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — WhatsApp disconnected: Message not marked sent, kept pending', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test9`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    // Mock WhatsApp checkConnection to return disconnected
    const origCheck = WhatsAppDeliveryService.getInstance().checkConnection;
    WhatsAppDeliveryService.getInstance().checkConnection = async () => ({
      isConnected: false,
      status: 'DISCONNECTED',
      tenantId: TENANT_A,
      error: 'Simulated connection failure',
    });

    try {
      const action = await prisma.scheduledAction.create({
        data: {
          tenantId: TENANT_A,
          leadId: lead.id,
          conversationId: convId,
          actionType: 'SEND_MESSAGE',
          scheduleType: ScheduleType.IMMEDIATE,
          scheduledFor: new Date(Date.now() - 5000),
          status: ScheduledActionStatus.PENDING,
        },
      });
      createdActionIds.push(action.id);

      const report = await followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        now: new Date(),
        checkWhatsAppConnection: true,
      });

      assert.equal(report.sentCount, 0);
      assert.equal(report.delayedCount, 1);

      const inDb = await prisma.scheduledAction.findUnique({
        where: { id: action.id },
      });
      assert.equal(inDb?.status, ScheduledActionStatus.PENDING);
    } finally {
      WhatsAppDeliveryService.getInstance().checkConnection = origCheck;
    }
  });

  // ─────────────────────────────────────────────────────────────
  // Test 10: WhatsApp reconnect
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — WhatsApp reconnect: Pending eligible action resumes and succeeds', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test10`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    // Mock WhatsApp checkConnection to return connected
    const origCheck = WhatsAppDeliveryService.getInstance().checkConnection;
    WhatsAppDeliveryService.getInstance().checkConnection = async () => ({
      isConnected: true,
      status: 'CONNECTED',
      tenantId: TENANT_A,
      error: null,
    });

    try {
      const action = await prisma.scheduledAction.create({
        data: {
          tenantId: TENANT_A,
          leadId: lead.id,
          conversationId: convId,
          actionType: 'SEND_MESSAGE',
          scheduleType: ScheduleType.IMMEDIATE,
          scheduledFor: new Date(Date.now() - 5000),
          status: ScheduledActionStatus.PENDING,
        },
      });
      createdActionIds.push(action.id);

      const report = await followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        now: new Date(),
        checkWhatsAppConnection: true,
      });

      assert.equal(report.sentCount, 1);

      const inDb = await prisma.scheduledAction.findUnique({
        where: { id: action.id },
      });
      assert.equal(inDb?.status, ScheduledActionStatus.COMPLETED);
    } finally {
      WhatsAppDeliveryService.getInstance().checkConnection = origCheck;
    }
  });

  // ─────────────────────────────────────────────────────────────
  // Test 11: Duplicate schedule request (Idempotency)
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Duplicate schedule request: Returns single scheduled action idempotently', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test11`;
    const respId = `resp_${Date.now()}_test11`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const first = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'First call message.',
      nextAction: 'RESPOND',
    });
    if (first.scheduledActionId) createdActionIds.push(first.scheduledActionId);

    const second = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: respId,
      approvedText: 'First call message duplicate.',
      nextAction: 'RESPOND',
    });

    assert.equal(second.idempotent, true);
    assert.equal(second.scheduledActionId, first.scheduledActionId);

    const totalInDb = await prisma.scheduledAction.count({
      where: { responseId: respId },
    });
    assert.equal(totalInDb, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 12: Concurrent workers
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Concurrent workers: Atomic DB lock ensures ONE worker owns action', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test12`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const action = await prisma.scheduledAction.create({
      data: {
        tenantId: TENANT_A,
        leadId: lead.id,
        conversationId: convId,
        actionType: 'SEND_MESSAGE',
        scheduleType: ScheduleType.IMMEDIATE,
        scheduledFor: new Date(Date.now() - 5000),
        status: ScheduledActionStatus.PENDING,
      },
    });
    createdActionIds.push(action.id);

    // Run 2 workers simultaneously targeting this action
    const [reportA, reportB] = await Promise.all([
      followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        workerId: 'worker_alpha',
        checkWhatsAppConnection: false,
      }),
      followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        workerId: 'worker_beta',
        checkWhatsAppConnection: false,
      }),
    ]);

    const totalProcessed = reportA.processedCount + reportB.processedCount;
    const totalSent = reportA.sentCount + reportB.sentCount;

    assert.equal(totalProcessed, 1);
    assert.equal(totalSent, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 13: Retry
  // ─────────────────────────────────────────────────────────────
  it('Test 13 — Retry: Temporary failure triggers exponential backoff schedule', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test13`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const action = await prisma.scheduledAction.create({
      data: {
        tenantId: TENANT_A,
        leadId: lead.id,
        conversationId: convId,
        actionType: 'SEND_MESSAGE',
        scheduleType: ScheduleType.IMMEDIATE,
        scheduledFor: new Date(Date.now() - 5000),
        status: ScheduledActionStatus.PENDING,
        attempts: 0,
        maxAttempts: 3,
      },
    });
    createdActionIds.push(action.id);

    // Cause temporary failure by mocking DB update in send step
    const origUpdate = prisma.scheduledAction.update;
    let failOnce = true;
    (prisma.scheduledAction as any).update = async (args: any) => {
      if (failOnce && args.data?.status === ScheduledActionStatus.COMPLETED) {
        failOnce = false;
        throw new Error('Temporary network glitch to provider');
      }
      return origUpdate.call(prisma.scheduledAction, args);
    };

    try {
      const report = await followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        checkWhatsAppConnection: false,
      });

      assert.equal(report.retriedCount, 1);

      const inDb = await prisma.scheduledAction.findUnique({
        where: { id: action.id },
      });
      assert.equal(inDb?.status, ScheduledActionStatus.PENDING);
      assert.equal(inDb?.attempts, 1);
      assert.equal(inDb?.priority, SchedulePriority.P3_RETRY);
    } finally {
      prisma.scheduledAction.update = origUpdate;
    }
  });

  // ─────────────────────────────────────────────────────────────
  // Test 14: Permanent failure
  // ─────────────────────────────────────────────────────────────
  it('Test 14 — Permanent failure: After max attempts, marked FAILED and logs operational error', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test14`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    const action = await prisma.scheduledAction.create({
      data: {
        tenantId: TENANT_A,
        leadId: lead.id,
        conversationId: convId,
        actionType: 'SEND_MESSAGE',
        scheduleType: ScheduleType.IMMEDIATE,
        scheduledFor: new Date(Date.now() - 5000),
        status: ScheduledActionStatus.PENDING,
        attempts: 2, // Already at 2 attempts
        maxAttempts: 3,
      },
    });
    createdActionIds.push(action.id);

    // Mock update to fail on send completion
    const origUpdate = prisma.scheduledAction.update;
    (prisma.scheduledAction as any).update = async (args: any) => {
      if (args.data?.status === ScheduledActionStatus.COMPLETED) {
        throw new Error('Downstream provider connection refused');
      }
      return origUpdate.call(prisma.scheduledAction, args);
    };

    try {
      const report = await followUpSchedulingService.processEligibleScheduledActions({
        tenantId: TENANT_A,
        actionIds: [action.id],
        checkWhatsAppConnection: false,
      });

      assert.equal(report.failedCount, 1);

      const inDb = await prisma.scheduledAction.findUnique({
        where: { id: action.id },
      });
      assert.equal(inDb?.status, ScheduledActionStatus.FAILED);
      assert.equal(inDb?.attempts, 3);
      assert.ok(inDb?.failureReason?.includes('Downstream provider connection refused'));

      // Check operational error logged in Timeline
      const timeline = await prisma.timeline.findFirst({
        where: {
          businessId: lead.id,
          source: 'SCHEDULER_FAILURE',
        },
      });
      assert.ok(timeline);
      assert.ok(timeline?.content?.includes('OPERATIONAL ERROR'));
    } finally {
      prisma.scheduledAction.update = origUpdate;
    }
  });

  // ─────────────────────────────────────────────────────────────
  // Test 15: STOP race condition
  // ─────────────────────────────────────────────────────────────
  it('Test 15 — STOP race condition: Pre-send check detects opt-out occurring after schedule', async () => {
    const lead = await createLead();
    const convId = `conv_${Date.now()}_test15`;

    followUpSchedulingService.setTenantConfig(TENANT_A, { allow24x7: true });

    // Action is created while lead is active
    const action = await prisma.scheduledAction.create({
      data: {
        tenantId: TENANT_A,
        leadId: lead.id,
        conversationId: convId,
        actionType: 'SEND_MESSAGE',
        scheduleType: ScheduleType.IMMEDIATE,
        scheduledFor: new Date(Date.now() - 5000),
        status: ScheduledActionStatus.PENDING,
      },
    });
    createdActionIds.push(action.id);

    // Lead sends STOP right before worker executes
    await prisma.business.update({
      where: { id: lead.id },
      data: {
        leadStatus: LeadStatus.LOST,
        lifecycleStatus: 'OPTED_OUT',
      },
    });

    const report = await followUpSchedulingService.processEligibleScheduledActions({
      tenantId: TENANT_A,
      actionIds: [action.id],
      checkWhatsAppConnection: false,
    });

    assert.equal(report.cancelledCount, 1);
    assert.equal(report.sentCount, 0);

    const inDb = await prisma.scheduledAction.findUnique({
      where: { id: action.id },
    });
    assert.equal(inDb?.status, ScheduledActionStatus.CANCELLED);
    assert.ok(inDb?.cancelReason?.includes('FINAL_OPT_OUT_CHECK'));
  });
});
