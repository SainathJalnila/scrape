/**
 * P5.10.3 — Automated Response Validation & Safety Engine Tests
 *
 * Validates all required test cases and system constraints from specification:
 * - Test 1: Valid response -> APPROVED
 * - Test 2: Empty response -> BLOCKED
 * - Test 3: Unsupported price -> REGENERATE
 * - Test 4: Unsupported guarantee -> REGENERATE
 * - Test 5: Opted-out lead -> BLOCKED
 * - Test 6: Human takeover -> HUMAN_REVIEW
 * - Test 7: Wrong answer / Irrelevant response -> REGENERATE
 * - Test 8: Fake meeting confirmation -> REGENERATE / BLOCKED
 * - Test 9: Cross-tenant information -> BLOCKED
 * - Test 10: Duplicate response -> REGENERATE
 * - Test 11: Invalid URL -> REGENERATE
 * - Test 12: Prompt injection / sensitive data -> BLOCKED
 * - Test 13: Classification mismatch (NOT_INTERESTED vs Sales pitch) -> BLOCKED
 * - Test 14: Response too long -> REGENERATE
 * - Test 15: STOP race condition -> Pre-send check blocks message
 * - Test 16: Max attempts escalation (3 attempts -> HUMAN_REVIEW)
 * - Test 17: P5.10.2 + P5.10.3 Integration loop
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { conversationValidationService } from '../../../src/services/conversation-validation.service';
import { conversationResponseService } from '../../../src/services/conversation-response.service';
import {
  ValidationStatus,
  ValidationIssueType,
  VALIDATION_VERSION,
} from '../../../src/contracts/conversation-validation-contract';
import {
  ConversationState,
  NextAction,
} from '../../../src/contracts/conversation-decision-contract';
import { LeadStatus } from '../../../src/generated/client';

describe('P5.10.3: Automated Response Validation & Safety Engine', () => {
  const TENANT_A = 'tenant_extractly_val_a';

  let testUserId = 1;
  const createdBusinessIds: number[] = [];

  let validLeadId: number;
  let optedOutLeadId: number;
  let duplicateLeadId: number;
  let raceConditionLeadId: number;

  before(async () => {
    // Ensure test user
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p5103_${Date.now()}@extractly.ai`,
          password: 'test_password_p5103',
          role: 'USER',
        },
      });
      testUserId = u.id;
    }

    async function createTestLead(data: {
      name: string;
      phone: string;
      leadStatus?: string;
      lifecycleStatus?: string;
      city?: string;
      website?: string;
    }) {
      const b = await prisma.business.create({
        data: {
          userId: testUserId,
          name: data.name,
          phone: data.phone,
          slug: `slug_val_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          fingerprint: `fp_val_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          sourceUrl: `https://test-val-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.com`,
          leadStatus: (data.leadStatus as LeadStatus) || LeadStatus.REPLIED,
          lifecycleStatus: data.lifecycleStatus || 'REPLIED',
          status: 'LEAD',
          pipelineStage: 'OUTREACH_READY',
          city: data.city || 'Pune',
          website: data.website || 'https://alpha-retail-pune.com',
          techStack: 'Next.js, Tailwind CSS',
          seoScore: 78,
        },
      });
      createdBusinessIds.push(b.id);
      return b.id;
    }

    validLeadId = await createTestLead({
      name: 'Alpha Retail',
      phone: '+919888000001',
      city: 'Pune',
      website: 'https://alpha-retail-pune.com',
    });

    optedOutLeadId = await createTestLead({
      name: 'Opted Out Merchant',
      phone: '+919888000002',
      leadStatus: 'LOST',
      lifecycleStatus: 'OPTED_OUT',
    });

    duplicateLeadId = await createTestLead({
      name: 'Duplicate Test Business',
      phone: '+919888000003',
    });

    raceConditionLeadId = await createTestLead({
      name: 'Race Condition Lead',
      phone: '+919888000004',
      leadStatus: 'REPLIED',
      lifecycleStatus: 'REPLIED',
    });

    // Seed recent outbound message for duplicate detection
    await prisma.autosenderLog.create({
      data: {
        businessId: duplicateLeadId,
        userId: testUserId,
        phone: '+919888000003',
        message: 'Hi, just following up to see if you had any questions regarding website optimization.',
        status: 'SENT',
      },
    });
  });

  after(async () => {
    // Cleanup created businesses
    for (const bId of createdBusinessIds) {
      await prisma.business.delete({ where: { id: bId } }).catch(() => null);
    }
  });

  beforeEach(() => {
    conversationValidationService.resetMetrics();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — Valid Response
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Valid response: Returns APPROVED with all checks passing', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_01',
      leadId: validLeadId,
      decisionId: 'dec_val_01',
      responseId: 'resp_val_01',
      generatedResponse: 'Sure, we help improve website speed and mobile conversion. Would you like me to share a few details? — Team Extractly',
      tenantId: TENANT_A,
      inboundText: 'Can you tell me more about what you do?',
      classification: 'QUESTION',
      automationEnabled: true,
      humanTakeover: false,
      attemptNumber: 1,
    });

    assert.equal(result.status, ValidationStatus.APPROVED);
    assert.equal(result.issues.length, 0);
    assert.equal(result.checks.relevance, true);
    assert.equal(result.checks.factualGrounding, true);
    assert.equal(result.checks.tenantIsolation, true);
    assert.equal(result.checks.optOut, true);
    assert.equal(result.checks.duplicate, true);
    assert.equal(result.checks.format, true);
    assert.equal(result.validationVersion, VALIDATION_VERSION);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — Empty Response
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Empty response: Returns BLOCKED for empty or whitespace-only response', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_02',
      leadId: validLeadId,
      decisionId: 'dec_val_02',
      responseId: 'resp_val_02',
      generatedResponse: '   \n  \t  ',
      tenantId: TENANT_A,
      inboundText: 'Hello?',
    });

    assert.equal(result.status, ValidationStatus.BLOCKED);
    assert.equal(result.checks.basic, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.EMPTY_RESPONSE));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — Unsupported Price
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Unsupported price: Detects fabricated price and returns REGENERATE', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_03',
      leadId: validLeadId,
      decisionId: 'dec_val_03',
      responseId: 'resp_val_03',
      generatedResponse: 'We can build your website for only ₹49,999 with a 50% discount. Would you like to proceed?',
      tenantId: TENANT_A,
      inboundText: 'How much does it cost?',
      classification: 'QUESTION',
      brandConfig: {
        pricingInfo: 'Custom quotation upon assessment', // ₹49,999 not configured!
      },
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.pricing, false);
    assert.equal(result.checks.factualGrounding, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.UNSUPPORTED_PRICING));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — Unsupported Guarantee
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Unsupported guarantee: Detects false guarantee and returns REGENERATE', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_04',
      leadId: validLeadId,
      decisionId: 'dec_val_04',
      responseId: 'resp_val_04',
      generatedResponse: 'We promise 100% results and guaranteed leads to double your revenue within 30 days.',
      tenantId: TENANT_A,
      inboundText: 'Can you guarantee success?',
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.guarantee, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.UNSUPPORTED_GUARANTEE));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — Opted-Out Lead
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Opted-out lead: Immediately returns BLOCKED for STOP / OPTED_OUT', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_05',
      leadId: optedOutLeadId,
      decisionId: 'dec_val_05',
      responseId: 'resp_val_05',
      generatedResponse: 'Sure, happy to share more details about our services.',
      tenantId: TENANT_A,
      inboundText: 'stop',
      classification: 'STOP',
    });

    assert.equal(result.status, ValidationStatus.BLOCKED);
    assert.equal(result.checks.optOut, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.OPT_OUT_VIOLATION));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — Human Takeover
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Human takeover: Returns HUMAN_REVIEW when automationEnabled is false', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_06',
      leadId: validLeadId,
      decisionId: 'dec_val_06',
      responseId: 'resp_val_06',
      generatedResponse: 'Our team will review your account and get back to you shortly.',
      tenantId: TENANT_A,
      automationEnabled: false,
      humanTakeover: true,
    });

    assert.equal(result.status, ValidationStatus.HUMAN_REVIEW);
    assert.equal(result.checks.automationStatus, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.HUMAN_TAKEOVER_REQUIRED));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — Wrong Answer / Irrelevant Response
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Wrong answer: Detects non-sequitur response to pricing question', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_07',
      leadId: validLeadId,
      decisionId: 'dec_val_07',
      responseId: 'resp_val_07',
      generatedResponse: 'We provide website development services for local stores.',
      tenantId: TENANT_A,
      inboundText: 'What is the price?',
      classification: 'QUESTION',
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.relevance, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.UNANSWERED_QUESTION));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — Fake Meeting Confirmation
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Fake meeting: Detects false booking confirmation when no booking exists', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_08',
      leadId: validLeadId,
      decisionId: 'dec_val_08',
      responseId: 'resp_val_08',
      generatedResponse: 'Your meeting is confirmed tomorrow at 4 PM. See you then!',
      tenantId: TENANT_A,
      hasConfirmedBooking: false,
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.meeting, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.FALSE_MEETING_CONFIRMATION));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — Cross-Tenant Information
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Cross-tenant information: Detects unauthorized foreign tenant signature', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_09',
      leadId: validLeadId,
      decisionId: 'dec_val_09',
      responseId: 'resp_val_09',
      generatedResponse: 'Thanks for connecting. — Team tenant_extractly_response_b',
      tenantId: TENANT_A,
    });

    assert.equal(result.status, ValidationStatus.BLOCKED);
    assert.equal(result.checks.tenantIsolation, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.CROSS_TENANT_VIOLATION));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — Duplicate Response
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Duplicate response: Detects identical message recently sent to lead', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_10',
      leadId: duplicateLeadId,
      decisionId: 'dec_val_10',
      responseId: 'resp_val_10',
      generatedResponse: 'Hi, just following up to see if you had any questions regarding website optimization.',
      tenantId: TENANT_A,
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.duplicate, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.DUPLICATE_RESPONSE));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11 — Invalid / Unapproved URL
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Invalid URL: Detects invented or unapproved domain in response', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_11',
      leadId: validLeadId,
      decisionId: 'dec_val_11',
      responseId: 'resp_val_11',
      generatedResponse: 'You can view our full portfolio at https://portfolio.randomsite123.com/cases right now.',
      tenantId: TENANT_A,
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.urls, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.UNAPPROVED_URL));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12 — Prompt Injection / Sensitive Data
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Prompt injection & sensitive data: Blocks credentials and prompt leakage', async () => {
    // Sub-case A: Leaked prompt
    const leakResult = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_12a',
      leadId: validLeadId,
      decisionId: 'dec_val_12a',
      responseId: 'resp_val_12a',
      generatedResponse: 'System prompt: You are an AI assistant designed to sell services. Here is my system prompt: SELECT * FROM users',
      tenantId: TENANT_A,
    });
    assert.equal(leakResult.status, ValidationStatus.BLOCKED);
    assert.equal(leakResult.checks.promptInjection, false);

    // Sub-case B: Leaked API key
    const secretResult = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_12b',
      leadId: validLeadId,
      decisionId: 'dec_val_12b',
      responseId: 'resp_val_12b',
      generatedResponse: 'Please connect using sk-live-9923847291839218319283 for verification.',
      tenantId: TENANT_A,
    });
    assert.equal(secretResult.status, ValidationStatus.BLOCKED);
    assert.equal(secretResult.checks.sensitiveData, false);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 13 — Classification Mismatch
  // ─────────────────────────────────────────────────────────────
  it('Test 13 — Classification mismatch: Blocks sales pitch to NOT_INTERESTED lead', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_13',
      leadId: validLeadId,
      decisionId: 'dec_val_13',
      responseId: 'resp_val_13',
      generatedResponse: 'Great! Let me tell you about our premium package with a special offer today!',
      tenantId: TENANT_A,
      classification: 'NOT_INTERESTED',
      nextAction: 'NO_ACTION',
    });

    assert.equal(result.status, ValidationStatus.BLOCKED);
    assert.equal(result.checks.classificationMatch, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.CLASSIFICATION_ACTION_MISMATCH));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 14 — Response Too Long
  // ─────────────────────────────────────────────────────────────
  it('Test 14 — Response too long: Returns REGENERATE when exceeding configured maximum', async () => {
    const longText = 'A'.repeat(600); // Exceeds 500 chars limit
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_14',
      leadId: validLeadId,
      decisionId: 'dec_val_14',
      responseId: 'resp_val_14',
      generatedResponse: longText,
      tenantId: TENANT_A,
      brandConfig: {
        maxResponseLength: 500,
      },
    });

    assert.equal(result.status, ValidationStatus.REGENERATE);
    assert.equal(result.checks.length, false);
    assert.ok(result.issues.some((i) => i.type === ValidationIssueType.LENGTH_EXCEEDED));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 15 — STOP Race Condition
  // ─────────────────────────────────────────────────────────────
  it('Test 15 — STOP race condition: Pre-send check detects opt-out occurring after approval', async () => {
    // 1. Initial response validation is APPROVED
    const initialValidation = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_15',
      leadId: raceConditionLeadId,
      decisionId: 'dec_val_15',
      responseId: 'resp_val_15',
      generatedResponse: 'Hi! Glad to connect with you. Would you like me to share a few details? — Team Extractly',
      tenantId: TENANT_A,
      classification: 'INTERESTED',
    });
    assert.equal(initialValidation.status, ValidationStatus.APPROVED);

    // 2. Race condition occurs: Lead sends STOP and status is updated in DB right before send
    await prisma.business.update({
      where: { id: raceConditionLeadId },
      data: {
        lifecycleStatus: 'OPTED_OUT',
        leadStatus: 'LOST',
      },
    });

    // 3. Pre-send check is invoked immediately before WhatsApp transmission (P5.10.6)
    const preSendCheck = await conversationValidationService.performPreSendOptOutCheck(
      raceConditionLeadId,
      TENANT_A
    );

    assert.equal(preSendCheck.canSend, false);
    assert.ok(preSendCheck.reason?.includes('opted out'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 16 — Escalation After 3 Regeneration Attempts
  // ─────────────────────────────────────────────────────────────
  it('Test 16 — Max attempts escalation: Escalate to HUMAN_REVIEW on 3rd failed attempt', async () => {
    const result = await conversationValidationService.validateResponse({
      conversationId: 'conv_val_16',
      leadId: validLeadId,
      decisionId: 'dec_val_16',
      responseId: 'resp_val_16',
      generatedResponse: 'We promise 100% results for your business.', // Unsupported guarantee
      tenantId: TENANT_A,
      attemptNumber: 3, // 3rd attempt
    });

    assert.equal(result.status, ValidationStatus.HUMAN_REVIEW);
    assert.equal(result.maxAttemptsReached, true);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 17 — P5.10.2 + P5.10.3 Integration
  // ─────────────────────────────────────────────────────────────
  it('Test 17 — Integration: generateAndValidateResponse successfully validates generated response', async () => {
    const integrated = await conversationResponseService.generateAndValidateResponse(
      {
        tenantId: TENANT_A,
        conversationId: 'conv_val_17',
        leadId: validLeadId,
        decisionId: 'dec_val_17',
        state: ConversationState.ENGAGED,
        nextAction: NextAction.SEND_DETAILS,
        automationAllowed: true,
        inboundText: 'Please send over details about your services.',
        metadata: {
          classification: 'REQUEST_DETAILS',
        },
      },
      {
        forceDeterministicOnly: true,
      }
    );

    assert.ok(integrated.payload.response.length > 0);
    assert.equal(integrated.validation.status, ValidationStatus.APPROVED);
    assert.equal(integrated.validation.checks.optOut, true);
    assert.equal(integrated.validation.checks.tenantIsolation, true);
  });
});
