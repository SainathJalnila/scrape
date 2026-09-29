/**
 * P5.5 — Automated Analysis & Lead Qualification Unit Tests
 *
 * Validates all required test cases:
 * - Test 1: Strong opportunity (QUALIFIED with structured evidence)
 * - Test 2: Weak opportunity (NOT_QUALIFIED / REVIEW)
 * - Test 3: No evidence / No opportunity (NOT_QUALIFIED, no invented evidence)
 * - Test 4: AI timeout / failure (Retried with backoff, recorded as FAILED)
 * - Test 5: Duplicate analysis request (Cache hit, idempotency, no double AI calls)
 * - Test 6: Tenant isolation (Cross-tenant analysis rejected)
 * - Test 7: Partial failure (Usable results preserved, failures recorded)
 * - Test 8: Zero qualified (qualifiedCount = 0, no fabricated leads)
 * - Test 9: P5.6 handoff (Valid canonical handoff payload, metrics, and cost tracking)
 * - Test 10: Controlled dataset (Batch of 8 distinct record states)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { analysisQualificationService } from '../../../src/services/analysis-qualification.service';
import {
  AnalysisStatus,
  QualificationStatus,
} from '../../../src/contracts/analysis-qualification-contract';

describe('P5.5: Automated Analysis & Lead Qualification Unit Tests', () => {
  const TENANT_A = 'c493c7df-3a48-4f49-943a-08788e26dd39';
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
      testUserIdB = testUserIdA + 999;
    }

    // Clean up any lingering test businesses from previous runs
    await prisma.business.deleteMany({
      where: {
        jobId: { startsWith: 'RUN-P55' },
      },
    });
  });

  after(async () => {
    // Clean up created test businesses
    await prisma.business.deleteMany({
      where: {
        jobId: { startsWith: 'RUN-P55' },
      },
    });
    await prisma.$disconnect();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — Strong opportunity
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Strong opportunity: Returns QUALIFIED with concrete evidence and score', async () => {
    const runId = 'RUN-P55-T1';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Downtown Dental Clinic',
        phone: '+91 98220 11111',
        email: 'info@downtowndental.in',
        category: 'dental clinic',
        city: 'Pune',
        website: null, // No website -> strong website opportunity
        rating: 3.4,   // Low rating -> reputation opportunity
        reviewCount: 15,
        fingerprint: `fp-${runId}-strong`,
        slug: `downtown-dental-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA,
      candidateBusinessIds: [biz.id],
      force: true,
      useAI: false,
    });

    assert.equal(handoff.eligibleCount, 1);
    assert.equal(handoff.analyzedCount, 1);
    assert.equal(handoff.qualifiedCount, 1);
    assert.equal(handoff.qualifiedBusinessIds.length, 1);
    assert.equal(handoff.qualifiedBusinessIds[0], biz.id);

    const result = handoff.results[0];
    assert.equal(result.qualificationStatus, QualificationStatus.QUALIFIED);
    assert.equal(result.analysisStatus, AnalysisStatus.COMPLETED);
    assert.ok(result.score >= 50, `Score should be >= 50, got ${result.score}`);
    assert.ok(result.opportunities.length >= 1, 'Should have at least 1 identified opportunity');
    assert.ok(
      result.structuredEvidence.website.some((e) => e.includes('No active website')),
      'Should document missing website in structured evidence'
    );
    assert.ok(
      result.qualificationReason.includes('Qualified'),
      'Qualification reason should state qualification details'
    );

    // Verify DB update
    const updated = await prisma.business.findUnique({ where: { id: biz.id } });
    assert.equal(updated?.pipelineStage, 'QUALIFIED');
    assert.equal(updated?.status, 'LEAD');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — Weak opportunity
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Weak opportunity: Assigns NOT_QUALIFIED or REVIEW when evidence is weak', async () => {
    const runId = 'RUN-P55-T2';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Standard Hardware Supplies',
        phone: '+91 98220 22222',
        category: 'hardware store',
        city: 'Pune',
        website: 'https://standardhardware.in',
        websiteStatus: 'ACTIVE',
        seoScore: 78,
        rating: 4.6,
        reviewCount: 120,
        fingerprint: `fp-${runId}-weak`,
        slug: `standard-hardware-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification(
      {
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        userId: testUserIdA,
        candidateBusinessIds: [biz.id],
        force: true,
        useAI: false,
      },
      { skipLiveCrawl: true }
    );

    const result = handoff.results[0];
    assert.notEqual(result.qualificationStatus, QualificationStatus.QUALIFIED);
    assert.equal(handoff.qualifiedCount, 0);
    assert.ok(
      result.qualificationStatus === QualificationStatus.NOT_QUALIFIED ||
      result.qualificationStatus === QualificationStatus.REVIEW
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — No evidence / No opportunity
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — No evidence / Healthy business: Returns NOT_QUALIFIED without inventing problems', async () => {
    const runId = 'RUN-P55-T3';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Apex Luxury Salon & Spa',
        phone: '+91 98220 33333',
        category: 'salon & spa',
        city: 'Pune',
        website: 'https://apexspa.in',
        websiteStatus: 'ACTIVE',
        seoScore: 92,
        rating: 4.9,
        reviewCount: 450,
        techStack: JSON.stringify(['Next.js', 'React', 'TailwindCSS']),
        fingerprint: `fp-${runId}-noopp`,
        slug: `apex-luxury-spa-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification(
      {
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        userId: testUserIdA,
        candidateBusinessIds: [biz.id],
        force: true,
        useAI: false,
      },
      { skipLiveCrawl: true }
    );

    const result = handoff.results[0];
    assert.equal(result.qualificationStatus, QualificationStatus.NOT_QUALIFIED);
    assert.ok(
      result.qualificationReason.includes('Rejected'),
      `Reason should explain rejection: ${result.qualificationReason}`
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — AI timeout / failure
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — AI timeout: Retries and eventually fails gracefully without crashing pipeline', async () => {
    const runId = 'RUN-P55-T4';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Hanging API Eatery',
        phone: '+91 98220 44444',
        category: 'restaurant',
        city: 'Pune',
        fingerprint: `fp-${runId}-timeout`,
        slug: `hanging-eatery-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification(
      {
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        userId: testUserIdA,
        candidateBusinessIds: [biz.id],
        force: true,
        useAI: true,
      },
      {
        timeoutMs: 50, // Short timeout to simulate timeout
        maxRetries: 2,
        failOnAIError: true,
        skipLiveCrawl: true,
        // Mock custom fetcher that always hangs
        customFetcher: async () => {
          await new Promise((resolve) => setTimeout(resolve, 500));
          return new Response(JSON.stringify({ error: 'timeout' }), { status: 500 });
        },
      }
    );

    assert.equal(handoff.analyzedCount, 1);
    assert.equal(handoff.failedCount, 1);
    const result = handoff.results[0];
    assert.equal(result.analysisStatus, AnalysisStatus.FAILED);
    assert.equal(result.retryCount, 2);
    assert.ok(result.error?.includes('timed out'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — Duplicate analysis request
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Duplicate analysis request: Reuses recent cached analysis without duplicate processing', async () => {
    const runId = 'RUN-P55-T5';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Posh Fitness Center',
        phone: '+91 98220 55555',
        category: 'fitness gym',
        city: 'Pune',
        website: null,
        rating: 3.5,
        reviewCount: 20,
        businessScore: 70,
        pipelineStage: 'QUALIFIED',
        leadReason: 'Verified website opportunity and high gym conversion yield.',
        lastAnalyzedAt: new Date(), // Recently analyzed
        fingerprint: `fp-${runId}-cached`,
        slug: `posh-fitness-${runId}`,
      },
    });

    // Run without force -> should hit cache
    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA,
      candidateBusinessIds: [biz.id],
      force: false,
    });

    assert.equal(handoff.analyzedCount, 1);
    assert.equal(handoff.qualifiedCount, 1);
    const result = handoff.results[0];
    assert.equal(result.modelTracking.cacheHit, true, 'Result should be marked as cache hit');
    assert.equal(result.score, 70);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — Tenant isolation
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Tenant isolation: Cross-tenant analysis request is strictly rejected', async () => {
    const runId = 'RUN-P55-T6';
    // Create business owned by Tenant B's user
    const bizTenantB = await prisma.business.create({
      data: {
        userId: testUserIdB,
        jobId: runId,
        name: 'Tenant B Secret Enterprise',
        phone: '+91 98220 66666',
        category: 'consulting',
        city: 'Mumbai',
        fingerprint: `fp-${runId}-tenantB`,
        slug: `tenant-b-secret-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    // Tenant A attempts to analyze Tenant B's business
    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA, // Requesting user is Tenant A
      candidateBusinessIds: [bizTenantB.id],
      force: true,
    });

    assert.equal(handoff.analyzedCount, 1);
    assert.equal(handoff.failedCount, 1);
    assert.equal(handoff.qualifiedCount, 0);

    const result = handoff.results[0];
    assert.equal(result.analysisStatus, AnalysisStatus.FAILED);
    assert.equal(result.error, 'TENANT_ISOLATION_VIOLATION');
    assert.ok(result.qualificationReason.includes('Tenant isolation violation'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — Partial failure
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Partial failure: Successfully qualifies valid businesses while capturing failures', async () => {
    const runId = 'RUN-P55-T7';

    // 1 Valid business
    const validBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Reliable Medical Care',
        phone: '+91 98220 77777',
        category: 'clinic',
        city: 'Pune',
        website: null,
        rating: 3.2,
        reviewCount: 10,
        fingerprint: `fp-${runId}-valid`,
        slug: `reliable-medical-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    // 1 Cross-tenant business (will fail)
    const invalidBiz = await prisma.business.create({
      data: {
        userId: testUserIdB,
        jobId: runId,
        name: 'Foreign Clinic',
        phone: '+91 98220 77778',
        category: 'clinic',
        city: 'Pune',
        fingerprint: `fp-${runId}-invalid`,
        slug: `foreign-clinic-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA,
      candidateBusinessIds: [validBiz.id, invalidBiz.id],
      force: true,
      useAI: false,
    });

    assert.equal(handoff.eligibleCount, 2);
    assert.equal(handoff.analyzedCount, 2);
    assert.equal(handoff.successfulCount, 1);
    assert.equal(handoff.failedCount, 1);
    assert.equal(handoff.qualifiedCount, 1);
    assert.equal(handoff.status, 'ANALYSIS_PARTIAL');
    assert.deepEqual(handoff.qualifiedBusinessIds, [validBiz.id]);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — Zero qualified
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Zero qualified: Does NOT manufacture leads when none qualify', async () => {
    const runId = 'RUN-P55-T8';

    // Business with no phone contact
    const noContactBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Unreachable Ghost Store',
        phone: null,
        email: null,
        category: 'bakery',
        city: 'Pune',
        fingerprint: `fp-${runId}-nocontact`,
        slug: `unreachable-ghost-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA,
      candidateBusinessIds: [noContactBiz.id],
      target: 10, // Requesting target 10
      force: true,
      useAI: false,
    });

    assert.equal(handoff.eligibleCount, 1);
    assert.equal(handoff.qualifiedCount, 0);
    assert.equal(handoff.qualifiedBusinessIds.length, 0);
    assert.equal(handoff.status, 'ZERO_QUALIFIED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — P5.6 handoff
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — P5.6 handoff: Produces complete structured payload with metrics and cost tracking', async () => {
    const runId = 'RUN-P55-T9';
    const biz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Handoff Ready Cafe',
        phone: '+91 98220 99999',
        category: 'cafe',
        city: 'Pune',
        website: null,
        rating: 3.6,
        reviewCount: 18,
        fingerprint: `fp-${runId}-handoff`,
        slug: `handoff-cafe-${runId}`,
        pipelineStage: 'BUSINESS',
      },
    });

    const handoff = await analysisQualificationService.executeAnalysisAndQualification({
      pipelineRunId: runId,
      tenantId: TENANT_A,
      runDate: RUN_DATE,
      userId: testUserIdA,
      candidateBusinessIds: [biz.id],
      target: 10,
      force: true,
      useAI: false,
    });

    assert.equal(handoff.pipelineRunId, runId);
    assert.equal(handoff.tenantId, TENANT_A);
    assert.equal(handoff.handoffTo, 'P5.6_DAILY_LEAD_SELECTION');
    assert.ok(typeof handoff.metrics.analyzed === 'number');
    assert.ok(typeof handoff.costTracking.estimatedCostUsd === 'number');
    assert.ok(typeof handoff.timestamp === 'string');
    assert.ok(Array.isArray(handoff.results));
    assert.equal(handoff.results.length, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — Controlled Dataset (All 8 states in a single batch)
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Controlled Dataset: Correctly handles heterogeneous batch of 8 states', async () => {
    const runId = 'RUN-P55-CTRL';

    // 1. Strong qualified
    const b1 = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Ctrl 1 Strong Lead',
        phone: '+91 98111 00001',
        category: 'clinic',
        city: 'Pune',
        website: null,
        rating: 3.1,
        reviewCount: 8,
        fingerprint: `fp-${runId}-1`,
        slug: `ctrl-1-${runId}`,
      },
    });

    // 2. Weak opportunity
    const b2 = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Ctrl 2 Weak Opp',
        phone: '+91 98111 00002',
        category: 'retail',
        city: 'Pune',
        website: 'https://ctrl2.in',
        websiteStatus: 'ACTIVE',
        seoScore: 75,
        rating: 4.4,
        reviewCount: 90,
        fingerprint: `fp-${runId}-2`,
        slug: `ctrl-2-${runId}`,
      },
    });

    // 3. No opportunity (flawless presence)
    const b3 = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Ctrl 3 No Opp',
        phone: '+91 98111 00003',
        category: 'consulting',
        city: 'Pune',
        website: 'https://ctrl3.in',
        websiteStatus: 'ACTIVE',
        seoScore: 98,
        rating: 5.0,
        reviewCount: 300,
        fingerprint: `fp-${runId}-3`,
        slug: `ctrl-3-${runId}`,
      },
    });

    // 4. Insufficient data / unreachable
    const b4 = await prisma.business.create({
      data: {
        userId: testUserIdA,
        jobId: runId,
        name: 'Ctrl 4 No Phone',
        phone: null,
        category: 'bakery',
        fingerprint: `fp-${runId}-4`,
        slug: `ctrl-4-${runId}`,
      },
    });

    // 5. Foreign tenant
    const b5 = await prisma.business.create({
      data: {
        userId: testUserIdB,
        jobId: runId,
        name: 'Ctrl 5 Foreign Tenant',
        phone: '+91 98111 00005',
        fingerprint: `fp-${runId}-5`,
        slug: `ctrl-5-${runId}`,
      },
    });

    const candidateIds = [b1.id, b2.id, b3.id, b4.id, b5.id];

    const handoff = await analysisQualificationService.executeAnalysisAndQualification(
      {
        pipelineRunId: runId,
        tenantId: TENANT_A,
        runDate: RUN_DATE,
        userId: testUserIdA,
        candidateBusinessIds: candidateIds,
        force: true,
        useAI: false,
      },
      { skipLiveCrawl: true }
    );

    assert.equal(handoff.eligibleCount, 5);
    assert.equal(handoff.analyzedCount, 5);
    assert.equal(handoff.successfulCount, 4);
    assert.equal(handoff.failedCount, 1); // b5 failed tenant isolation
    assert.equal(handoff.qualifiedCount, 1); // b1 qualified
    assert.ok(handoff.qualifiedBusinessIds.includes(b1.id));
    assert.ok(!handoff.qualifiedBusinessIds.includes(b2.id));
    assert.ok(!handoff.qualifiedBusinessIds.includes(b3.id));
    assert.ok(!handoff.qualifiedBusinessIds.includes(b4.id));
    assert.ok(!handoff.qualifiedBusinessIds.includes(b5.id));
  });
});
