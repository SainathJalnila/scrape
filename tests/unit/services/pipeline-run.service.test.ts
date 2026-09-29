import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { pipelineRunService, getRedisLockClient } from '../../../src/services/pipeline-run.service';
import { PipelineRunStatus, PipelineStage } from '../../../src/contracts/daily-pipeline-contract';

describe('P5.2: Pipeline Run & Concurrency Lock Management Unit Tests', () => {
  const TEST_TENANT_A = 'tenant_p52_test_alpha';
  const TEST_TENANT_B = 'tenant_p52_test_beta';
  const TEST_DATE = '2026-09-26';

  before(async () => {
    // Clean up test data
    await prisma.dailyPipelineRun.deleteMany({
      where: {
        tenantId: { in: [TEST_TENANT_A, TEST_TENANT_B] },
      },
    });
  });

  after(async () => {
    // Final cleanup
    await prisma.dailyPipelineRun.deleteMany({
      where: {
        tenantId: { in: [TEST_TENANT_A, TEST_TENANT_B] },
      },
    });
    const redis = getRedisLockClient();
    if (redis) {
      await redis.quit();
    }
    await prisma.$disconnect();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1: FIRST RUN ACQUISITION & CREATION
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — First run: Acquires lock, creates run, sets RUNNING', async () => {
    const runDate = `${TEST_DATE}-t1`;
    const lockKey = pipelineRunService.getLockKey(TEST_TENANT_A, runDate);

    // 1. Acquire lock
    const candidateId = await pipelineRunService.generatePipelineRunId(TEST_TENANT_A, runDate);
    const lockRes = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, candidateId);

    assert.equal(lockRes.acquired, true, 'Lock should be acquired for first run');
    assert.equal(lockRes.lockKey, lockKey);
    assert.ok(lockRes.lockValue, 'Lock token should be returned');

    // 2. Create run record
    const { run, context } = await pipelineRunService.createOrGetRun({
      tenantId: TEST_TENANT_A,
      runDate,
      target: 10,
      pipelineRunId: candidateId,
    });

    assert.equal(run.id, candidateId);
    assert.equal(run.tenantId, TEST_TENANT_A);
    assert.equal(run.target, 10);
    assert.equal(context.pipelineRunId, candidateId);
    assert.ok(run.lastHeartbeatAt, 'Initial heartbeat must be recorded');

    // 3. Mark running
    const updated = await pipelineRunService.markRunning(run.id);
    assert.equal(updated.status, PipelineRunStatus.RUNNING);

    // Cleanup lock
    await pipelineRunService.releaseLock(lockRes.lockKey, lockRes.lockValue!, lockRes.lockType);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: DUPLICATE TRIGGER PROTECTION
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Duplicate trigger: Rejects second run while first is active', async () => {
    const runDate = `${TEST_DATE}-t2`;
    const candidate1 = await pipelineRunService.generatePipelineRunId(TEST_TENANT_A, runDate);

    // Worker 1 acquires lock
    const lock1 = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, candidate1);
    assert.equal(lock1.acquired, true);

    // Worker 2 attempts same lock
    const candidate2 = `${candidate1}-dupe`;
    const lock2 = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, candidate2);

    assert.equal(lock2.acquired, false, 'Second trigger must be rejected');
    assert.equal(lock2.reason, 'LOCKED_BY_ANOTHER_WORKER');

    // Release lock
    await pipelineRunService.releaseLock(lock1.lockKey, lock1.lockValue!, lock1.lockType);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: TWO WORKERS CONCURRENCY (SIMULTANEOUS RACE)
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Two workers: Simultaneous acquisition guarantees exactly one winner', async () => {
    const runDate = `${TEST_DATE}-t3`;
    const workerARunId = `RUN-${runDate.replace(/-/g, '')}-W-A`;
    const workerBRunId = `RUN-${runDate.replace(/-/g, '')}-W-B`;

    // Fire both acquisitions concurrently
    const [resultA, resultB] = await Promise.all([
      pipelineRunService.acquireLock(TEST_TENANT_A, runDate, workerARunId),
      pipelineRunService.acquireLock(TEST_TENANT_A, runDate, workerBRunId),
    ]);

    const acquiredCount = (resultA.acquired ? 1 : 0) + (resultB.acquired ? 1 : 0);
    assert.equal(acquiredCount, 1, 'Exactly one worker must acquire the lock');

    const winningResult = resultA.acquired ? resultA : resultB;
    const losingResult = resultA.acquired ? resultB : resultA;

    assert.equal(winningResult.acquired, true);
    assert.equal(losingResult.acquired, false);

    // Clean up winner's lock
    await pipelineRunService.releaseLock(
      winningResult.lockKey,
      winningResult.lockValue!,
      winningResult.lockType
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: DIFFERENT TENANTS INDEPENDENCE
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Different tenants: Tenant A and Tenant B run concurrently without blocking', async () => {
    const runDate = `${TEST_DATE}-t4`;
    const runIdA = await pipelineRunService.generatePipelineRunId(TEST_TENANT_A, runDate);
    const runIdB = await pipelineRunService.generatePipelineRunId(TEST_TENANT_B, runDate);

    const lockA = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, runIdA);
    const lockB = await pipelineRunService.acquireLock(TEST_TENANT_B, runDate, runIdB);

    assert.equal(lockA.acquired, true, 'Tenant A must acquire lock');
    assert.equal(lockB.acquired, true, 'Tenant B must acquire lock concurrently');

    assert.notEqual(lockA.lockKey, lockB.lockKey, 'Lock keys must be tenant-isolated');

    await Promise.all([
      pipelineRunService.releaseLock(lockA.lockKey, lockA.lockValue!, lockA.lockType),
      pipelineRunService.releaseLock(lockB.lockKey, lockB.lockValue!, lockB.lockType),
    ]);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: COMPLETED RUN RELEASES LOCK
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Completed run: Releasing lock allows subsequent execution', async () => {
    const runDate = `${TEST_DATE}-t5`;
    const runId = await pipelineRunService.generatePipelineRunId(TEST_TENANT_A, runDate);

    const lock = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, runId);
    assert.equal(lock.acquired, true);

    // Simulate completion and release
    const released = await pipelineRunService.releaseLock(lock.lockKey, lock.lockValue!, lock.lockType);
    assert.equal(released, true);

    // Re-acquisition must succeed now
    const nextLock = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, `${runId}-next`);
    assert.equal(nextLock.acquired, true);

    await pipelineRunService.releaseLock(nextLock.lockKey, nextLock.lockValue!, nextLock.lockType);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: FAILED RUN RELEASES LOCK
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Failed run: Lock is safely released upon pipeline failure', async () => {
    const runDate = `${TEST_DATE}-t6`;
    const runId = await pipelineRunService.generatePipelineRunId(TEST_TENANT_A, runDate);

    const lock = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, runId);
    assert.equal(lock.acquired, true);

    // Simulate safe cleanup in finally block
    const released = await pipelineRunService.releaseLock(lock.lockKey, lock.lockValue!, lock.lockType);
    assert.equal(released, true, 'Lock should release on failure path');

    // Confirm key is unlocked
    const probe = await pipelineRunService.acquireLock(TEST_TENANT_A, runDate, `${runId}-retry`);
    assert.equal(probe.acquired, true);
    await pipelineRunService.releaseLock(probe.lockKey, probe.lockValue!, probe.lockType);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: WORKER CRASH & STALE RUN RECOVERY
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Worker crash: Detects stale run and performs safe recovery', async () => {
    const runDate = `${TEST_DATE}-t7`;
    const crashedRunId = `RUN-${runDate.replace(/-/g, '')}-CRASH`;

    // Create a run simulate crash 25 minutes ago
    const pastTime = new Date(Date.now() - 25 * 60 * 1000);
    await prisma.dailyPipelineRun.create({
      data: {
        id: crashedRunId,
        tenantId: TEST_TENANT_A,
        date: runDate,
        status: PipelineRunStatus.RUNNING,
        currentStage: PipelineStage.SCRAPING,
        target: 10,
        startedAt: pastTime,
        lastHeartbeatAt: pastTime, // 25 mins old (>15m threshold)
      },
    });

    // Detect stale run
    const staleResult = await pipelineRunService.detectStaleRun(TEST_TENANT_A, runDate, 15);
    assert.equal(staleResult.isStale, true);
    assert.ok(staleResult.run);
    assert.equal(staleResult.run.id, crashedRunId);

    // Perform safe recovery
    const recovery = await pipelineRunService.recoverStaleRun(crashedRunId, 'FAIL');
    assert.equal(recovery.recovered, true);
    assert.equal(recovery.status, PipelineRunStatus.FAILED);

    const dbRecord = await prisma.dailyPipelineRun.findUnique({
      where: { id: crashedRunId },
    });
    assert.equal(dbRecord?.status, PipelineRunStatus.FAILED);
    assert.ok(dbRecord?.error?.includes('Stale run recovered'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: DUPLICATE EVENT IDEMPOTENCY
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Duplicate event: Identical eventId creates only 1 pipeline run', async () => {
    const runDate = `${TEST_DATE}-t8`;
    const eventId = `evt_sched_${Date.now()}`;

    // First event trigger
    const firstResult = await pipelineRunService.createOrGetRun({
      tenantId: TEST_TENANT_A,
      runDate,
      target: 5,
      eventId,
    });
    assert.equal(firstResult.isExisting, false);

    // Second trigger with SAME eventId
    const secondResult = await pipelineRunService.createOrGetRun({
      tenantId: TEST_TENANT_A,
      runDate,
      target: 5,
      eventId,
    });

    assert.equal(secondResult.isExisting, true, 'Second trigger must return existing run');
    assert.equal(secondResult.run.id, firstResult.run.id, 'Run IDs must match');

    const totalRuns = await prisma.dailyPipelineRun.count({
      where: { tenantId: TEST_TENANT_A, date: runDate },
    });
    assert.equal(totalRuns, 1, 'Only one run record should exist for this event');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: TENANT ISOLATION ENFORCEMENT
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Tenant isolation: Rejects invalid or empty tenant IDs', () => {
    assert.throws(
      () => pipelineRunService.validateTenant(''),
      /Tenant validation failed/
    );
    assert.throws(
      () => pipelineRunService.validateTenant('   '),
      /Tenant validation failed/
    );
    assert.equal(pipelineRunService.validateTenant('valid-tenant'), 'valid-tenant');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: P5.3 CONTEXT HANDOFF
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — P5.3 handoff: PipelineContext is correctly formatted with all required fields', () => {
    const mockRun = {
      id: 'RUN-20260926-001',
      tenantId: TEST_TENANT_A,
      date: '2026-09-26',
      target: 10,
      userId: 42,
      campaignId: 'Campaign-Alpha',
      startedAt: new Date('2026-09-26T10:00:00Z'),
    };

    const context = pipelineRunService.buildPipelineContext(mockRun, {
      dryRun: true,
      testMode: true,
    });

    assert.equal(context.pipelineRunId, 'RUN-20260926-001');
    assert.equal(context.tenantId, TEST_TENANT_A);
    assert.equal(context.runDate, '2026-09-26');
    assert.equal(context.target, 10);
    assert.equal(context.userId, 42);
    assert.equal(context.campaignId, 'Campaign-Alpha');
    assert.equal(context.dryRun, true);
    assert.equal(context.testMode, true);
    assert.equal(context.lockKey, 'extractly:pipeline:tenant:tenant_p52_test_alpha:daily:2026-09-26');
    assert.ok(context.startedAt);
  });
});
