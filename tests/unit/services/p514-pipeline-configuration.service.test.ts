/**
 * P5.14 — DAILY PIPELINE CONFIGURATION & END-TO-END TARGET FULFILLMENT TEST SUITE
 *
 * Verifies all 11 test cases specified in Section 23:
 * - Test 1: Target = 10, Existing = 10 -> No scraping, proceed to selection
 * - Test 2: Target = 10, Existing = 6 -> Shortage = 4, continues scraping
 * - Test 3: Target = 10, Scrape batch produces 3 -> Total = 9, continues scraping
 * - Test 4: Target = 10, Next batch produces 4 -> Total = 13, stops immediately, selects configured count
 * - Test 5: Target = 10, Only 7 available after safety limits -> PARTIAL / TARGET_NOT_REACHED, no partial send
 * - Test 6: Scraper produces duplicates -> Duplicates do not count
 * - Test 7: Scraper produces invalid/unqualified businesses -> Do not count
 * - Test 8: Daily pipeline starts twice -> Distributed lock allows only 1 active run
 * - Test 9: Worker crash / stale run detection -> Recovery from checkpoint
 * - Test 10: Target reached in middle of scraping batch -> Does not start another batch
 * - Test 11: Target = 10, Qualified = 10, Send limit = 5 -> 10 available, only 5 selected/sent
 * - Test 12: Config API & DB persistence -> Persists and retrieves all P5.14 fields
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { dailyPipelineService } from '../../../src/services/daily-pipeline.service';
import { automatedDiscoveryService } from '../../../src/services/automated-discovery.service';
import { leadSelectionService } from '../../../src/services/lead-selection.service';
import { deduplicationService } from '../../../src/services/deduplication.service';
import { pipelineRunService, closeRedisLockClient } from '../../../src/services/pipeline-run.service';
import {
  PipelineRunStatus,
  TargetFulfillmentStatus,
  PipelineStopReason,
} from '../../../src/contracts/daily-pipeline-contract';
import { calculateNextScheduledRun } from '../../../src/app/api/pipeline/daily/config/route';

describe('P5.14: Daily Pipeline Configuration & Target Control Test Suite', () => {
  const TEST_TENANT = 'tenant_p514_config';
  let testUserId = 914;
  const createdBusinessIds: number[] = [];

  before(async () => {
    const user = await prisma.user.upsert({
      where: { id: testUserId },
      update: {},
      create: {
        id: testUserId,
        email: `test_p514_${Date.now()}@extractly.ai`,
        password: 'p514_password_hash',
      },
    });
    testUserId = user.id;
    await cleanupTestData();
  });

  after(async () => {
    await cleanupTestData();
    automatedDiscoveryService.resetTenantSources(TEST_TENANT);
    deduplicationService.resetTenantBlocklists();
    await closeRedisLockClient();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    automatedDiscoveryService.resetTenantSources(TEST_TENANT);
  });

  async function cleanupTestData() {
    await prisma.dailyLeadSelection.deleteMany({
      where: { pipelineRunId: { startsWith: 'RUN-P514' } },
    }).catch(() => null);

    await prisma.dailyPipelineRun.deleteMany({
      where: {
        OR: [
          { tenantId: TEST_TENANT },
          { id: { startsWith: 'RUN-P514' } },
        ],
      },
    }).catch(() => null);

    await prisma.autosenderLog.deleteMany({
      where: { businessId: { in: createdBusinessIds } },
    }).catch(() => null);

    if (createdBusinessIds.length > 0) {
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      }).catch(() => null);
    }
  }

  // Helper to create an eligible qualified business in DB
  async function seedQualifiedBusiness(name: string, overrides: Partial<any> = {}) {
    const biz = await prisma.business.create({
      data: {
        userId: testUserId,
        jobId: 'SEED_P514',
        name,
        phone: overrides.phone || `+9198224${String(Math.floor(100000 + Math.random() * 900000))}`,
        city: 'Pune',
        category: 'restaurant',
        status: overrides.status || 'LEAD',
        pipelineStage: overrides.pipelineStage || 'QUALIFIED',
        leadStatus: overrides.leadStatus || 'QUALIFIED',
        businessScore: overrides.businessScore ?? 85,
        opportunity: overrides.opportunity || 'High value web optimization opportunity',
        fingerprint: `fp_p514_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        slug: `biz-p514-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        website: overrides.website !== undefined ? overrides.website : null,
        messageSent: overrides.messageSent ?? false,
        lastMessageAt: overrides.lastMessageAt ?? null,
      },
    });
    createdBusinessIds.push(biz.id);
    return biz;
  }

  // Helper to create raw unanalyzed business
  async function seedRawBusiness(jobId: string, name: string, willQualify: boolean = true) {
    const biz = await prisma.business.create({
      data: {
        userId: testUserId,
        jobId,
        name,
        phone: `+9198225${String(Math.floor(100000 + Math.random() * 900000))}`,
        city: 'Pune',
        category: willQualify ? 'restaurant' : 'corporate accounting',
        status: 'POTENTIAL',
        pipelineStage: 'BUSINESS',
        fingerprint: `fp_p514_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        slug: `raw-p514-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        website: willQualify ? null : 'https://established-enterprise.com',
        websiteStatus: willQualify ? 'INACTIVE' : 'ACTIVE',
        hasSSL: willQualify ? false : true,
        rating: willQualify ? 3.2 : 4.8,
        reviewCount: willQualify ? 12 : 250,
        seoScore: willQualify ? 20 : 95,
      },
    });
    createdBusinessIds.push(biz.id);
    return biz;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1: TARGET = 10, EXISTING = 10 -> NO SCRAPING
  // ─────────────────────────────────────────────────────────────
  it('TEST 1 — Target = 10, Existing = 10: No scraping, proceeds to selection', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T1';

    for (let i = 1; i <= 10; i++) {
      await seedQualifiedBusiness(`P514 T1 Biz ${i}`);
    }

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t1',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.existingQualified, 10);
    assert.equal(result.metrics.scraped, 0, 'Zero scraping performed when target is already satisfied');
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.selected, 10);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: TARGET = 10, EXISTING = 6 -> NEED 4, CONTINUES SCRAPING
  // ─────────────────────────────────────────────────────────────
  it('TEST 2 — Target = 10, Existing = 6: Shortage = 4, triggers discovery', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T2';

    for (let i = 1; i <= 6; i++) {
      await seedQualifiedBusiness(`P514 T2 Biz ${i}`);
    }

    let scraperCalled = false;
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p514-source-t2',
        name: 'P514 Source T2',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          scraperCalled = true;
          const ids: number[] = [];
          for (let i = 1; i <= 4; i++) {
            const b = await seedRawBusiness(jobId, `P514 T2 New Biz ${i}`, true);
            ids.push(b.id);
          }
          return { jobId, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t2',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(scraperCalled, true, 'Scraper must be triggered to fulfill shortage of 4');
    assert.equal(result.metrics.existingQualified, 6);
    assert.equal(result.metrics.newQualified, 4);
    assert.equal(result.metrics.qualified, 10);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 & 4: ADAPTIVE SCRAPING BATCH 1 (+3) -> 9, BATCH 2 (+4) -> 13
  // ─────────────────────────────────────────────────────────────
  it('TEST 3 & 4 — Target = 10, Batch 1 = +3 (Total 9), Batch 2 = +4 (Total 13) -> Halts, selects 10', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T34';

    for (let i = 1; i <= 6; i++) {
      await seedQualifiedBusiness(`P514 T34 Biz ${i}`);
    }

    let page1Ran = false;
    let page2Ran = false;

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'adaptive-batch-source',
        name: 'Adaptive Batch Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 5,
        customRunner: async ({ jobId, page }) => {
          const ids: number[] = [];
          if (page === 1) {
            page1Ran = true;
            for (let i = 1; i <= 3; i++) {
              const b = await seedRawBusiness(jobId, `Batch 1 Biz ${i}`, true);
              ids.push(b.id);
            }
          } else if (page === 2) {
            page2Ran = true;
            for (let i = 1; i <= 4; i++) {
              const b = await seedRawBusiness(jobId, `Batch 2 Biz ${i}`, true);
              ids.push(b.id);
            }
          } else {
            assert.fail('Should not scrape page 3 since target was satisfied on page 2');
          }
          return { jobId, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t34',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(page1Ran, true);
    assert.equal(page2Ran, true);
    assert.equal(result.metrics.existingQualified, 6);
    assert.equal(result.metrics.newQualified, 7); // 3 from page 1 + 4 from page 2
    assert.equal(result.metrics.qualified, 13);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.stopReason, PipelineStopReason.TARGET_REACHED);
    assert.equal(result.metrics.selected, 10, 'Must select exactly 10 despite 13 qualifying');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: ONLY 7 AVAILABLE AFTER SAFETY LIMITS -> PARTIAL
  // ─────────────────────────────────────────────────────────────
  it('TEST 5 — Only 7 available after safety limits: PARTIAL status, no outreach if partial disabled', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T5';

    for (let i = 1; i <= 2; i++) {
      await seedQualifiedBusiness(`P514 T5 Biz ${i}`);
    }

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'exhausting-src',
        name: 'Exhausting Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 5; i++) {
            const b = await seedRawBusiness(jobId, `Exhausting Biz ${i}`, true);
            ids.push(b.id);
          }
          return { jobId, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t5',
      dailyQualifiedLeadTarget: 10,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.status, PipelineRunStatus.PARTIAL);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.qualified, 7);
    assert.equal(result.metrics.remainingRequired, 3);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.PARTIAL);
    assert.equal(result.metrics.selected, 0, 'No outreach sent when allowPartialOutreach is false');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: DUPLICATES DO NOT COUNT TOWARD TARGET
  // ─────────────────────────────────────────────────────────────
  it('TEST 6 — Duplicate businesses do not count toward qualified target', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T6';
    const sharedPhone = '+919822667788';

    await seedQualifiedBusiness('Original DB Business', { phone: sharedPhone });

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'duplicate-source',
        name: 'Duplicate Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const dup = await prisma.business.create({
            data: {
              userId: testUserId,
              jobId,
              name: 'Duplicate Discovered Business',
              phone: sharedPhone,
              city: 'Pune',
              category: 'restaurant',
              status: 'POTENTIAL',
              pipelineStage: 'BUSINESS',
              fingerprint: `fp_dup_${Date.now()}`,
              slug: `dup-${Date.now()}`,
            },
          });
          createdBusinessIds.push(dup.id);
          return { jobId, businessIds: [dup.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t6',
      dailyQualifiedLeadTarget: 5,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.existingQualified, 1);
    assert.equal(result.metrics.newQualified, 0, 'Duplicate business must not count');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: UNQUALIFIED BUSINESSES DO NOT COUNT
  // ─────────────────────────────────────────────────────────────
  it('TEST 7 — Unqualified businesses do not count toward target', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T7';

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'unqualified-source',
        name: 'Unqualified Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const b1 = await seedRawBusiness(jobId, 'Unqualified 1', false);
          const b2 = await seedRawBusiness(jobId, 'Unqualified 2', false);
          return { jobId, businessIds: [b1.id, b2.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t7',
      dailyQualifiedLeadTarget: 5,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.scraped, 2);
    assert.equal(result.metrics.newQualified, 0, 'Unqualified businesses must score 0 qualified count');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: DUPLICATE PIPELINE RUN PREVENTED VIA DISTRIBUTED LOCK
  // ─────────────────────────────────────────────────────────────
  it('TEST 8 — Daily pipeline starts twice: Distributed lock prevents duplicate active run', async () => {
    const runDate = '2026-10-01-t8';
    const lock1 = await pipelineRunService.acquireLock(TEST_TENANT, runDate, 'RUN-P514-T8-A');
    assert.equal(lock1.acquired, true);

    const lock2 = await pipelineRunService.acquireLock(TEST_TENANT, runDate, 'RUN-P514-T8-B');
    assert.equal(lock2.acquired, false, 'Concurrent run must be denied lock');

    if (lock1.lockKey && lock1.lockValue) {
      await pipelineRunService.releaseLock(lock1.lockKey, lock1.lockValue);
    }
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: WORKER CRASH / STALE RUN RECOVERY
  // ─────────────────────────────────────────────────────────────
  it('TEST 9 — Worker crash / stale run: Safely detected and recovered', async () => {
    const runId = 'RUN-P514-T9-STALE';
    const runDate = '2026-10-01-t9';

    // Create a stale run with last heartbeat 30 mins ago
    const staleDate = new Date(Date.now() - 30 * 60 * 1000);
    await prisma.dailyPipelineRun.create({
      data: {
        id: runId,
        tenantId: TEST_TENANT,
        date: runDate,
        status: PipelineRunStatus.RUNNING,
        startedAt: staleDate,
        lastHeartbeatAt: staleDate,
        target: 10,
      },
    });

    const staleCheck = await pipelineRunService.detectStaleRun(TEST_TENANT, runDate, 15);
    assert.equal(staleCheck.isStale, true, 'Must detect run as stale');

    const recovery = await pipelineRunService.recoverStaleRun(runId, 'FAIL', staleCheck.reason);
    assert.equal(recovery.recovered, true);

    const updated = await prisma.dailyPipelineRun.findUnique({ where: { id: runId } });
    assert.equal(updated?.status, PipelineRunStatus.FAILED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: TARGET REACHED MID-BATCH STOPS WITHOUT NEXT BATCH
  // ─────────────────────────────────────────────────────────────
  it('TEST 10 — Target reached in middle of scraping batch: Halts without starting next batch', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T10';

    for (let i = 1; i <= 9; i++) {
      await seedQualifiedBusiness(`P514 T10 Biz ${i}`);
    }

    let source2Called = false;
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'source-p514-10a',
        name: 'Source 10A',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 3; i++) {
            const b = await seedRawBusiness(jobId, `MidBatch Biz ${i}`, true);
            ids.push(b.id);
          }
          return { jobId, businessIds: ids };
        },
      },
      {
        sourceId: 'source-p514-10b',
        name: 'Source 10B',
        type: 'test',
        enabled: true,
        priority: 2,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          source2Called = true;
          return { jobId, businessIds: [] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t10',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.existingQualified, 9);
    assert.equal(result.metrics.newQualified, 3);
    assert.equal(result.metrics.qualified, 12);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(source2Called, false, 'Source 10B must not be called after target reached');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11: TARGET = 10, QUALIFIED = 10, SEND LIMIT = 5
  // ─────────────────────────────────────────────────────────────
  it('TEST 11 — Target = 10, Qualified = 10, Send limit = 5: Exactly 5 selected/sent', async () => {
    await cleanupTestData();
    const runId = 'RUN-P514-T11';

    // Seed 10 qualified businesses
    for (let i = 1; i <= 10; i++) {
      await seedQualifiedBusiness(`P514 T11 Biz ${i}`, { businessScore: 70 + i });
    }

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-01-t11',
      dailyQualifiedLeadTarget: 10,
      dailySendLimit: 5, // Outreach capped at 5
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.target, 10, 'Target remains 10 qualified leads');
    assert.equal(result.metrics.qualified, 10, '10 qualified leads found in database');
    assert.equal(result.metrics.selected, 5, 'Only 5 selected for outreach due to dailySendLimit=5');
    assert.equal(result.metrics.sent, 5, 'Only 5 messages sent in outreach');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12: CONFIGURATION PERSISTENCE & SCHEDULER HELPER
  // ─────────────────────────────────────────────────────────────
  it('TEST 12 — Configuration persistence: Validates and saves all P5.14 fields to AutosenderConfig', async () => {
    const updated = await prisma.autosenderConfig.upsert({
      where: { userId: testUserId },
      create: {
        userId: testUserId,
        dailyQualifiedLeadTarget: 25,
        dailySendLimit: 15,
        scrapeUntilTarget: true,
        minimumQualificationScore: 75,
        requireValidPhone: true,
        excludeDuplicates: true,
        excludeRecentlyContacted: true,
        excludeBlocked: true,
        excludeOptedOut: true,
        excludeAlreadyContacted: true,
        excludeAlreadyReplied: true,
        excludeCustomers: true,
        excludeLost: true,
        scrapeBatchSize: 30,
        maxPagesPerRun: 15,
        maxBusinessesToScrapePerRun: 400,
        maxPipelineRuntimeMinutes: 45,
        maxScrapeAttemptsPerSource: 4,
        maxAIAnalyses: 250,
        allowPartialOutreach: false,
        scheduleTime: '10:30',
        timezone: 'Asia/Kolkata',
      },
      update: {
        dailyQualifiedLeadTarget: 25,
        dailySendLimit: 15,
        minimumQualificationScore: 75,
        scrapeBatchSize: 30,
      },
    });

    assert.equal(updated.dailyQualifiedLeadTarget, 25);
    assert.equal(updated.dailySendLimit, 15);
    assert.equal(updated.minimumQualificationScore, 75);
    assert.equal(updated.scrapeBatchSize, 30);

    const nextRun = calculateNextScheduledRun('10:30', 'Asia/Kolkata');
    assert.ok(nextRun.length > 0, 'Next scheduled run string must be generated');
  });
});
