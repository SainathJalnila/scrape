/**
 * P5.6 — Daily Lead Selection & Target Control Unit Tests
 *
 * Validates all required test cases (Section 25):
 * - Test 1: More qualified than target (20 qualified, target 10 -> 10 selected, 10 reserve)
 * - Test 2: Fewer qualified than target (6 qualified, target 10 -> 6 selected, target fallback)
 * - Test 3: Zero qualified (0 qualified -> 0 selected, ZERO_QUALIFIED status, no fake leads)
 * - Test 4: Exact target (10 qualified, target 10 -> 10 selected, SELECTION_COMPLETED)
 * - Test 5: Duplicate execution (Idempotent, 10 selected, no extra records created)
 * - Test 6: Concurrent workers (Two workers simultaneously, total selected <= 10)
 * - Test 7: Already contacted (messageSent / lastMessageAt / past contacted excluded)
 * - Test 8: Opted out (LOST / blocklist excluded)
 * - Test 9: No WhatsApp contact (invalid phone excluded from WhatsApp outreach, preserved in DB)
 * - Test 10: Tenant isolation (Cross-tenant leads strictly rejected)
 * - Test 11: P5.7 handoff (Exact selected lead IDs, rank, metrics, and structured payload handed off)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { leadSelectionService } from '../../../src/services/lead-selection.service';
import { deduplicationService } from '../../../src/services/deduplication.service';
import { closeRedisLockClient } from '../../../src/services/pipeline-run.service';

describe('P5.6: Daily Lead Selection & Target Control Unit Tests', () => {
  const TENANT_A = 'tenant_extractly_test_a';
  const RUN_DATE = '2026-09-27';
  let testUserIdA = 1;
  let testUserIdB = 2;

  before(async () => {
    const users = await prisma.user.findMany({ take: 2 });
    if (users.length > 0) {
      testUserIdA = users[0].id;
    }
    if (users.length > 1) {
      testUserIdB = users[1].id;
    } else {
      // Create user B if only 1 user exists
      const userB = await prisma.user.create({
        data: {
          email: `test_user_b_${Date.now()}@extractly.ai`,
          password: 'hashed_password_123',
          role: 'USER',
        },
      });
      testUserIdB = userB.id;
    }

    // Clean up any lingering test records
    await prisma.dailyLeadSelection.deleteMany({
      where: { pipelineRunId: { startsWith: 'RUN-P56' } },
    });
    await prisma.business.deleteMany({
      where: { jobId: { startsWith: 'RUN-P56' } },
    });
  });

  after(async () => {
    // Clean up created test records
    await prisma.dailyLeadSelection.deleteMany({
      where: { pipelineRunId: { startsWith: 'RUN-P56' } },
    });
    await prisma.business.deleteMany({
      where: { jobId: { startsWith: 'RUN-P56' } },
    });
    deduplicationService.resetTenantBlocklists();
    await closeRedisLockClient();
    await prisma.$disconnect();
  });

  // ─────────────────────────────────────────────────────────────
  // Test 1: More qualified than target (20 qualified, target 10)
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — More qualified than target: Selects top 10 and moves 10 to reserve', async () => {
    const runId = 'RUN-P56-T1';
    const candidateIds: number[] = [];

    // Create 20 qualified businesses with scores 80 to 99
    for (let i = 0; i < 20; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Test 1 Business ${i + 1}`,
          phone: `+9198765000${i.toString().padStart(2, '0')}`,
          city: 'Pune',
          website: `https://testbiz${i + 1}.com`,
          category: 'Software',
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 80 + i, // 80 to 99
          opportunity: `High value opportunity for business ${i + 1}`,
          fingerprint: `fp_p56_t1_${i}_${Date.now()}`,
          priority: i >= 15 ? 'HIGH' : 'MEDIUM',
        },
      });
      candidateIds.push(b.id);
    }

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(handoff.selectedCount, 10, 'Should select exactly 10 leads');
    assert.equal(handoff.selectedLeads.length, 10, 'Should have 10 selected lead records');
    assert.equal(handoff.reserveLeads.length, 10, 'Remaining 10 should be in reserve pool');
    assert.equal(handoff.status, 'SELECTION_COMPLETED');
    assert.equal(handoff.metrics.dailyTarget, 10);
    assert.equal(handoff.metrics.qualifiedPool, 20);
    assert.equal(handoff.metrics.selected, 10);
    assert.equal(handoff.metrics.reserve, 10);

    // Verify top scores were selected (highest score 99 down to 90)
    assert.equal(handoff.selectedLeads[0].qualificationScore, 99, 'Rank #1 must have highest score 99');
    assert.equal(handoff.selectedLeads[0].rank, 1);
    assert.equal(handoff.selectedLeads[9].rank, 10);

    // Verify DB update: Selected leads transitioned to OUTREACH_READY
    const dbSelected = await prisma.business.findMany({
      where: { id: { in: handoff.leadIds } },
    });
    for (const b of dbSelected) {
      assert.equal(b.pipelineStage, 'OUTREACH_READY');
      assert.equal(b.leadStatus, 'OUTREACH_READY');
    }

    // Verify DB update: Reserve leads remain QUALIFIED
    const dbReserve = await prisma.business.findMany({
      where: { id: { in: handoff.reserveLeads.map((r) => r.businessId) } },
    });
    for (const b of dbReserve) {
      assert.equal(b.pipelineStage, 'QUALIFIED');
      assert.equal(b.leadStatus, 'QUALIFIED');
    }
  });

  // ─────────────────────────────────────────────────────────────
  // Test 2: Fewer qualified than target (6 qualified, target 10)
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Fewer qualified than target: Selects all 6 leads without failing pipeline', async () => {
    const runId = 'RUN-P56-T2';
    const candidateIds: number[] = [];

    for (let i = 0; i < 6; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Test 2 Business ${i + 1}`,
          phone: `+9198765010${i.toString().padStart(2, '0')}`,
          city: 'Mumbai',
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 75 + i,
          fingerprint: `fp_p56_t2_${i}_${Date.now()}`,
        },
      });
      candidateIds.push(b.id);
    }

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(handoff.selectedCount, 6, 'Should select all 6 available leads');
    assert.equal(handoff.reserveLeads.length, 0, 'No leads in reserve pool');
    assert.equal(handoff.status, 'TARGET_FALLBACK', 'Status must be TARGET_FALLBACK');
    assert.equal(handoff.metrics.selected, 6);
    assert.equal(handoff.metrics.dailyTarget, 10);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 3: Zero qualified (0 qualified -> 0 selected, no fake leads)
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Zero qualified: Returns 0 selected with ZERO_QUALIFIED status', async () => {
    const runId = 'RUN-P56-T3';

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: [],
    });

    assert.equal(handoff.selectedCount, 0, 'Must select 0 leads');
    assert.equal(handoff.leadIds.length, 0);
    assert.equal(handoff.status, 'ZERO_QUALIFIED');
    assert.equal(handoff.metrics.qualifiedPool, 0);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 4: Exact target (10 qualified, target 10)
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Exact target: Selects exactly 10 leads with 0 reserve', async () => {
    const runId = 'RUN-P56-T4';
    const candidateIds: number[] = [];

    for (let i = 0; i < 10; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Test 4 Business ${i + 1}`,
          phone: `+9198765020${i.toString().padStart(2, '0')}`,
          city: 'Bengaluru',
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 85,
          fingerprint: `fp_p56_t4_${i}_${Date.now()}`,
        },
      });
      candidateIds.push(b.id);
    }

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(handoff.selectedCount, 10);
    assert.equal(handoff.reserveLeads.length, 0);
    assert.equal(handoff.status, 'SELECTION_COMPLETED');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 5: Duplicate execution (Idempotency)
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Duplicate execution: Running P5.6 twice returns identical selection without duplicating records', async () => {
    const runId = 'RUN-P56-T5';
    const candidateIds: number[] = [];

    for (let i = 0; i < 15; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Test 5 Business ${i + 1}`,
          phone: `+9198765030${i.toString().padStart(2, '0')}`,
          city: 'Delhi',
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 70 + i,
          fingerprint: `fp_p56_t5_${i}_${Date.now()}`,
        },
      });
      candidateIds.push(b.id);
    }

    // First execution
    const run1 = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(run1.selectedCount, 10);

    // Second execution with same pipelineRunId
    const run2 = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(run2.selectedCount, 10);
    assert.equal(run2.status, 'SELECTION_IDEMPOTENT_REUSED');
    assert.deepEqual(run1.leadIds, run2.leadIds, 'Selected lead IDs must match identically');

    // Count in DB must remain exactly 15 (10 selected, 5 reserve), NOT 30!
    const dbCount = await prisma.dailyLeadSelection.count({
      where: { pipelineRunId: runId },
    });
    assert.equal(dbCount, 15, 'Total selection rows in DB must not duplicate');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 6: Concurrent workers
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Concurrent workers: Two simultaneous selection invocations enforce daily cap without exceeding target', async () => {
    const runId = 'RUN-P56-T6';
    const candidateIds: number[] = [];

    for (let i = 0; i < 15; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Test 6 Business ${i + 1}`,
          phone: `+9198765040${i.toString().padStart(2, '0')}`,
          city: 'Hyderabad',
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 80 + i,
          fingerprint: `fp_p56_t6_${i}_${Date.now()}`,
        },
      });
      candidateIds.push(b.id);
    }

    // Launch 2 workers concurrently
    const [workerA, workerB] = await Promise.all([
      leadSelectionService.executeLeadSelection({
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        dailyLeadTarget: 10,
        userId: testUserIdA,
        candidateQualifiedBusinessIds: candidateIds,
      }),
      leadSelectionService.executeLeadSelection({
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        dailyLeadTarget: 10,
        userId: testUserIdA,
        candidateQualifiedBusinessIds: candidateIds,
      }),
    ]);

    assert.equal(workerA.selectedCount, 10);
    assert.equal(workerB.selectedCount, 10);

    const totalSelectedInDb = await prisma.dailyLeadSelection.count({
      where: { pipelineRunId: runId, selectionStatus: 'SELECTED' },
    });
    assert.equal(totalSelectedInDb, 10, 'Total selected rows in DB must NEVER exceed daily target (10)');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 7: Already contacted
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Already contacted: Excludes leads with previous outreach or messageSent: true', async () => {
    const runId = 'RUN-P56-T7';

    // Lead A: Fresh qualified
    const freshBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Fresh Qualified Biz',
        phone: '+919876505001',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 90,
        messageSent: false,
        fingerprint: `fp_p56_t7_fresh_${Date.now()}`,
      },
    });

    // Lead B: messageSent is true
    const alreadySentBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Already Sent Biz',
        phone: '+919876505002',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 95,
        messageSent: true,
        lastMessageAt: new Date(),
        fingerprint: `fp_p56_t7_sent_${Date.now()}`,
      },
    });

    // Lead C: leadStatus is CONTACTED
    const contactedBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Contacted Biz',
        phone: '+919876505003',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        businessScore: 92,
        messageSent: false,
        fingerprint: `fp_p56_t7_contacted_${Date.now()}`,
      },
    });

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: [freshBiz.id, alreadySentBiz.id, contactedBiz.id],
    });

    assert.equal(handoff.selectedCount, 1);
    assert.equal(handoff.leadIds[0], freshBiz.id, 'Only freshBiz should be selected');

    const excludedIds = handoff.excludedLeads.map((e) => e.businessId);
    assert.ok(excludedIds.includes(alreadySentBiz.id));
    assert.ok(excludedIds.includes(contactedBiz.id));
    assert.equal(handoff.metrics.excludedAlreadyContacted, 2);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 8: Opted out
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Opted out: Excludes leads with LOST status or tenant blocklist entries', async () => {
    const runId = 'RUN-P56-T8';

    const blockedPhone = '+919876506001';
    deduplicationService.registerBlocklist(TENANT_A, { phones: [blockedPhone] });

    // Lead A: Matches blocklist phone
    const blockedBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Blocklisted Biz',
        phone: blockedPhone,
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 95,
        fingerprint: `fp_p56_t8_blocked_${Date.now()}`,
      },
    });

    // Lead B: leadStatus LOST
    const lostBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Lost Biz',
        phone: '+919876506002',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'LOST',
        businessScore: 90,
        fingerprint: `fp_p56_t8_lost_${Date.now()}`,
      },
    });

    // Lead C: Clean eligible
    const cleanBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Clean Biz',
        phone: '+919876506003',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 85,
        fingerprint: `fp_p56_t8_clean_${Date.now()}`,
      },
    });

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: [blockedBiz.id, lostBiz.id, cleanBiz.id],
    });

    assert.equal(handoff.selectedCount, 1);
    assert.equal(handoff.leadIds[0], cleanBiz.id);
    assert.equal(handoff.metrics.excludedBlocked, 1);
    assert.equal(handoff.metrics.excludedOptedOut, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // Test 9: No WhatsApp contact
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — No WhatsApp contact: Excluded from WhatsApp selection while preserving qualified lead in DB', async () => {
    const runId = 'RUN-P56-T9';

    // Lead with invalid phone number
    const uncontactableBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Uncontactable Biz',
        phone: '12345', // Invalid phone
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 95,
        fingerprint: `fp_p56_t9_uncontact_${Date.now()}`,
      },
    });

    // Lead with valid phone
    const contactableBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Contactable Biz',
        phone: '+919876507001',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 88,
        fingerprint: `fp_p56_t9_contact_${Date.now()}`,
      },
    });

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: [uncontactableBiz.id, contactableBiz.id],
    });

    assert.equal(handoff.selectedCount, 1);
    assert.equal(handoff.leadIds[0], contactableBiz.id);
    assert.equal(handoff.metrics.excludedNotContactable, 1);

    // Verify uncontactableBiz is PRESERVED in DB as QUALIFIED (not deleted or corrupted)
    const checkDb = await prisma.business.findUnique({
      where: { id: uncontactableBiz.id },
    });
    assert.ok(checkDb, 'Lead must still exist in DB');
    assert.equal(checkDb.pipelineStage, 'QUALIFIED', 'Lead should retain QUALIFIED stage');
    assert.equal(checkDb.leadStatus, 'QUALIFIED');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 10: Tenant isolation
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Tenant isolation: Tenant A cannot select Tenant B leads', async () => {
    const runId = 'RUN-P56-T10';

    // Lead belonging to Tenant A (userIdA)
    const bizA = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'P56 Tenant A Biz',
        phone: '+919876508001',
        city: 'Pune',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 85,
        fingerprint: `fp_p56_t10_a_${Date.now()}`,
      },
    });

    // Lead belonging to Tenant B (userIdB)
    const bizB = await prisma.business.create({
      data: {
        userId: testUserIdB,
        jobId: runId,
        name: 'P56 Tenant B Biz',
        phone: '+919876508002',
        city: 'Mumbai',
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        businessScore: 99,
        fingerprint: `fp_p56_t10_b_${Date.now()}`,
      },
    });

    // Run selection scoped to Tenant A
    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 10,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: [bizA.id, bizB.id], // Tenant A attempts to include bizB
    });

    assert.equal(handoff.selectedCount, 1);
    assert.equal(handoff.leadIds[0], bizA.id, 'Only Tenant A lead can be selected');
    assert.ok(!handoff.leadIds.includes(bizB.id), 'Tenant B lead must not be selected by Tenant A');
  });

  // ─────────────────────────────────────────────────────────────
  // Test 11: P5.7 handoff
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — P5.7 handoff: Produces complete structured payload with exact selected IDs, rank, and metrics', async () => {
    const runId = 'RUN-P56-T11';
    const candidateIds: number[] = [];

    for (let i = 0; i < 5; i++) {
      const b = await prisma.business.create({
        data: {
          userId: testUserIdA,
          jobId: runId,
          name: `P56 Handoff Biz ${i + 1}`,
          phone: `+9198765090${i.toString().padStart(2, '0')}`,
          city: 'Pune',
          website: `https://handoff${i + 1}.ai`,
          category: 'Healthcare',
          opportunity: 'AI reception desk & appointment booking',
          leadReason: 'High customer volume, no current chat automation',
          priority: i === 4 ? 'HIGH' : 'MEDIUM',
          isHotLead: i === 4,
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          businessScore: 80 + i * 3, // 80, 83, 86, 89, 92
          fingerprint: `fp_p56_t11_${i}_${Date.now()}`,
        },
      });
      candidateIds.push(b.id);
    }

    const handoff = await leadSelectionService.executeLeadSelection({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      dailyLeadTarget: 3,
      userId: testUserIdA,
      candidateQualifiedBusinessIds: candidateIds,
    });

    assert.equal(handoff.pipelineRunId, runId);
    assert.equal(handoff.tenantId, TENANT_A);
    assert.equal(handoff.runDate, RUN_DATE);
    assert.equal(handoff.target, 3);
    assert.equal(handoff.selectedCount, 3);
    assert.equal(handoff.leadIds.length, 3);
    assert.equal(handoff.selectedLeads.length, 3);
    assert.equal(handoff.reserveLeads.length, 2);
    assert.equal(handoff.status, 'SELECTION_COMPLETED');
    assert.equal(handoff.handoffTo, 'P5.7_PERSONALIZED_MESSAGE_GENERATION');

    // Check ranking order (highest businessScore first: 92, 89, 86)
    assert.equal(handoff.selectedLeads[0].rank, 1);
    assert.equal(handoff.selectedLeads[0].qualificationScore, 92);
    assert.equal(handoff.selectedLeads[0].isHotLead, true);
    assert.equal(handoff.selectedLeads[1].rank, 2);
    assert.equal(handoff.selectedLeads[1].qualificationScore, 89);
    assert.equal(handoff.selectedLeads[2].rank, 3);
    assert.equal(handoff.selectedLeads[2].qualificationScore, 86);

    // Verify metrics
    assert.equal(handoff.metrics.dailyTarget, 3);
    assert.equal(handoff.metrics.qualifiedPool, 5);
    assert.equal(handoff.metrics.eligible, 5);
    assert.equal(handoff.metrics.selected, 3);
    assert.equal(handoff.metrics.reserve, 2);
    assert.equal(handoff.metrics.selectionRate, 0.6);
  });
});
