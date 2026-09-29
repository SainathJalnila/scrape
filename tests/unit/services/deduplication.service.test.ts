/**
 * P5.4 — Deduplication & Lead Eligibility Service Unit Tests
 *
 * Verifies all 10 canonical test cases, controlled test datasets,
 * normalization rules, cross-source deduplication, tenant isolation,
 * contactability checks, and P5.5 handoff formatting.
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { deduplicationService } from '../../../src/services/deduplication.service';
import {
  EligibilityReasonCode,
  EligibilityStatus,
  NormalizedBusinessRecord,
} from '../../../src/contracts/deduplication-contract';

describe('P5.4: Deduplication & Lead Eligibility Unit Tests', () => {
  const TENANT_A = 'tenant_p54_alpha';
  const TENANT_B = 'tenant_p54_beta';
  const TEST_DATE = '2026-09-27';
  let testUserIdA = 1;
  let testUserIdB = 2;

  before(async () => {
    // Locate or create test users
    const users = await prisma.user.findMany({ take: 2 });
    if (users.length > 0) {
      testUserIdA = users[0].id;
    }
    if (users.length > 1) {
      testUserIdB = users[1].id;
    } else {
      testUserIdB = testUserIdA + 999;
    }

    // Clean up any test businesses
    await prisma.business.deleteMany({
      where: {
        jobId: { startsWith: 'RUN-P54' },
      },
    });
  });

  after(async () => {
    // Cleanup test data
    await prisma.business.deleteMany({
      where: {
        jobId: { startsWith: 'RUN-P54' },
      },
    });
    deduplicationService.resetTenantBlocklists();
    await prisma.$disconnect();
  });

  beforeEach(() => {
    deduplicationService.resetTenantBlocklists();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1: EXACT DUPLICATE
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Exact duplicate: Identifies same phone number across records, producing 1 canonical and 1 duplicate', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Spice Garden Pune',
        normalizedName: deduplicationService.normalizeBusinessName('Spice Garden Pune'),
        originalPhone: '+91 98765 43210',
        normalizedPhone: deduplicationService.normalizePhone('+91 98765 43210'),
        originalEmail: 'contact@spicegarden.com',
        normalizedEmail: 'contact@spicegarden.com',
        source: 'google-maps',
        fingerprint: 'spicegarden_9876543210_pune',
        sources: ['google-maps'],
        sourceUrls: ['https://maps.google.com/?cid=123'],
      },
      {
        originalName: 'Spice Garden Restaurant',
        normalizedName: deduplicationService.normalizeBusinessName('Spice Garden Restaurant'),
        originalPhone: '09876543210',
        normalizedPhone: deduplicationService.normalizePhone('09876543210', { city: 'Pune' }),
        originalEmail: 'info@spicegarden.com',
        normalizedEmail: 'info@spicegarden.com',
        source: 'google-maps',
        fingerprint: 'spicegardenrestaurant_9876543210_pune',
        sources: ['google-maps'],
        sourceUrls: ['https://maps.google.com/?cid=124'],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T1',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.metrics.recordsReceived, 2);
    assert.equal(result.metrics.uniqueRecords, 1);
    assert.equal(result.metrics.duplicates, 1);
    assert.equal(result.metrics.eligible, 1);
    assert.equal(result.results.filter((r) => r.eligible).length, 1);
    assert.equal(result.results.filter((r) => r.isDuplicate).length, 1);
    assert.equal(result.results[1].reasonCode, EligibilityReasonCode.EXACT_DUPLICATE_PHONE);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: CROSS-SOURCE DUPLICATE
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Cross-source duplicate: Merges attributes across different sources and preserves source attribution', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Blue Tokai Coffee Roasters',
        normalizedName: deduplicationService.normalizeBusinessName('Blue Tokai Coffee Roasters'),
        originalPhone: '+91 98230 11223',
        normalizedPhone: deduplicationService.normalizePhone('+91 98230 11223'),
        originalEmail: null,
        originalWebsite: null,
        source: 'google-maps',
        fingerprint: 'bluetokai_9823011223_',
        sources: ['google-maps'],
        sourceUrls: ['https://maps.google.com/bluetokai'],
      },
      {
        originalName: 'Blue Tokai Coffee',
        normalizedName: deduplicationService.normalizeBusinessName('Blue Tokai Coffee'),
        originalPhone: '+919823011223',
        normalizedPhone: deduplicationService.normalizePhone('+919823011223'),
        originalEmail: 'hello@bluetokaicoffee.com',
        normalizedEmail: 'hello@bluetokaicoffee.com',
        originalWebsite: 'https://bluetokaicoffee.com',
        canonicalDomain: 'bluetokaicoffee.com',
        source: 'yellowpages.in',
        fingerprint: 'bluetokaicoffee_9823011223_',
        sources: ['yellowpages.in'],
        sourceUrls: ['https://yellowpages.in/bluetokai'],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T2',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.metrics.recordsReceived, 2);
    assert.equal(result.metrics.uniqueRecords, 1);
    assert.equal(result.metrics.duplicates, 1);
    assert.equal(result.metrics.eligible, 1);

    // Verify source attribution was merged on canonical record
    const canonical = rawBatch[0];
    assert.ok(canonical.sources.includes('google-maps'));
    assert.ok(canonical.sources.includes('yellowpages.in'));
    assert.equal(canonical.canonicalDomain, 'bluetokaicoffee.com');
    assert.equal(canonical.originalEmail, 'hello@bluetokaicoffee.com');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: DIFFERENT BUSINESSES WITH SIMILAR NAMES
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Different businesses with similar names: Kept separate when contact signals differ', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'ABC Restaurant Kothrud',
        normalizedName: deduplicationService.normalizeBusinessName('ABC Restaurant Kothrud'),
        originalPhone: '+91 98220 00001',
        normalizedPhone: deduplicationService.normalizePhone('+91 98220 00001'),
        source: 'google-maps',
        fingerprint: 'abcrestaurantkothrud_9822000001_pune',
        sources: ['google-maps'],
        sourceUrls: [],
      },
      {
        originalName: 'ABC Restaurant Viman Nagar',
        normalizedName: deduplicationService.normalizeBusinessName('ABC Restaurant Viman Nagar'),
        originalPhone: '+91 98220 00002',
        normalizedPhone: deduplicationService.normalizePhone('+91 98220 00002'),
        source: 'google-maps',
        fingerprint: 'abcrestaurantvimannagar_9822000002_pune',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T3',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.metrics.recordsReceived, 2);
    assert.equal(result.metrics.uniqueRecords, 2);
    assert.equal(result.metrics.duplicates, 0, 'Distinct branches with different phones must not merge');
    assert.equal(result.metrics.eligible, 2);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: ALREADY CONTACTED
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Already contacted: Rejects records that have already received prior campaign outreach', async () => {
    const contactedPhone = '+919988776655';

    // Insert an existing contacted business in DB
    const contactedBiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        name: 'Previously Contacted Cafe',
        phone: contactedPhone,
        messageSent: true,
        lastMessageAt: new Date(),
        leadStatus: 'CONTACTED',
        fingerprint: 'prevcontacted_9988776655_',
        jobId: 'RUN-P54-OLD',
      },
    });

    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Previously Contacted Cafe',
        normalizedName: deduplicationService.normalizeBusinessName('Previously Contacted Cafe'),
        originalPhone: contactedPhone,
        normalizedPhone: deduplicationService.normalizePhone(contactedPhone),
        source: 'google-maps',
        fingerprint: 'prevcontacted_9988776655_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T4',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    // Cleanup created test biz
    await prisma.business.delete({ where: { id: contactedBiz.id } });

    assert.equal(result.metrics.alreadyContacted, 1);
    assert.equal(result.metrics.eligible, 0);
    assert.equal(result.results[0].eligible, false);
    assert.equal(result.results[0].reasonCode, EligibilityReasonCode.ALREADY_CONTACTED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: OPTED OUT & BLOCKED
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Opted out & Blocklist: Enforces tenant blocklists and marks record NOT ELIGIBLE', async () => {
    const blockedPhone = '+919999900000';
    const blockedDomain = 'spammycafe.com';

    // Register on tenant blocklist
    deduplicationService.registerBlocklist(TENANT_A, {
      phones: [blockedPhone],
      domains: [blockedDomain],
    });

    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Spammy Cafe',
        normalizedName: deduplicationService.normalizeBusinessName('Spammy Cafe'),
        originalPhone: blockedPhone,
        normalizedPhone: deduplicationService.normalizePhone(blockedPhone),
        originalWebsite: `https://${blockedDomain}`,
        canonicalDomain: blockedDomain,
        source: 'google-maps',
        fingerprint: 'spammycafe_9999900000_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T5',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.metrics.blocked, 1);
    assert.equal(result.metrics.eligible, 0);
    assert.equal(result.results[0].eligible, false);
    assert.equal(result.results[0].status, EligibilityStatus.BLOCKED);
    assert.equal(result.results[0].reasonCode, EligibilityReasonCode.BLOCKED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: INVALID PHONE
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Invalid phone: Flags invalid phone format and rejects WhatsApp contactability', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Corrupt Phone Diner',
        normalizedName: deduplicationService.normalizeBusinessName('Corrupt Phone Diner'),
        originalPhone: '12345', // clearly too short, invalid
        normalizedPhone: '',
        source: 'google-maps',
        fingerprint: 'corruptphonediner_12345_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T6',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.metrics.invalid, 1);
    assert.equal(result.metrics.eligible, 0);
    assert.equal(result.results[0].eligible, false);
    assert.equal(result.results[0].whatsappContactable, false);
    assert.equal(result.results[0].reasonCode, EligibilityReasonCode.INVALID_PHONE);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: MISSING PHONE BUT VALID BUSINESS
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Missing phone but valid business: Preserved as unique record, marked NOT_CONTACTABLE for WhatsApp', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Website Only Studio',
        normalizedName: deduplicationService.normalizeBusinessName('Website Only Studio'),
        originalPhone: null,
        normalizedPhone: null,
        originalWebsite: 'https://studiowebsite.com',
        canonicalDomain: 'studiowebsite.com',
        originalEmail: 'hello@studiowebsite.com',
        normalizedEmail: 'hello@studiowebsite.com',
        source: 'google-maps',
        fingerprint: 'websiteonlystudio__studiowebsite',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T7',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
      requireWhatsAppContactable: true,
    });

    assert.equal(result.metrics.uniqueRecords, 1, 'Preserves business without destroying it');
    assert.equal(result.metrics.notContactable, 1);
    assert.equal(result.metrics.eligible, 0, 'Cannot proceed to WhatsApp outreach without phone');
    assert.equal(result.results[0].whatsappContactable, false);
    assert.equal(result.results[0].reasonCode, EligibilityReasonCode.NOT_CONTACTABLE);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Tenant isolation: Tenant A data never leaks into Tenant B deduplication checks', async () => {
    const sharedPhone = '+919870001111';

    // Tenant A contacts business with sharedPhone
    const tenantABiz = await prisma.business.create({
      data: {
        userId: testUserIdA,
        name: 'Shared Identity Biz',
        phone: sharedPhone,
        messageSent: true,
        lastMessageAt: new Date(),
        leadStatus: 'CONTACTED',
        fingerprint: 'sharedidentitybiz_9870001111_',
        jobId: 'RUN-P54-TENANTA',
      },
    });

    // Tenant B now discovers this business independently
    const rawBatchTenantB: NormalizedBusinessRecord[] = [
      {
        originalName: 'Shared Identity Biz',
        normalizedName: deduplicationService.normalizeBusinessName('Shared Identity Biz'),
        originalPhone: sharedPhone,
        normalizedPhone: deduplicationService.normalizePhone(sharedPhone),
        source: 'google-maps',
        fingerprint: 'sharedidentitybiz_9870001111_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const resultTenantB = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T8',
      tenantId: TENANT_B,
      runDate: TEST_DATE,
      userId: testUserIdB,
      rawBusinesses: rawBatchTenantB,
    });

    // Cleanup Tenant A record
    await prisma.business.delete({ where: { id: tenantABiz.id } });

    // Tenant B should NOT see Tenant A's contact history
    assert.equal(
      resultTenantB.metrics.alreadyContacted,
      0,
      'Tenant B must not be blocked by Tenant A prior outreach'
    );
    assert.equal(resultTenantB.metrics.eligible, 1, 'Tenant B lead should be eligible');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9: RE-RUN P5.4 (IDEMPOTENCY)
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Re-run P5.4: Running twice on the same candidate set produces identical outcomes without duplicate records', async () => {
    const candidatePhone = '+919821122334';
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Idempotent Bakery',
        normalizedName: deduplicationService.normalizeBusinessName('Idempotent Bakery'),
        originalPhone: candidatePhone,
        normalizedPhone: deduplicationService.normalizePhone(candidatePhone),
        source: 'google-maps',
        fingerprint: 'idempotentbakery_9821122334_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const run1 = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T9',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    const run2 = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T9',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: rawBatch,
    });

    assert.equal(run1.metrics.eligible, run2.metrics.eligible);
    assert.equal(run1.metrics.duplicates, run2.metrics.duplicates);
    assert.equal(run1.eligibleBusinessIds.length, run2.eligibleBusinessIds.length);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10: P5.5 HANDOFF PAYLOAD
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — P5.5 handoff: Produces valid structured handoff payload with traceable metrics', async () => {
    const rawBatch: NormalizedBusinessRecord[] = [
      {
        originalName: 'Eligible P55 Prospect',
        normalizedName: deduplicationService.normalizeBusinessName('Eligible P55 Prospect'),
        originalPhone: '+91 97654 32109',
        normalizedPhone: deduplicationService.normalizePhone('+91 97654 32109'),
        originalEmail: 'info@prospect.com',
        source: 'google-maps',
        fingerprint: 'eligiblep55prospect_9765432109_',
        sources: ['google-maps'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-T10',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      target: 10,
      rawBusinesses: rawBatch,
    });

    assert.equal(result.pipelineRunId, 'RUN-P54-T10');
    assert.equal(result.tenantId, TENANT_A);
    assert.equal(result.status, 'DEDUPLICATION_COMPLETED');
    assert.equal(result.handoffTo, 'P5.5_ANALYSIS_AND_QUALIFICATION');
    assert.equal(result.metrics.eligible, 1);
    assert.equal(result.metrics.recordsReceived, 1);
    assert.ok(result.timestamp);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11: CONTROLLED DATASET VERIFICATION (Section 34)
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Controlled Dataset: Verifies complete heterogeneous batch of 10 distinct record states', async () => {
    // 1. Exact duplicate phone (record 1 & 2)
    // 2. Cross-source duplicate (record 3 & 4)
    // 3. Valid unique business (record 5)
    // 4. Invalid phone (record 6)
    // 5. Missing business name (record 7)
    // 6. Already-contacted business (record 8)
    // 7. Opted-out / Blocked business (record 9)
    // 8. Missing phone record (record 10)

    deduplicationService.registerBlocklist(TENANT_A, {
      phones: ['+919000000009'],
    });

    // Create an existing contacted record in DB
    const contactedPhone = '+919000000008';
    const dbContacted = await prisma.business.create({
      data: {
        userId: testUserIdA,
        name: 'Controlled Contacted Business',
        phone: contactedPhone,
        messageSent: true,
        lastMessageAt: new Date(),
        leadStatus: 'CONTACTED',
        fingerprint: 'controlledcontacted_9000000008_',
        jobId: 'RUN-P54-CTRL',
      },
    });

    const controlledBatch: NormalizedBusinessRecord[] = [
      // 1 & 2: Exact duplicate
      {
        originalName: 'Exact Duplicate A',
        normalizedName: 'exact duplicate a',
        originalPhone: '+919000000001',
        normalizedPhone: '+919000000001',
        source: 'source-1',
        fingerprint: 'fp_exact_1',
        sources: ['source-1'],
        sourceUrls: [],
      },
      {
        originalName: 'Exact Duplicate B',
        normalizedName: 'exact duplicate b',
        originalPhone: '+919000000001',
        normalizedPhone: '+919000000001',
        source: 'source-1',
        fingerprint: 'fp_exact_2',
        sources: ['source-1'],
        sourceUrls: [],
      },
      // 3 & 4: Cross-source duplicate
      {
        originalName: 'Cross Source Prime',
        normalizedName: 'cross source prime',
        originalPhone: '+919000000003',
        normalizedPhone: '+919000000003',
        source: 'source-google',
        fingerprint: 'fp_cross_1',
        sources: ['source-google'],
        sourceUrls: [],
      },
      {
        originalName: 'Cross Source Copy',
        normalizedName: 'cross source copy',
        originalPhone: '+919000000003',
        normalizedPhone: '+919000000003',
        originalWebsite: 'https://cross-source.in',
        canonicalDomain: 'cross-source.in',
        source: 'source-yellow',
        fingerprint: 'fp_cross_2',
        sources: ['source-yellow'],
        sourceUrls: [],
      },
      // 5: Valid unique business
      {
        originalName: 'Valid Unique Corp',
        normalizedName: 'valid unique corp',
        originalPhone: '+919000000005',
        normalizedPhone: '+919000000005',
        source: 'source-google',
        fingerprint: 'fp_unique_5',
        sources: ['source-google'],
        sourceUrls: [],
      },
      // 6: Invalid phone
      {
        originalName: 'Invalid Phone Co',
        normalizedName: 'invalid phone co',
        originalPhone: '000',
        normalizedPhone: '',
        source: 'source-google',
        fingerprint: 'fp_invalid_6',
        sources: ['source-google'],
        sourceUrls: [],
      },
      // 7: Missing business name
      {
        originalName: '',
        normalizedName: '',
        originalPhone: '+919000000007',
        normalizedPhone: '+919000000007',
        source: 'source-google',
        fingerprint: 'fp_missing_7',
        sources: ['source-google'],
        sourceUrls: [],
      },
      // 8: Already contacted
      {
        originalName: 'Controlled Contacted Business',
        normalizedName: 'controlled contacted business',
        originalPhone: contactedPhone,
        normalizedPhone: contactedPhone,
        source: 'source-google',
        fingerprint: 'controlledcontacted_9000000008_',
        sources: ['source-google'],
        sourceUrls: [],
      },
      // 9: Opted out / Blocked
      {
        originalName: 'Blocked Target Co',
        normalizedName: 'blocked target co',
        originalPhone: '+919000000009',
        normalizedPhone: '+919000000009',
        source: 'source-google',
        fingerprint: 'fp_blocked_9',
        sources: ['source-google'],
        sourceUrls: [],
      },
      // 10: Missing phone
      {
        originalName: 'No Phone Agency',
        normalizedName: 'no phone agency',
        originalPhone: null,
        normalizedPhone: null,
        originalWebsite: 'https://nophone.com',
        canonicalDomain: 'nophone.com',
        source: 'source-google',
        fingerprint: 'fp_nophone_10',
        sources: ['source-google'],
        sourceUrls: [],
      },
    ];

    const result = await deduplicationService.executeDeduplication({
      pipelineRunId: 'RUN-P54-CTRL-DATASET',
      tenantId: TENANT_A,
      runDate: TEST_DATE,
      userId: testUserIdA,
      rawBusinesses: controlledBatch,
      requireWhatsAppContactable: true,
    });

    await prisma.business.delete({ where: { id: dbContacted.id } });

    assert.equal(result.metrics.recordsReceived, 10, 'Received all 10 records');
    assert.equal(result.metrics.duplicates, 2, '2 duplicates detected (exact + cross-source)');
    assert.equal(result.metrics.invalid, 2, '2 invalid records (missing name + invalid phone)');
    assert.equal(result.metrics.alreadyContacted, 1, '1 already contacted record');
    assert.equal(result.metrics.blocked, 1, '1 blocked record');
    assert.equal(result.metrics.notContactable, 1, '1 missing phone record');
    assert.equal(result.metrics.eligible, 3, '3 eligible records (Exact Canonical, Cross Canonical, Unique)');
  });
});
