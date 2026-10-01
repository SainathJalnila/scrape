/**
 * P5.13 — QUALIFIED LEAD TARGET FULFILLMENT & ADAPTIVE SCRAPING TEST SUITE
 *
 * Verifies all 12 test cases specified in Section 49:
 * - Test 1: Already enough leads in DB (target=10, existing=12 -> 0 scraped, 10 selected)
 * - Test 2: Need more leads (target=10, existing=4, batch 1=+3, batch 2=+5 -> stops at 12, selects 10)
 * - Test 3: Exactly target (target=10, existing=6, new=4 -> exactly 10, TARGET_REACHED)
 * - Test 4: Insufficient supply / sources exhausted (target=10, existing=2, all sources return 5 -> total 7, PARTIAL, shortage 3; verify allowPartialOutreach=false halts, allowPartialOutreach=true selects 7)
 * - Test 5: Maximum runtime reached (halts with MAX_RUNTIME_REACHED)
 * - Test 6: Maximum pages reached (halts with MAX_PAGES_REACHED)
 * - Test 7: Duplicate businesses do not count toward qualified
 * - Test 8: Recently contacted leads excluded from campaign eligibility
 * - Test 9: Unqualified businesses do not count toward target
 * - Test 10: Target reached mid-batch stops immediately without overscraping
 * - Test 11: Worker restart / idempotency safe
 * - Test 12: Duplicate cron trigger lock protection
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
  PipelineStage,
  TargetFulfillmentStatus,
  PipelineStopReason,
} from '../../../src/contracts/daily-pipeline-contract';

describe('P5.13: Qualified Lead Target Fulfillment & Adaptive Scraping Unit & Integration Tests', () => {
  const TEST_TENANT = 'tenant_p513_fulfillment';
  let testUserId = 1;
  const createdBusinessIds: number[] = [];
  const createdRunIds: string[] = [];

  before(async () => {
    // 1. Ensure test user exists
    const user = await prisma.user.upsert({
      where: { id: 913 },
      update: {},
      create: {
        id: 913,
        email: `test_p513_${Date.now()}@extractly.ai`,
        password: 'p513_password_hash',
      },
    });
    testUserId = user.id;

    // 2. Clean up previous test artifacts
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
      where: { pipelineRunId: { startsWith: 'RUN-P513' } },
    }).catch(() => null);

    await prisma.dailyPipelineRun.deleteMany({
      where: {
        OR: [
          { tenantId: TEST_TENANT },
          { id: { startsWith: 'RUN-P513' } },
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
        jobId: 'SEED_P513',
        name,
        phone: overrides.phone || `+9198221${String(Math.floor(100000 + Math.random() * 900000))}`,
        city: 'Pune',
        category: 'restaurant',
        status: overrides.status || 'LEAD',
        pipelineStage: overrides.pipelineStage || 'QUALIFIED',
        leadStatus: overrides.leadStatus || 'QUALIFIED',
        businessScore: overrides.businessScore ?? 85,
        opportunity: overrides.opportunity || 'High potential web design client',
        fingerprint: `fp_p513_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        slug: `biz-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        website: overrides.website !== undefined ? overrides.website : null,
        messageSent: overrides.messageSent ?? false,
        lastMessageAt: overrides.lastMessageAt ?? null,
      },
    });
    createdBusinessIds.push(biz.id);
    return biz;
  }

  // Helper to create raw unanalyzed business that will qualify via deterministic rules
  async function seedRawBusiness(jobId: string, name: string, willQualify: boolean = true) {
    const biz = await prisma.business.create({
      data: {
        userId: testUserId,
        jobId,
        name,
        phone: `+9198222${String(Math.floor(100000 + Math.random() * 900000))}`,
        city: 'Pune',
        category: willQualify ? 'restaurant' : 'corporate accounting',
        status: 'POTENTIAL',
        pipelineStage: 'BUSINESS',
        fingerprint: `fp_p513_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        slug: `raw-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        // If willQualify is true: no website + 3.2 rating qualifies under heuristic analysis
        // If willQualify is false: established active website + SSL + 4.8 rating + 250 reviews + 95 SEO -> 0 opportunities -> NOT_QUALIFIED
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
  // TEST 1: ALREADY ENOUGH QUALIFIED LEADS
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Already enough: Target=10, Existing=12 -> 0 scraped, selects 10, proceed to outreach', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T1';
    createdRunIds.push(runId);

    // Seed 12 existing eligible qualified leads
    for (let i = 1; i <= 12; i++) {
      await seedQualifiedBusiness(`P513 Existing Biz ${i}`, { businessScore: 70 + i });
    }

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t1',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.existingQualified, 12);
    assert.equal(result.metrics.remainingRequired, 0);
    assert.equal(result.metrics.scraped, 0, 'Should perform ZERO unnecessary scraping when target is already met');
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.stopReason, PipelineStopReason.TARGET_REACHED);
    assert.equal(result.metrics.selected, 10, 'Should select exactly 10 leads from the 12 available');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: NEED MORE LEADS (ADAPTIVE SCRAPING BATCHES)
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Need more: Target=10, Existing=4, Batch 1=+3, Batch 2=+5 -> stops at 12, selects 10', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T2';
    createdRunIds.push(runId);

    // Seed 4 existing qualified leads
    for (let i = 1; i <= 4; i++) {
      await seedQualifiedBusiness(`P513 Existing T2 Biz ${i}`, { businessScore: 80 + i });
    }

    // Configure a test source with pagination:
    // Page 1 yields 3 qualifying businesses
    // Page 2 yields 5 qualifying businesses
    let page1Called = false;
    let page2Called = false;

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'adaptive-source-1',
        name: 'Adaptive Multi-page Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 5,
        customRunner: async ({ jobId, page }) => {
          const ids: number[] = [];
          if (page === 1) {
            page1Called = true;
            for (let i = 1; i <= 3; i++) {
              const b = await seedRawBusiness(jobId, `Adaptive P1 Biz ${i}`, true);
              ids.push(b.id);
            }
          } else if (page === 2) {
            page2Called = true;
            for (let i = 1; i <= 5; i++) {
              const b = await seedRawBusiness(jobId, `Adaptive P2 Biz ${i}`, true);
              ids.push(b.id);
            }
          } else {
            // Should not be called because target is fulfilled on page 2!
            assert.fail(`Page ${page} should not have been called once target was reached!`);
          }
          return { jobId, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t2',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.existingQualified, 4);
    assert.equal(result.metrics.newQualified, 8, 'Batch 1 (3) + Batch 2 (5) = 8 new qualified leads');
    assert.equal(result.metrics.qualified, 12, 'Total 4 + 8 = 12 qualified');
    assert.equal(result.metrics.remainingRequired, 0);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.stopReason, PipelineStopReason.TARGET_REACHED);
    assert.equal(result.metrics.selected, 10);
    assert.equal(page1Called, true, 'Page 1 must be executed');
    assert.equal(page2Called, true, 'Page 2 must be executed');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: EXACTLY TARGET FULFILLED
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Exactly target: Target=10, Existing=6, New=4 -> Total=10, TARGET_REACHED', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T3';
    createdRunIds.push(runId);

    // Seed 6 existing qualified leads
    for (let i = 1; i <= 6; i++) {
      await seedQualifiedBusiness(`P513 Existing T3 Biz ${i}`);
    }

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'exact-target-source',
        name: 'Exact Target Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 3,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 4; i++) {
            const b = await seedRawBusiness(jobId, `Exact New Biz ${i}`, true);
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
      date: '2026-09-30-t3',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.existingQualified, 6);
    assert.equal(result.metrics.newQualified, 4);
    assert.equal(result.metrics.qualified, 10);
    assert.equal(result.metrics.remainingRequired, 0);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.stopReason, PipelineStopReason.TARGET_REACHED);
    assert.equal(result.metrics.selected, 10);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: INSUFFICIENT SUPPLY & PARTIAL OUTREACH GATING
  // ─────────────────────────────────────────────────────────────
  it('Test 4A — Insufficient supply with allowPartialOutreach=false: Halts before outreach', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T4A';
    createdRunIds.push(runId);

    // Seed 2 existing qualified leads
    for (let i = 1; i <= 2; i++) {
      await seedQualifiedBusiness(`P513 T4A Existing Biz ${i}`);
    }

    // Source exhausts after 5 qualifying leads
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'exhausted-source',
        name: 'Exhausted Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 5; i++) {
            const b = await seedRawBusiness(jobId, `Exhausted Biz ${i}`, true);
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
      date: '2026-09-30-t4a',
      dailyQualifiedLeadTarget: 10,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    // Should return status PARTIAL and NOT proceed to message generation/sending
    assert.equal(result.status, PipelineRunStatus.PARTIAL);
    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.existingQualified, 2);
    assert.equal(result.metrics.newQualified, 5);
    assert.equal(result.metrics.qualified, 7);
    assert.equal(result.metrics.remainingRequired, 3);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.PARTIAL);
    assert.equal(result.metrics.stopReason, PipelineStopReason.NO_MORE_CONFIGURED_SOURCES);
    assert.equal(result.metrics.selected, 0, 'Must NOT select or process leads when allowPartialOutreach is false');
    assert.equal(result.metrics.sent, 0);
  });

  it('Test 4B — Insufficient supply with allowPartialOutreach=true: Processes 7 available leads', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T4B';
    createdRunIds.push(runId);

    // Seed 2 existing qualified leads
    for (let i = 1; i <= 2; i++) {
      await seedQualifiedBusiness(`P513 T4B Existing Biz ${i}`);
    }

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'exhausted-source-b',
        name: 'Exhausted Source B',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 5; i++) {
            const b = await seedRawBusiness(jobId, `Exhausted Biz B ${i}`, true);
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
      date: '2026-09-30-t4b',
      dailyQualifiedLeadTarget: 10,
      allowPartialOutreach: true,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.target, 10);
    assert.equal(result.metrics.qualified, 7);
    assert.equal(result.metrics.remainingRequired, 3);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.PARTIAL);
    assert.equal(result.metrics.selected, 7, 'Must select the 7 available qualified leads when allowPartialOutreach is true');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: MAXIMUM RUNTIME SAFETY LIMIT
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Maximum runtime: Halts when maxPipelineRuntimeMinutes is exceeded', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T5';
    createdRunIds.push(runId);

    // Configure scraper with a delay exceeding maxPipelineRuntimeMinutes (0.0001 mins = 6ms)
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'slow-source',
        name: 'Slow Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 10,
        customRunner: async ({ jobId, page }) => {
          // Delay to exceed safety runtime
          await new Promise((r) => setTimeout(r, 50));
          const b = await seedRawBusiness(jobId, `Slow Biz P${page}`, true);
          return { jobId, businessIds: [b.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t5',
      dailyQualifiedLeadTarget: 100, // Large target
      maxPipelineRuntimeMinutes: 0.0005, // ~30ms limit
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.stopReason, PipelineStopReason.MAX_RUNTIME_REACHED);
    assert.ok(result.metrics.qualified < 100);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: MAXIMUM PAGES SAFETY LIMIT
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Maximum pages: Halts safely when maxPagesPerRun is reached', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T6';
    createdRunIds.push(runId);

    let totalPagesScraped = 0;

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'paginated-source',
        name: 'Paginated Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 10,
        customRunner: async ({ jobId, page }) => {
          totalPagesScraped++;
          const b = await seedRawBusiness(jobId, `Paginated Biz P${page}`, true);
          return { jobId, businessIds: [b.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t6',
      dailyQualifiedLeadTarget: 20,
      maxPagesPerRun: 2, // Strict limit: max 2 pages
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.stopReason, PipelineStopReason.MAX_PAGES_REACHED);
    assert.equal(totalPagesScraped, 2, 'Must not scrape more than maxPagesPerRun pages');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: DUPLICATE BUSINESS PROTECTION
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Duplicate businesses: Deduplication prevents duplicates from counting toward target', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T7';
    createdRunIds.push(runId);

    // Create an existing business with a specific phone number
    const existingPhone = '+919822334455';
    await seedQualifiedBusiness('Original Registered Lead', { phone: existingPhone });

    // Scraper yields a business with the EXACT same phone number
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'duplicate-yield-source',
        name: 'Duplicate Yield Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const dupBiz = await prisma.business.create({
            data: {
              userId: testUserId,
              jobId,
              name: 'Duplicate Registered Lead Name',
              phone: existingPhone,
              city: 'Pune',
              category: 'restaurant',
              status: 'POTENTIAL',
              pipelineStage: 'BUSINESS',
              fingerprint: `fp_dup_${Date.now()}`,
              slug: `dup-${Date.now()}`,
            },
          });
          createdBusinessIds.push(dupBiz.id);
          return { jobId, businessIds: [dupBiz.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t7',
      dailyQualifiedLeadTarget: 5,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.newQualified, 0, 'Duplicate business must NOT be qualified');
    assert.equal(result.metrics.existingQualified, 1, 'Only original existing lead counts');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: RECENTLY CONTACTED LEADS EXCLUDED
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Recently contacted: Leads with recent outreach are excluded from target eligibility', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T8';
    createdRunIds.push(runId);

    // Lead 1: Eligible (never contacted)
    await seedQualifiedBusiness('Eligible Lead', { messageSent: false, lastMessageAt: null });

    // Lead 2: Ineligible (already sent message)
    await seedQualifiedBusiness('Recently Contacted Lead', {
      messageSent: true,
      lastMessageAt: new Date(),
    });

    // Check existing qualified eligibility
    const check = await leadSelectionService.getExistingEligibleQualifiedLeads({
      userId: testUserId,
      tenantId: TEST_TENANT,
      channel: 'WHATSAPP',
    });

    assert.equal(check.candidateCount, 2, 'Finds both businesses in QUALIFIED stage');
    assert.equal(check.eligiblePool.length, 1, 'Only 1 is eligible for target count');
    assert.equal(check.eligiblePool[0].business.name, 'Eligible Lead');
    assert.equal(check.excludedRecords[0].business.name, 'Recently Contacted Lead');
    assert.equal(check.excludedRecords[0].reasonCode, 'ALREADY_CONTACTED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: QUALIFICATION FAILURE PROTECTION
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Qualification failure: Unqualified businesses do not count toward target', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T9';
    createdRunIds.push(runId);

    // Source yields 3 businesses: 1 qualifies (no website, low rating), 2 fail (perfect rating, strong website)
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'mixed-qualification-source',
        name: 'Mixed Qualification Source',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const b1 = await seedRawBusiness(jobId, 'Qualifying Biz', true);
          const b2 = await seedRawBusiness(jobId, 'Unqualified Biz 1', false);
          const b3 = await seedRawBusiness(jobId, 'Unqualified Biz 2', false);
          return { jobId, businessIds: [b1.id, b2.id, b3.id] };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t9',
      dailyQualifiedLeadTarget: 5,
      allowPartialOutreach: false,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.metrics.scraped, 3);
    assert.equal(result.metrics.analyzed, 3);
    assert.equal(result.metrics.newQualified, 1, 'Only 1 business met qualification criteria');
    assert.equal(result.metrics.qualified, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: TARGET REACHED MID-BATCH STOPS IMMEDIATELY
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Target reached mid-batch: Target=10, Existing=9, Batch=+5 -> Total=14, stops without overscraping', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T10';
    createdRunIds.push(runId);

    // Seed 9 existing qualified leads
    for (let i = 1; i <= 9; i++) {
      await seedQualifiedBusiness(`P513 T10 Existing Biz ${i}`);
    }

    let source2Called = false;

    // Source 1 returns 5 qualified leads -> total becomes 14 >= 10
    // Source 2 must NEVER be called
    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'source-1-batch',
        name: 'Source 1 Batch',
        type: 'test',
        enabled: true,
        priority: 1,
        maxPages: 1,
        customRunner: async ({ jobId }) => {
          const ids: number[] = [];
          for (let i = 1; i <= 5; i++) {
            const b = await seedRawBusiness(jobId, `Source 1 Biz ${i}`, true);
            ids.push(b.id);
          }
          return { jobId, businessIds: ids };
        },
      },
      {
        sourceId: 'source-2-overscrape-check',
        name: 'Source 2 Overscrape Check',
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
      date: '2026-09-30-t10',
      dailyQualifiedLeadTarget: 10,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.existingQualified, 9);
    assert.equal(result.metrics.newQualified, 5);
    assert.equal(result.metrics.qualified, 14);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.selected, 10, 'Must select exactly 10 leads despite 14 being qualified');
    assert.equal(source2Called, false, 'Source 2 must NOT be called after target was fulfilled!');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11: WORKER RESTART / EVENT IDEMPOTENCY
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Worker restart & idempotency: Duplicate eventId reuses existing run without duplicate scraping', async () => {
    await cleanupTestData();
    const runId = 'RUN-P513-T11';
    createdRunIds.push(runId);

    const eventId = `cron_event_p513_${Date.now()}`;

    // Seed 10 existing leads to fulfill target cleanly
    for (let i = 1; i <= 10; i++) {
      await seedQualifiedBusiness(`P513 T11 Biz ${i}`);
    }

    const firstRun = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t11',
      dailyQualifiedLeadTarget: 10,
      eventId,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(firstRun.success, true);

    // Second call with same eventId
    const secondRun = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: `${runId}-second`,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-09-30-t11',
      dailyQualifiedLeadTarget: 10,
      eventId,
      dryRun: true,
      testMode: true,
    });

    assert.equal(secondRun.pipelineRunId, firstRun.pipelineRunId, 'Must return the existing pipeline run ID');
    assert.equal(secondRun.metrics.scraped, 0, 'No duplicate scraping performed');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12: DUPLICATE CRON TRIGGER / CONCURRENCY LOCK
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Duplicate cron trigger: Distributed lock blocks concurrent pipeline runs', async () => {
    const runDate = '2026-09-30-t12';
    const candidateId1 = `RUN-P513-T12-A`;
    const candidateId2 = `RUN-P513-T12-B`;

    // 1. First worker acquires lock
    const lock1 = await pipelineRunService.acquireLock(TEST_TENANT, runDate, candidateId1);
    assert.equal(lock1.acquired, true, 'First worker must acquire lock');

    // 2. Second worker attempts to acquire lock on the same tenant and date
    const lock2 = await pipelineRunService.acquireLock(TEST_TENANT, runDate, candidateId2);
    assert.equal(lock2.acquired, false, 'Second worker must be denied lock');

    // 3. Release lock
    if (lock1.lockKey && lock1.lockValue) {
      await pipelineRunService.releaseLock(lock1.lockKey, lock1.lockValue);
    }
  });
});
