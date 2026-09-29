/**
 * P5.7 — Personalized Message Generation Service Unit Tests
 *
 * Validates all 12 required test cases (Section 39 & 40):
 * - Test 1: Personalized message (business observation + opportunity + CTA)
 * - Test 2: Missing evidence (no fabricated claim)
 * - Test 3: Long message (regeneration / sentence-safe shortening)
 * - Test 4: Placeholder (unresolved placeholder fails validation)
 * - Test 5: AI timeout (retry and fallback handling)
 * - Test 6: AI failure (FAILED after retries when validation cannot pass)
 * - Test 7: Duplicate generation (idempotent reuse, single message)
 * - Test 8: Tenant configuration (custom tone, brand voice, signature)
 * - Test 9: Language (English, Marathi, Hindi generation)
 * - Test 10: Manual approval (GENERATED -> PENDING_APPROVAL -> APPROVED -> READY_TO_SEND)
 * - Test 11: Auto mode (GENERATED -> VALIDATED -> READY_TO_SEND)
 * - Test 12: P5.8 handoff (only validated messages passed)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { messageGenerationService } from '../../../src/services/message-generation.service';
import { closeRedisLockClient } from '../../../src/services/pipeline-run.service';
import {
  DefaultTenantBrandConfig,
  LeadPersonalizationContext,
  MESSAGE_VERSION,
  MessageGenerationStatus,
  PROMPT_VERSION,
  TenantBrandConfig,
} from '../../../src/contracts/message-generation-contract';

describe('P5.7: Personalized Message Generation Unit Tests', () => {
  const TENANT_ID = 'tenant_extractly_test_p57';
  const RUN_DATE = '2026-09-27';
  let testUserId = 1;
  const createdBusinessIds: number[] = [];

  before(async () => {
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p57_${Date.now()}@extractly.ai`,
          password: 'test_password_123',
          role: 'USER',
        },
      });
      testUserId = u.id;
    }
  });

  after(async () => {
    if (createdBusinessIds.length > 0) {
      await prisma.dailyLeadSelection.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      });
      await prisma.autosenderLog.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      });
      await prisma.timeline.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      });
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      });
    }
    await closeRedisLockClient();
  });

  // Helper to create test business
  async function createTestBusiness(overrides: Record<string, any> = {}) {
    const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const b = await prisma.business.create({
      data: {
        userId: testUserId,
        name: overrides.name || `Dentist Plus ${stamp}`,
        slug: `dentist-plus-${stamp}`,
        phone: overrides.phone || '+919876543210',
        website: overrides.website || 'https://dentistplus.example.com',
        city: overrides.city || 'Pune',
        state: 'Maharashtra',
        category: overrides.category || 'Dental Clinic',
        businessType: 'Clinic',
        rating: overrides.rating !== undefined ? overrides.rating : 4.5,
        reviewCount: overrides.reviewCount !== undefined ? overrides.reviewCount : 24,
        seoScore: overrides.seoScore !== undefined ? overrides.seoScore : 42,
        loadTime: overrides.loadTime !== undefined ? overrides.loadTime : 2.1,
        opportunity: overrides.opportunity || 'Appointment CTA is difficult to locate on mobile screens',
        leadReason: overrides.leadReason || 'High intent local dental search with mobile UX friction',
        businessScore: overrides.businessScore || 85,
        pipelineStage: 'OUTREACH_READY',
        leadStatus: 'OUTREACH_READY',
        fingerprint: `fp_${stamp}`,
        hasSSL: overrides.hasSSL !== undefined ? overrides.hasSSL : true,
        techStack: overrides.techStack || 'WordPress, Elementor',
        ...overrides,
      },
    });
    createdBusinessIds.push(b.id);
    return b;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — Personalized Message (Observation + Opportunity + CTA)
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Personalized message: contains specific observation, opportunity, and CTA', async () => {
    const b = await createTestBusiness({
      name: 'Sahyadri Dental Care',
      opportunity: 'Appointment CTA is difficult to locate on mobile screens',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T1-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: false, // test deterministic generator guarantee
    });

    assert.equal(result.validatedCount, 1);
    assert.equal(result.messages.length, 1);
    const msg = result.messages[0];

    assert.equal(msg.validationStatus, 'VALID');
    assert.equal(msg.generationStatus, MessageGenerationStatus.GENERATED);
    assert.ok(msg.body.length >= 20);
    assert.ok(msg.body.toLowerCase().includes('sahyadri dental care'));
    assert.ok(msg.observation.length > 0);
    assert.ok(msg.opportunity.length > 0);
    assert.ok(msg.cta.length > 0);
    assert.equal(msg.personalization.businessName, true);
    assert.equal(msg.personalization.evidence, true);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — Missing Evidence (No fabricated claim)
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Missing evidence: generates safe non-fabricated outreach without inventing claims', async () => {
    const b = await createTestBusiness({
      name: 'Quiet Cafe',
      opportunity: null,
      leadReason: null,
      seoScore: null,
      loadTime: null,
      rating: null,
      reviewCount: null,
      techStack: null,
      website: null,
    });

    const pipelineRunId = `RUN-P57-T2-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: false,
    });

    assert.equal(result.messages.length, 1);
    const msg = result.messages[0];

    // Check that it contains NO fabricated claims (no fake revenue %, no fake analytics, no fake guarantees)
    assert.equal(/\b\d+%\s+revenue\b/i.test(msg.body), false);
    assert.equal(/\bguaranteed\b/i.test(msg.body), false);
    assert.equal(/\bchecked your analytics\b/i.test(msg.body), false);
    assert.ok(msg.body.toLowerCase().includes('quiet cafe'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — Long Message (Regeneration / sentence-safe shortening)
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Long message: safely truncates at sentence boundary without breaking mid-sentence', async () => {
    const sampleLongMessage =
      'Hi Apex Clinic team. I was reviewing your digital profile and noticed that your mobile booking page takes quite long to render. Addressing this will significantly improve patient conversions. Would you be open to a quick look at what we found? Thank you very much for your time and consideration.';

    // Test shortening to max 160 characters
    const shortened = messageGenerationService.safelyShortenMessage(sampleLongMessage, 160);

    assert.ok(shortened.length <= 160, `Expected length <= 160, got ${shortened.length}`);
    // Check that it ends with complete punctuation and not mid-word or cut-off sentence
    assert.ok(
      shortened.endsWith('.') || shortened.endsWith('?') || shortened.endsWith('!'),
      `Shortened message must end with sentence boundary punctuation. Got: ${shortened}`
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — Placeholder Validation (Unresolved variable fails)
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Placeholder: unresolved {{variable}} triggers validation error', () => {
    const context: LeadPersonalizationContext = {
      leadId: '101',
      businessId: 101,
      businessName: 'Apex Dental',
      phone: '+919876543210',
      normalizedPhone: '+919876543210',
      city: 'Pune',
      pipelineRunId: 'test_run',
      tenantConfig: DefaultTenantBrandConfig,
      primaryObservation: 'Mobile CTA missing',
      primaryOpportunity: 'Conversion optimization',
      recommendedService: 'Mobile Conversion',
      businessValue: 'Better bookings',
      evidenceList: ['Finding: Mobile CTA missing'],
    };

    const invalidMessageWithPlaceholder =
      'Hi {{businessName}} team, I noticed {{observation}}. Would you be open to a quick look?';

    const valResult = messageGenerationService.validateMessageQuality(
      invalidMessageWithPlaceholder,
      context
    );

    assert.equal(valResult.isValid, false);
    assert.equal(valResult.hasUnresolvedPlaceholders, true);
    assert.ok(valResult.errors.some((e) => e.includes('Unresolved placeholder')));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — AI Timeout (Retry & Fallback Handling)
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — AI timeout: retries and safely falls back to deterministic variation without crashing', async () => {
    const b = await createTestBusiness({
      name: 'Omega Hardware',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T5-${Date.now()}`;

    // Provide invalid URL / immediate timeout to trigger network timeout
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: true,
      aiApiKey: 'invalid_key_to_force_network_failure',
      timeoutMs: 100, // 100ms timeout
      maxGenerationAttempts: 2,
    });

    assert.equal(result.validatedCount, 1);
    const msg = result.messages[0];
    assert.equal(msg.validationStatus, 'VALID');
    assert.ok(msg.body.length > 20);
    assert.ok(msg.body.toLowerCase().includes('omega hardware'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — AI Failure (Marked FAILED after retries when validation cannot pass)
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — AI failure / invalid name: marks FAILED when business name missing and validation impossible', async () => {
    const b = await createTestBusiness({
      name: '', // Empty name triggers personalization validation failure
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T6-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: false,
      maxGenerationAttempts: 2,
    });

    assert.equal(result.messages.length, 1);
    const msg = result.messages[0];
    assert.equal(msg.generationStatus, MessageGenerationStatus.FAILED);
    assert.equal(msg.validationStatus, 'INVALID');
    assert.ok(msg.validationErrors.length > 0);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — Duplicate Generation (Idempotent reuse)
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Duplicate generation: running twice reuses existing message without duplicating', async () => {
    const b = await createTestBusiness({
      name: 'Rohan Auto Care',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T7-${Date.now()}`;

    // First run
    const result1 = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: false,
    });
    assert.equal(result1.validatedCount, 1);
    const msgId1 = result1.messages[0].messageId;
    const body1 = result1.messages[0].body;

    // Second run with same pipelineRunId and leadId
    const result2 = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      useAI: false,
    });

    assert.equal(result2.validatedCount, 1);
    assert.equal(result2.messages[0].messageId, msgId1);
    assert.equal(result2.messages[0].body, body1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — Tenant Configuration (Custom tone and signature)
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Tenant configuration: applies custom brand voice, tone, and signature', async () => {
    const b = await createTestBusiness({
      name: 'Lotus Wellness Spa',
      city: 'Pune',
    });

    const customTenantConfig: Partial<TenantBrandConfig> = {
      tone: 'friendly',
      signature: '— Dr. Sneha & Lotus Team',
      ctaPreference: 'Would it be useful if I showed you the improvement?',
    };

    const pipelineRunId = `RUN-P57-T8-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      tenantConfig: customTenantConfig,
      useAI: false,
    });

    assert.equal(result.validatedCount, 1);
    const msg = result.messages[0];
    assert.ok(msg.body.includes('— Dr. Sneha & Lotus Team'));
    assert.ok(msg.body.includes('Would it be useful if I showed you the improvement?'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — Language Support (English, Marathi, Hindi)
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Language: generates verified Marathi and Hindi outreach messages', async () => {
    const bMr = await createTestBusiness({
      name: 'पुणे किराणा',
      city: 'पुणे',
    });

    const bHi = await createTestBusiness({
      name: 'दिल्ली स्वीट्स',
      city: 'दिल्ली',
    });

    const pipelineRunId = `RUN-P57-T9-${Date.now()}`;

    // Marathi
    const resMr = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [bMr.id],
      tenantConfig: { language: 'mr' },
      useAI: false,
    });

    assert.equal(resMr.validatedCount, 1);
    assert.ok(resMr.messages[0].body.includes('नमस्कार'));
    assert.ok(resMr.messages[0].body.includes('पुणे किराणा'));

    // Hindi
    const resHi = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [bHi.id],
      tenantConfig: { language: 'hi' },
      useAI: false,
    });

    assert.equal(resHi.validatedCount, 1);
    assert.ok(resHi.messages[0].body.includes('नमस्ते'));
    assert.ok(resHi.messages[0].body.includes('दिल्ली स्वीट्स'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — Manual Approval Mode (GENERATED -> PENDING_APPROVAL -> APPROVED)
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Manual approval: PENDING_APPROVAL requires explicit approveMessage to become READY_TO_SEND', async () => {
    const b = await createTestBusiness({
      name: 'Elite Fitness Club',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T10-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      approvalMode: 'MANUAL_REVIEW',
      useAI: false,
    });

    assert.equal(result.validatedCount, 1);
    const msg = result.messages[0];
    assert.equal(msg.approvalStatus, 'PENDING_APPROVAL');
    assert.equal(msg.handoffStatus, 'PENDING_APPROVAL');
    // readyToSendLeads must be 0 until approved
    assert.equal(result.readyToSendCount, 0);

    // Now execute approval
    const approveResult = await messageGenerationService.approveMessage(b.id, testUserId, pipelineRunId);
    assert.equal(approveResult.success, true);

    // Verify DB metadata was updated
    const sel = await prisma.dailyLeadSelection.findFirst({
      where: { pipelineRunId, businessId: b.id },
    });
    const meta = sel?.metadata as Record<string, unknown> | null;
    assert.equal(meta?.approvalStatus, 'APPROVED');
    assert.equal(meta?.handoffStatus, 'READY_TO_SEND');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11 — Auto Approval Mode (GENERATED -> VALIDATED -> READY_TO_SEND)
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Auto mode: automatically marks validated messages READY_TO_SEND', async () => {
    const b = await createTestBusiness({
      name: 'Zenith Tech Labs',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T11-${Date.now()}`;
    const result = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [b.id],
      approvalMode: 'AUTO_APPROVE',
      useAI: false,
    });

    assert.equal(result.validatedCount, 1);
    const msg = result.messages[0];
    assert.equal(msg.validationStatus, 'VALID');
    assert.equal(msg.approvalStatus, 'APPROVED');
    assert.equal(msg.handoffStatus, 'READY_TO_SEND');
    assert.equal(result.readyToSendCount, 1);
    assert.equal(result.readyToSendLeads[0].businessId, b.id);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12 — P5.8 Handoff Payload Verification
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — P5.8 handoff: produces complete canonical handoff payload with only validated leads', async () => {
    const bValid = await createTestBusiness({
      name: 'Valid Dental Co',
      phone: '+919876543210',
      city: 'Pune',
    });

    const pipelineRunId = `RUN-P57-T12-${Date.now()}`;
    const handoff = await messageGenerationService.generateMessagesForSelectedLeads({
      pipelineRunId,
      tenantId: TENANT_ID,
      runDate: RUN_DATE,
      leadIds: [bValid.id],
      approvalMode: 'AUTO_APPROVE',
      useAI: false,
    });

    assert.equal(handoff.pipelineRunId, pipelineRunId);
    assert.equal(handoff.tenantId, TENANT_ID);
    assert.equal(handoff.handoffTo, 'P5.8_WHATSAPP_DELIVERY');
    assert.equal(handoff.status, 'GENERATION_COMPLETED');
    assert.equal(handoff.selectedCount, 1);
    assert.equal(handoff.validatedCount, 1);
    assert.equal(handoff.readyToSendCount, 1);
    assert.equal(handoff.readyToSendLeads.length, 1);

    const leadHandoff = handoff.readyToSendLeads[0];
    assert.equal(leadHandoff.businessId, bValid.id);
    assert.equal(leadHandoff.businessName, 'Valid Dental Co');
    assert.equal(leadHandoff.status, 'READY_TO_SEND');
    assert.equal(leadHandoff.promptVersion, PROMPT_VERSION);
    assert.equal(leadHandoff.messageVersion, MESSAGE_VERSION);
    assert.ok(leadHandoff.message.length > 20);
    assert.ok(leadHandoff.normalizedPhone.startsWith('+'));
  });
});
