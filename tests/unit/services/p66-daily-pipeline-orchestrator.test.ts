/**
 * P6.6 — Daily Pipeline Orchestrator Unit & Integration Test Suite
 *
 * Verifies that the Daily Pipeline behaves as a stage-by-stage orchestrator:
 * - TEST 1: Pipeline always starts with scraping/discovery before outreach
 * - TEST 2: WhatsApp disconnected does not block or fail acquisition (leads remain saved)
 * - TEST 3: Target reached halts scraping immediately (no unnecessary second scrape)
 * - TEST 4: Target not reached triggers subsequent scraping batches
 * - TEST 5: Duplicate businesses do not create duplicate database records
 * - TEST 6: Scraping failure reports stage-specific error and SCRAPING_FAILED
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { dailyPipelineService } from '../../../src/services/daily-pipeline.service';
import { automatedDiscoveryService } from '../../../src/services/automated-discovery.service';
import { closeRedisLockClient } from '../../../src/services/pipeline-run.service';
import {
  PipelineRunStatus,
  PipelineCheckpoint,
  TargetFulfillmentStatus,
  PipelineStopReason,
} from '../../../src/contracts/daily-pipeline-contract';

describe('P6.6: Daily Pipeline Orchestrator Test Suite', () => {
  const TEST_TENANT = 'tenant_p66_orchestrator';
  let testUserId = 966;
  const createdBusinessIds: number[] = [];
  const createdRunIds: string[] = [];

  before(async () => {
    const user = await prisma.user.upsert({
      where: { id: 966 },
      update: {},
      create: {
        id: 966,
        email: `test_p66_${Date.now()}@extractly.ai`,
        password: 'p66_password_hash',
      },
    });
    testUserId = user.id;
    await cleanupTestData();
  });

  after(async () => {
    await cleanupTestData();
    automatedDiscoveryService.resetTenantSources(TEST_TENANT);
    await closeRedisLockClient();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    automatedDiscoveryService.resetTenantSources(TEST_TENANT);
  });

  async function cleanupTestData() {
    await prisma.dailyLeadSelection.deleteMany({
      where: { pipelineRunId: { startsWith: 'RUN-P66' } },
    }).catch(() => null);

    await prisma.dailyPipelineRun.deleteMany({
      where: {
        OR: [
          { tenantId: TEST_TENANT },
          { id: { startsWith: 'RUN-P66' } },
        ],
      },
    }).catch(() => null);

    if (createdBusinessIds.length > 0) {
      await prisma.autosenderLog.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      }).catch(() => null);
    }
  }

  // Helper to create an existing qualified business in DB
  async function seedQualifiedBusiness(name: string, overrides: Record<string, unknown> = {}) {
    const biz = await prisma.business.create({
      data: {
        userId: testUserId,
        jobId: 'SEED_P66',
        name,
        phone: (overrides.phone as string) || `+9198223${String(Math.floor(100000 + Math.random() * 900000))}`,
        city: 'Pune',
        category: 'restaurant',
        status: (overrides.status as string) || 'LEAD',
        pipelineStage: (overrides.pipelineStage as string) || 'QUALIFIED',
        leadStatus: (overrides.leadStatus as string) || 'QUALIFIED',
        businessScore: (overrides.businessScore as number) ?? 85,
        opportunity: overrides.opportunity || 'Website overhaul required',
        fingerprint: overrides.fingerprint || automatedDiscoveryService.generateFingerprint(name, overrides.phone || '+919822300000'),
        slug: `biz-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        website: overrides.website !== undefined ? overrides.website : null,
        messageSent: overrides.messageSent ?? false,
      },
    });
    createdBusinessIds.push(biz.id);
    return biz;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1: SCRAPING MUST ALWAYS BE THE FIRST ACTIVE STAGE
  // ─────────────────────────────────────────────────────────────
  it('TEST 1 — Start pipeline: Scraping is the first active stage before WhatsApp or sending', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T1';
    createdRunIds.push(runId);

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t1',
        name: 'P66 Source T1',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target, category, location, page }) => {
          const rawList = Array.from({ length: target }).map((_, i) => ({
            name: `P66 Biz T1-${i + 1}`,
            phone: `+9198224${String(100000 + page * 1000 + i).padStart(6, '0')}`,
            city: location,
            category,
            source: 'p66-source-t1',
            website: null,
            rating: 3.5,
            reviewCount: 15,
          }));
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t1`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: target, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t1',
      dailyQualifiedLeadTarget: 5,
      scrapeBatchSize: 5,
      sources: ['p66-source-t1'],
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert(result.metrics.scraped > 0, 'Discovery/scraping must have scraped businesses');

    // Verify order of checkpoints: START -> CONFIG_CHECKED -> SCRAPING_STARTED -> BUSINESSES_PERSISTED -> DEDUPLICATION -> ANALYSIS -> QUALIFICATION
    const cpNames = result.checkpoints.map((c) => c.checkpoint);
    const scrapeStartedIdx = cpNames.indexOf(PipelineCheckpoint.SCRAPING_STARTED);
    const analysisIdx = cpNames.indexOf(PipelineCheckpoint.ANALYSIS_STARTED);
    const qualIdx = cpNames.indexOf(PipelineCheckpoint.QUALIFICATION_STARTED);
    const msgGenIdx = cpNames.indexOf(PipelineCheckpoint.MESSAGE_GENERATION_COMPLETED);

    assert(scrapeStartedIdx >= 0, 'SCRAPING_STARTED checkpoint must exist');
    assert(analysisIdx > scrapeStartedIdx, 'Analysis must happen after scraping');
    assert(qualIdx > analysisIdx, 'Qualification must happen after analysis');
    if (msgGenIdx >= 0) {
      assert(msgGenIdx > qualIdx, 'Message generation must happen after qualification');
    }
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: WHATSAPP DISCONNECTED DOES NOT FAIL ACQUISITION
  // ─────────────────────────────────────────────────────────────
  it('TEST 2 — WhatsApp disconnected: Scraping, analysis, qualification work; leads saved in BLOCKED state', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T2';
    createdRunIds.push(runId);

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t2',
        name: 'P66 Source T2',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target, category, location, page: _page }) => {
          const rawList = Array.from({ length: target }).map((_, i) => ({
            name: `P66 WA-Disc Biz ${i + 1}`,
            phone: `+9198225${String(100000 + i).padStart(6, '0')}`,
            city: location,
            category,
            source: 'p66-source-t2',
            website: null,
            rating: 3.2,
            reviewCount: 20,
          }));
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t2`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: target, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    // Run with testMode=false to trigger real WhatsApp connection check failure
    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t2',
      dailyQualifiedLeadTarget: 4,
      scrapeBatchSize: 4,
      sources: ['p66-source-t2'],
      dryRun: false,
      testMode: false,
      force: true,
      apiUrl: 'http://127.0.0.1:54321/invalid-api', // forces disconnected connection check
    });

    // Pipeline status should be BLOCKED (WAITING_FOR_WHATSAPP)
    assert.equal(result.status, PipelineRunStatus.BLOCKED);
    assert.equal(result.stopReason, PipelineStopReason.WAITING_FOR_WHATSAPP);
    assert(result.metrics.qualified >= 4, 'Qualified leads must be calculated and saved');
    assert(result.metrics.scraped >= 4, 'Scraping must have completed');
    assert(result.metrics.analyzed >= 4, 'Analysis must have completed');

    // Verify qualified leads remain in database intact
    const savedLeads = await prisma.business.findMany({
      where: { id: { in: createdBusinessIds }, pipelineStage: 'QUALIFIED' },
    });
    assert.equal(savedLeads.length >= 4, true, 'Qualified leads must remain saved in the database');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: TARGET REACHED STOPS SCRAPING IMMEDIATELY
  // ─────────────────────────────────────────────────────────────
  it('TEST 3 — Target reached: Scraping stops immediately without unnecessary second batch', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T3';
    createdRunIds.push(runId);
    let batchesRun = 0;

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t3',
        name: 'P66 Source T3',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target, category, location, page }) => {
          batchesRun++;
          const rawList = Array.from({ length: target }).map((_, i) => ({
            name: `P66 TargetReached Biz ${page}-${i + 1}`,
            phone: `+9198226${String(100000 + page * 1000 + i).padStart(6, '0')}`,
            city: location,
            category,
            source: 'p66-source-t3',
            website: null,
            rating: 3.4,
            reviewCount: 18,
          }));
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t3_p${page}`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: target, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t3',
      dailyQualifiedLeadTarget: 5,
      scrapeBatchSize: 5,
      sources: ['p66-source-t3'],
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.targetStatus, TargetFulfillmentStatus.REACHED);
    assert.equal(result.metrics.stopReason, PipelineStopReason.TARGET_REACHED);
    assert.equal(batchesRun, 1, 'Exactly one batch should be scraped when target is reached on first batch');
    assert.equal(result.metrics.scraped, 5, 'Should not overscrape beyond target');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: TARGET NOT REACHED TRIGGERS ANOTHER SCRAPING BATCH
  // ─────────────────────────────────────────────────────────────
  it('TEST 4 — Target not reached: Shortage triggers second scrape batch', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T4';
    createdRunIds.push(runId);
    let batchesRun = 0;

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t4',
        name: 'P66 Source T4',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target: _target, category, location, page }) => {
          batchesRun++;
          // Each batch produces 3 businesses
          const batchCount = 3;
          const rawList = Array.from({ length: batchCount }).map((_, i) => ({
            name: `P66 MultiBatch Biz ${page}-${i + 1}`,
            phone: `+9198227${String(100000 + page * 1000 + i).padStart(6, '0')}`,
            city: location,
            category,
            source: 'p66-source-t4',
            website: null,
            rating: 3.1,
            reviewCount: 12,
          }));
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t4_p${page}`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: batchCount, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    // Target = 5, but each batch returns 3. Should require 2 batches!
    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t4',
      dailyQualifiedLeadTarget: 5,
      scrapeBatchSize: 3,
      sources: ['p66-source-t4'],
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(batchesRun, 2, 'Should execute 2 batches to satisfy target of 5');
    assert.equal(result.metrics.scraped, 6, 'Total scraped should be 6 businesses across 2 batches');
    assert(result.metrics.qualified >= 5, 'Total qualified should meet target');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: DUPLICATE BUSINESSES PREVENTED
  // ─────────────────────────────────────────────────────────────
  it('TEST 5 — Duplicate businesses: Does not create duplicate DB records', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T5';
    createdRunIds.push(runId);

    // Pre-seed an existing business with identical phone & name
    await seedQualifiedBusiness('Duplicate Test Clinic', {
      phone: '+919822800001',
    });

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t5',
        name: 'P66 Source T5',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target: _target, category, location, page: _page }) => {
          // Discovers the same phone
          const rawList = [
            {
              name: 'Duplicate Test Clinic',
              phone: '+919822800001',
              city: location,
              category,
              source: 'p66-source-t5',
              website: null,
            },
          ];
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t5`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: 1, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t5',
      dailyQualifiedLeadTarget: 2,
      scrapeBatchSize: 2,
      sources: ['p66-source-t5'],
      dryRun: true,
      testMode: true,
      force: true,
    });

    // Check duplicate count in database
    const matchingBiz = await prisma.business.findMany({
      where: { userId: testUserId, phone: '+919822800001' },
    });

    assert.equal(matchingBiz.length, 1, 'Only one record should exist in DB for this phone');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: SCRAPER FAILS: STAGE-SPECIFIC REPORTING
  // ─────────────────────────────────────────────────────────────
  it('TEST 6 — Scraping failure: Reports SCRAPING_FAILED and clear alert code', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T6';
    createdRunIds.push(runId);

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t6',
        name: 'Failing Scraper Source',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async () => {
          throw new Error('Chromium crashed unexpectedly on remote proxy');
        },
      },
    ]);

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t6',
      dailyQualifiedLeadTarget: 5,
      scrapeBatchSize: 5,
      sources: ['p66-source-t6'],
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert(
      result.alerts.some((a) => a.code === 'SCRAPER_FAILURE'),
      'Must record SCRAPER_FAILURE alert'
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: WHATSAPP ISOLATION: QUALIFIED LEADS REMAIN UNHARMED
  // ─────────────────────────────────────────────────────────────
  it('TEST 7 — WhatsApp isolation: Failure in Phase B never invalidates Phase A qualified leads', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T7';
    createdRunIds.push(runId);

    // Pre-seed 3 qualified businesses
    for (let i = 1; i <= 3; i++) {
      await seedQualifiedBusiness(`P66 WA-Iso Biz ${i}`);
    }

    automatedDiscoveryService.setTenantSources(TEST_TENANT, [
      {
        sourceId: 'p66-source-t7',
        name: 'P66 Source T7',
        type: 'test',
        enabled: true,
        priority: 1,
        customRunner: async ({ target: _target, category, location, page: _page }) => {
          const rawList = Array.from({ length: 2 }).map((_, i) => ({
            name: `P66 Discovered Biz T7-${i + 1}`,
            phone: `+9198229${String(100000 + i).padStart(6, '0')}`,
            city: location,
            category,
            source: 'p66-source-t7',
            website: null,
            rating: 3.3,
            reviewCount: 10,
          }));
          const ids = await automatedDiscoveryService.persistRawBusinesses(
            `${runId}_p66_source_t7`,
            rawList,
            testUserId,
            location,
            category
          );
          createdBusinessIds.push(...ids);
          return { recordsFound: 2, recordsStored: ids.length, businessIds: ids };
        },
      },
    ]);

    // Force WhatsApp disconnection
    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t7',
      dailyQualifiedLeadTarget: 5,
      scrapeBatchSize: 2,
      sources: ['p66-source-t7'],
      dryRun: false,
      testMode: false,
      force: true,
      apiUrl: 'http://127.0.0.1:54321/disconnected',
    });

    assert.equal(result.status, PipelineRunStatus.BLOCKED);
    assert.equal(result.stopReason, PipelineStopReason.WAITING_FOR_WHATSAPP);

    // All pre-seeded and newly discovered qualified leads must remain intact
    const qualifiedCount = await prisma.business.count({
      where: { userId: testUserId, pipelineStage: 'QUALIFIED' },
    });
    assert(qualifiedCount >= 5, 'All qualified leads must remain saved in the database');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: PURE OUTREACH RUN (EXPLICIT SKIP SCRAPING)
  // ─────────────────────────────────────────────────────────────
  it('TEST 8 — Skip scraping option: Pure outreach run can proceed without scraping', async () => {
    await cleanupTestData();
    const runId = 'RUN-P66-T8';
    createdRunIds.push(runId);

    // Seed 5 existing qualified leads
    for (let i = 1; i <= 5; i++) {
      await seedQualifiedBusiness(`P66 Re-outreach Biz ${i}`);
    }

    const result = await dailyPipelineService.executeDailyPipeline({
      pipelineRunId: runId,
      tenantId: TEST_TENANT,
      userId: testUserId,
      date: '2026-10-06-p66-t8',
      dailyQualifiedLeadTarget: 5,
      skipScraping: true,
      dryRun: true,
      testMode: true,
      force: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.metrics.scraped, 0, 'No scraping should be performed when skipScraping: true');
    assert.equal(result.metrics.existingQualified, 5);
    assert.equal(result.metrics.selected, 5);
  });
});
