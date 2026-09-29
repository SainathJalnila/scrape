import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { automatedDiscoveryService } from '../../../src/services/automated-discovery.service';
import { pipelineRunService } from '../../../src/services/pipeline-run.service';
import { PipelineContext } from '../../../src/contracts/daily-pipeline-contract';
import { TenantSourceConfig } from '../../../src/contracts/automated-discovery-contract';

describe('P5.3: Automated Discovery & Scraping Unit Tests', () => {
  const TENANT_A = 'tenant_p53_test_alpha';
  const TENANT_B = 'tenant_p53_test_beta';
  const TEST_DATE = '2026-09-27';
  let testUserId: number = 1;

  before(async () => {
    // Ensure test user exists in DB
    const user = await prisma.user.findFirst();
    if (user) {
      testUserId = user.id;
    }

    // Clean up any old test data
    await prisma.dailyPipelineRun.deleteMany({
      where: { tenantId: { in: [TENANT_A, TENANT_B] } },
    });
    await prisma.scrapeJob.deleteMany({
      where: { id: { startsWith: 'RUN-P53' } },
    });
    await prisma.business.deleteMany({
      where: { jobId: { startsWith: 'RUN-P53' } },
    });
  });

  after(async () => {
    // Cleanup test data
    await prisma.dailyPipelineRun.deleteMany({
      where: { tenantId: { in: [TENANT_A, TENANT_B] } },
    });
    await prisma.scrapeJob.deleteMany({
      where: { id: { startsWith: 'RUN-P53' } },
    });
    await prisma.business.deleteMany({
      where: { jobId: { startsWith: 'RUN-P53' } },
    });
    automatedDiscoveryService.resetTenantSources();
    await prisma.$disconnect();
  });

  beforeEach(() => {
    automatedDiscoveryService.resetTenantSources();
  });

  // Helper to create test context
  function makeContext(runSuffix: string, target = 10, tenant = TENANT_A): PipelineContext {
    return {
      pipelineRunId: `RUN-P53-${runSuffix}-${Date.now()}`,
      tenantId: tenant,
      runDate: TEST_DATE,
      target,
      userId: testUserId,
      startedAt: new Date().toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1: SINGLE SOURCE (25 DISCOVERED, 25 STORED)
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Single source: 1 source discovers and stores 25 records', async () => {
    const ctx = makeContext('T1');

    // Register 1 source with 25 records
    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'single-source',
        name: 'Single Test Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxRecords: 25,
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
      category: 'restaurant',
      location: 'Pune',
    });

    assert.equal(result.sourcesTotal, 1, 'Should have 1 source');
    assert.equal(result.sourcesSuccessful, 1, 'Should have 1 successful source');
    assert.equal(result.sourcesFailed, 0, 'Should have 0 failed sources');
    assert.equal(result.recordsDiscovered, 25, 'Should discover 25 records');
    assert.equal(result.recordsStored, 25, 'Should store 25 records in DB');
    assert.equal(result.status, 'DISCOVERY_COMPLETED');
    assert.equal(result.handoffTo, 'P5.4_DEDUPLICATION');

    // Verify DB records
    const inDb = await prisma.business.findMany({
      where: { jobId: `${ctx.pipelineRunId}_single_source` },
    });
    assert.equal(inDb.length, 25, 'Database should contain exactly 25 businesses');
    assert.equal(inDb[0].lifecycleStatus, 'DISCOVERED');
    assert.equal(inDb[0].pipelineStage, 'BUSINESS');
    assert.equal(inDb[0].status, 'POTENTIAL');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: MULTIPLE SOURCES (25 + 30 + 20 = 75 DISCOVERED)
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Multiple sources: 25 + 30 + 20 results in 75 discovered records', async () => {
    const ctx = makeContext('T2');

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'source-alpha',
        name: 'Source Alpha',
        type: 'test',
        enabled: true,
        priority: 1,
        maxRecords: 25,
      },
      {
        sourceId: 'source-beta',
        name: 'Source Beta',
        type: 'test',
        enabled: true,
        priority: 2,
        maxRecords: 30,
      },
      {
        sourceId: 'source-gamma',
        name: 'Source Gamma',
        type: 'test',
        enabled: true,
        priority: 3,
        maxRecords: 20,
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
      category: 'hotel',
      location: 'Mumbai',
    });

    assert.equal(result.sourcesTotal, 3);
    assert.equal(result.sourcesSuccessful, 3);
    assert.equal(result.sourcesFailed, 0);
    assert.equal(result.recordsDiscovered, 75, 'Should discover 25 + 30 + 20 = 75');
    assert.equal(result.recordsStored, 75, 'Should store 75 records in DB');
    assert.equal(result.status, 'DISCOVERY_COMPLETED');
    assert.equal(result.sourceSummaries.length, 3);
    assert.equal(result.sourceSummaries[0].recordsStored, 25);
    assert.equal(result.sourceSummaries[1].recordsStored, 30);
    assert.equal(result.sourceSummaries[2].recordsStored, 20);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: SOURCE FAILURE (A SUCCESS, B FAILURE, C SUCCESS)
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Source failure: A and C succeed, B fails; pipeline proceeds with PARTIAL', async () => {
    const ctx = makeContext('T3');

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'source-a',
        name: 'Source A',
        type: 'test',
        enabled: true,
        priority: 1,
        maxRecords: 10,
      },
      {
        sourceId: 'source-b',
        name: 'Source B',
        type: 'custom',
        enabled: true,
        priority: 2,
        maxRetries: 1,
        customRunner: async () => {
          throw new Error('Connection refused by remote host (503 Service Unavailable)');
        },
      },
      {
        sourceId: 'source-c',
        name: 'Source C',
        type: 'test',
        enabled: true,
        priority: 3,
        maxRecords: 15,
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(result.sourcesTotal, 3);
    assert.equal(result.sourcesSuccessful, 2, 'Sources A and C succeeded');
    assert.equal(result.sourcesFailed, 1, 'Source B recorded as failed');
    assert.equal(result.recordsDiscovered, 25, '10 from A + 15 from C = 25');
    assert.equal(result.status, 'DISCOVERY_PARTIAL');

    const sourceB = result.sourceSummaries.find((s) => s.sourceId === 'source-b');
    assert.ok(sourceB);
    assert.equal(sourceB.status, 'FAILED');
    assert.ok(sourceB.error?.includes('503 Service Unavailable'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: RETRY (FAILS ONCE, SUCCEEDS ON RETRY)
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Retry: Source fails on first attempt and succeeds on retry', async () => {
    const ctx = makeContext('T4');
    let callCount = 0;

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'flaky-source',
        name: 'Flaky Source',
        type: 'custom',
        enabled: true,
        priority: 1,
        maxRetries: 2,
        customRunner: async (params) => {
          callCount++;
          if (callCount === 1) {
            throw new Error('Temporary gateway timeout (504)');
          }
          // Succeed on second attempt
          const testBiz = [
            {
              name: 'Resilient Cafe',
              phone: '+919822998877',
              source: 'flaky-source',
              sourceUrl: 'https://cafe.example.com',
            },
          ];
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            params.jobId,
            testBiz,
            params.userId,
            params.location,
            params.category
          );
          return { discovered: 1, stored: ids.length, businessIds: ids };
        },
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(callCount, 2, 'Should have retried once and succeeded');
    assert.equal(result.sourcesSuccessful, 1);
    assert.equal(result.recordsStored, 1);
    assert.equal(result.status, 'DISCOVERY_COMPLETED');
    assert.equal(result.sourceSummaries[0].retryCount, 1, 'Should report 1 retry occurred');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: ZERO RESULTS (NO_DATA STATUS)
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Zero results: Produces NO_DATA status without fabricating leads', async () => {
    const ctx = makeContext('T5', 10);

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'empty-source',
        name: 'Empty Source',
        type: 'custom',
        enabled: true,
        priority: 1,
        customRunner: async () => {
          return { discovered: 0, stored: 0, businessIds: [] };
        },
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(result.sourcesSuccessful, 0);
    assert.equal(result.recordsDiscovered, 0, 'Must not fabricate fake leads');
    assert.equal(result.recordsStored, 0);
    assert.equal(result.status, 'NO_DATA');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: TIMEOUT (PROPER LOGGING AND ISOLATED HANDLING)
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Timeout: Source exceeding timeout is marked TIMEOUT without halting other sources', async () => {
    const ctx = makeContext('T6');

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'slow-source',
        name: 'Slow Hanging Source',
        type: 'custom',
        enabled: true,
        priority: 1,
        timeoutMs: 150, // 150ms timeout
        maxRetries: 0,
        customRunner: async () => {
          await new Promise((r) => setTimeout(r, 600)); // Sleep 600ms
          return { discovered: 10, stored: 10, businessIds: [999] };
        },
      },
      {
        sourceId: 'fast-source',
        name: 'Fast Source',
        type: 'test',
        enabled: true,
        priority: 2,
        maxRecords: 5,
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(result.sourcesTotal, 2);
    assert.equal(result.sourcesSuccessful, 1, 'Fast source succeeded');
    assert.equal(result.sourcesFailed, 1, 'Slow source timed out');
    assert.equal(result.recordsStored, 5);

    const slowSummary = result.sourceSummaries.find((s) => s.sourceId === 'slow-source');
    assert.ok(slowSummary);
    assert.equal(slowSummary.status, 'TIMEOUT');
    assert.ok(slowSummary.error?.includes('SCRAPER_TIMEOUT'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Tenant isolation: Tenant A cannot see Tenant B sources; tenant validation enforced', async () => {
    // Register private source for Tenant A
    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'tenant-a-private',
        name: 'Tenant A Source',
        type: 'test',
        enabled: true,
        priority: 1,
        tenantId: TENANT_A,
      },
    ]);

    // Register private source for Tenant B
    automatedDiscoveryService.setTenantSources(TENANT_B, [
      {
        sourceId: 'tenant-b-private',
        name: 'Tenant B Source',
        type: 'test',
        enabled: true,
        priority: 1,
        tenantId: TENANT_B,
      },
    ]);

    const sourcesForA = await automatedDiscoveryService.loadTenantSources(TENANT_A);
    const sourcesForB = await automatedDiscoveryService.loadTenantSources(TENANT_B);

    assert.equal(sourcesForA.length, 1);
    assert.equal(sourcesForA[0].sourceId, 'tenant-a-private');

    assert.equal(sourcesForB.length, 1);
    assert.equal(sourcesForB[0].sourceId, 'tenant-b-private');

    // Attempting with invalid or empty tenant must throw
    await assert.rejects(async () => {
      await automatedDiscoveryService.loadTenantSources('');
    }, /Tenant validation failed/);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: DUPLICATE WORKER / IDEMPOTENCY
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Duplicate worker: Executing identical scrape job twice produces no duplicate records', async () => {
    const ctx = makeContext('T8');

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'idempotent-source',
        name: 'Idempotent Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxRecords: 10,
      },
    ]);

    // First execution
    const run1 = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });
    assert.equal(run1.recordsStored, 10);

    const countAfterRun1 = await prisma.business.count({
      where: { jobId: `${ctx.pipelineRunId}_idempotent_source` },
    });
    assert.equal(countAfterRun1, 10);

    // Second execution with identical pipelineRunId and source
    const run2 = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });
    assert.equal(run2.recordsStored, 10);

    const countAfterRun2 = await prisma.business.count({
      where: { jobId: `${ctx.pipelineRunId}_idempotent_source` },
    });
    assert.equal(countAfterRun2, 10, 'No duplicate businesses should be inserted into DB');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: WORKER RESTART / SAFE RECOVERY
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Worker restart: Safely recognizes existing scrape job state and recovers businesses', async () => {
    const ctx = makeContext('T9');
    const jobId = `${ctx.pipelineRunId}_restarted_source`;

    // Simulate pre-existing completed scrape job in database
    await prisma.scrapeJob.upsert({
      where: { id: jobId },
      update: { status: 'done', saved: 5, total: 5 },
      create: { id: jobId, userId: testUserId, status: 'done', saved: 5, total: 5 },
    });

    // Seed 5 businesses associated with this job
    await automatedDiscoveryService.persistRawBusinesses(
      jobId,
      Array.from({ length: 5 }).map((_, i) => ({
        name: `Pre-existing Business ${i + 1}`,
        phone: `+91999900000${i}`,
        source: 'restarted-source',
        sourceUrl: `https://restarted.example.com/${i}`,
      })),
      testUserId,
      'Pune',
      'clinic'
    );

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'restarted-source',
        name: 'Restarted Source',
        type: 'test',
        enabled: true,
        priority: 1,
      },
    ]);

    const result = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(result.recordsDiscovered, 5);
    assert.equal(result.recordsStored, 5);
    assert.equal(result.status, 'DISCOVERY_COMPLETED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: P5.4 HANDOFF
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — P5.4 handoff: Produces valid DiscoveryHandoffPayload with exact context and IDs', async () => {
    const ctx = makeContext('T10', 15);

    automatedDiscoveryService.setTenantSources(TENANT_A, [
      {
        sourceId: 'handoff-source',
        name: 'Handoff Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxRecords: 15,
      },
    ]);

    const payload = await automatedDiscoveryService.executeDiscoveryPipeline(ctx, {
      testMode: true,
    });

    assert.equal(payload.pipelineRunId, ctx.pipelineRunId);
    assert.equal(payload.tenantId, ctx.tenantId);
    assert.equal(payload.runDate, ctx.runDate);
    assert.equal(payload.target, 15);
    assert.equal(payload.recordsDiscovered, 15);
    assert.equal(payload.recordsStored, 15);
    assert.equal(payload.scrapedBusinessIds.length, 15);
    assert.equal(payload.handoffTo, 'P5.4_DEDUPLICATION');
    assert.ok(payload.timestamp, 'Timestamp must be included');
    assert.ok(Array.isArray(payload.sourceSummaries));
  });
});
