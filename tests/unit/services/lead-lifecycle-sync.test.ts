import 'dotenv/config';
import { describe, it, beforeEach, afterEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { LeadLifecycleStatus, canTransitionLifecycle } from '../../../src/contracts/lead-lifecycle-contract';
import { leadLifecycleService } from '../../../src/services/lead-lifecycle.service';

describe('P4.6: Lead Lifecycle Synchronization Tests', () => {
  const TEST_TENANT = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  let testBusinessId: number;

  beforeEach(async () => {
    // Create an initial test business in OUTREACH_READY state
    const created = await prisma.business.create({
      data: {
        userId: 1,
        name: 'P4.6 Lifecycle Test Clinic',
        phone: '+919766063484',
        fingerprint: `fp_p46_${Date.now()}_${Math.random()}`,
        status: 'LEAD',
        pipelineStage: 'OUTREACH_READY',
        leadStatus: 'OUTREACH_READY',
        lifecycleStatus: LeadLifecycleStatus.OUTREACH_READY,
      },
    });
    testBusinessId = created.id;
  });

  afterEach(async () => {
    if (testBusinessId) {
      await prisma.leadLifecycleEvent.deleteMany({ where: { leadId: testBusinessId } });
      await prisma.timeline.deleteMany({ where: { businessId: testBusinessId } });
      await prisma.business.deleteMany({ where: { id: testBusinessId } });
    }
  });

  // Test 1: OUTREACH_READY -> QUEUED
  it('Test 1: OUTREACH_READY -> QUEUED transition', async () => {
    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.QUEUED,
      source: 'SANDESH',
      reason: 'Lead enqueued in WhatsApp campaign',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.QUEUED);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.QUEUED);
  });

  // Test 2: QUEUED -> SENDING
  it('Test 2: QUEUED -> SENDING transition', async () => {
    // First move to QUEUED
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.QUEUED,
      source: 'SANDESH',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENDING,
      source: 'SANDESH',
      reason: 'Message sending initiated via Baileys engine',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.SENDING);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.SENDING);
  });

  // Test 3: SENDING -> SENT
  it('Test 3: SENDING -> SENT transition', async () => {
    // Setup state at SENDING
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.QUEUED,
      source: 'SANDESH',
    });
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENDING,
      source: 'SANDESH',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
      messageId: 'wamid.HBgLOTE5NzY2MDYzNDg0FQIAERgSMzNBMzg2MUFFODk2NzVBMzY3AA==',
      reason: 'Message sent over WhatsApp socket',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.SENT);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.SENT);
    assert.equal(refreshed?.leadStatus, 'CONTACTED');
    assert.equal(refreshed?.messageSent, true);
  });

  // Test 4: SENT -> DELIVERED
  it('Test 4: SENT -> DELIVERED transition', async () => {
    // Setup to SENT
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.DELIVERED,
      source: 'WHATSAPP',
      reason: 'WhatsApp delivery receipt received from recipient server',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.DELIVERED);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.DELIVERED);
  });

  // Test 5: DELIVERED -> READ
  it('Test 5: DELIVERED -> READ transition', async () => {
    // Setup to DELIVERED
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.DELIVERED,
      source: 'WHATSAPP',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.READ,
      source: 'WHATSAPP',
      reason: 'WhatsApp read receipt received (blue ticks)',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.READ);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.READ);
  });

  // Test 6: SENT -> REPLIED (Valid shortcut: reply received without delivered/read receipt)
  it('Test 6: SENT -> REPLIED shortcut transition', async () => {
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.REPLIED,
      source: 'WHATSAPP_INBOUND',
      reason: 'Customer replied directly to message',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.REPLIED);

    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.REPLIED);
    assert.equal(refreshed?.leadStatus, 'REPLIED');
    // Step 24: Critical - must NOT be auto-classified as INTERESTED
    assert.notEqual(refreshed?.leadStatus, 'INTERESTED');
  });

  // Test 7: READ -> REPLIED
  it('Test 7: READ -> REPLIED transition', async () => {
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.READ,
      source: 'WHATSAPP',
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.REPLIED,
      source: 'WHATSAPP_INBOUND',
      reason: 'Yes, please share more details',
    });

    assert.equal(res.success, true);
    assert.equal(res.newStatus, LeadLifecycleStatus.REPLIED);
  });

  // Test 8: Duplicate event: same event twice -> one transition, one history entry
  it('Test 8: Idempotency - duplicate event does not create duplicate updates', async () => {
    const fixedEventId = `evt_idempotency_test_${Date.now()}`;

    const res1 = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
      eventId: fixedEventId,
    });

    assert.equal(res1.success, true);
    assert.equal(res1.isDuplicate, undefined);

    // Replay exact same event
    const res2 = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
      eventId: fixedEventId,
    });

    assert.equal(res2.success, true);
    assert.equal(res2.isDuplicate, true);

    // Verify only ONE audit entry was created for this eventId
    const events = await prisma.leadLifecycleEvent.findMany({
      where: { eventId: fixedEventId },
    });
    assert.equal(events.length, 1);
  });

  // Test 9: Invalid transition: CUSTOMER -> SENDING -> reject
  it('Test 9: Terminal state violation - CUSTOMER -> SENDING is rejected', async () => {
    // Put lead in terminal state CUSTOMER
    await prisma.business.update({
      where: { id: testBusinessId },
      data: {
        status: 'CUSTOMER',
        leadStatus: 'WON',
        lifecycleStatus: LeadLifecycleStatus.CUSTOMER,
      },
    });

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENDING,
      source: 'SANDESH',
    });

    assert.equal(res.success, false);
    assert.equal(res.error?.code, 'INVALID_TRANSITION');
    assert.match(res.error?.message || '', /terminal state/i);

    // Lead remains CUSTOMER
    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.CUSTOMER);
  });

  // Test 10: Temporary failure / resilience handling
  it('Test 10: State transition validator catches illegal state jumps', async () => {
    const check = canTransitionLifecycle(LeadLifecycleStatus.DISCOVERED, LeadLifecycleStatus.DELIVERED);
    assert.equal(check.allowed, false);
    assert.match(check.reason || '', /Invalid transition/i);
  });

  // Test 11: Wrong tenant: Tenant A event -> Tenant B lead -> reject
  it('Test 11: Tenant Isolation - reject event from unauthorized tenant', async () => {
    const WRONG_TENANT = 'tenant-unauthorized-9999-hack';

    const res = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: WRONG_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });

    assert.equal(res.success, false);
    assert.equal(res.error?.code, 'TENANT_MISMATCH');
    assert.match(res.error?.message || '', /Tenant isolation violation/i);
  });

  // Test 12: Conflict: newer READ + older SENT -> keep READ (monotonicity)
  it('Test 12: Conflict Resolution - Out-of-order older SENT does not downgrade READ', async () => {
    // Lead is already READ
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });
    await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.READ,
      source: 'WHATSAPP',
    });

    // Delayed/out-of-order SENT receipt arrives later
    const delayedRes = await leadLifecycleService.recordLifecycleTransition({
      leadId: testBusinessId,
      tenantId: TEST_TENANT,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
      reason: 'Delayed network receipt',
    });

    assert.equal(delayedRes.success, true);
    assert.equal(delayedRes.conflictResolved, true);
    assert.equal(delayedRes.newStatus, LeadLifecycleStatus.READ); // Kept READ!

    // Verify database preserved READ
    const refreshed = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(refreshed?.lifecycleStatus, LeadLifecycleStatus.READ);
  });

  after(async () => {
    await prisma.$disconnect();
  });
});
