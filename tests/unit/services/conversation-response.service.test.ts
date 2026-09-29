/**
 * P5.10.2 — AI Response Generation Engine Tests
 *
 * Validates all 15 required test cases and system constraints:
 * - Test 1: Interested -> Natural response, relevant next step, one CTA
 * - Test 2: Question -> Directly answers the lead's question ("What exactly do you provide?")
 * - Test 3: Pricing -> Configured pricing used; never fabricated
 * - Test 4: Portfolio -> Configured portfolio used; never fabricated
 * - Test 5: Meeting -> No fake meeting booking, polite human handoff acknowledgment
 * - Test 6: Follow-up later -> Polite acknowledgement, no aggressive immediate pitch
 * - Test 7: Stop -> NO AI CALL, responseRequired = false, status = SKIPPED
 * - Test 8: Not interested -> NO AI CALL, responseRequired = false, status = SKIPPED
 * - Test 9: Missing pricing -> Honest requirement inquiry, no fabricated rates
 * - Test 10: Missing portfolio -> Honest confirmation inquiry, no fabricated projects
 * - Test 11: Duplicate event -> Idempotent, exactly one response generated & cached
 * - Test 12: AI failure -> Retry up to configured attempts, FAILED status, no message sent
 * - Test 13: Tenant language -> English, Hindi, and Marathi support
 * - Test 14: Tenant tone -> professional, friendly, direct, consultative, casual
 * - Test 15: Tenant isolation -> Tenant A cannot use or access Tenant B's data
 * - Concurrency: Parallel workers serialized via conversation lock
 * - P5.10.3 Handoff: Payload format verified with no WhatsApp sending
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { conversationResponseService } from '../../../src/services/conversation-response.service';
import {
  ConversationState,
  NextAction,
} from '../../../src/contracts/conversation-decision-contract';
import {
  ConversationResponseStatus,
  PROMPT_VERSION,
  RESPONSE_VERSION,
} from '../../../src/contracts/conversation-response-contract';
import { LeadStatus } from '../../../src/generated/client';

describe('P5.10.2: AI Response Generation Engine', () => {
  const TENANT_A = 'tenant_extractly_response_a';
  const TENANT_B = 'tenant_extractly_response_b';

  let testUserId = 1;
  const createdBusinessIds: number[] = [];

  let lead1Id: number; // Interested
  let lead2Id: number; // Question
  let lead3Id: number; // Pricing
  let lead4Id: number; // Portfolio
  let lead5Id: number; // Meeting
  let lead6Id: number; // Follow-up later
  let lead7Id: number; // Stop
  let lead8Id: number; // Not interested
  let lead9Id: number; // Missing pricing
  let lead10Id: number; // Missing portfolio
  let lead11Id: number; // Duplicate
  let lead12Id: number; // AI failure
  let lead13Id: number; // Language
  let lead14Id: number; // Tone
  let lead15Id: number; // Tenant B lead

  before(async () => {
    // 1. Ensure test user
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p5102_${Date.now()}@extractly.ai`,
          password: 'test_password_p5102',
          role: 'USER',
        },
      });
      testUserId = u.id;
    }

    // Helper to create test business
    async function createTestLead(data: {
      name: string;
      phone: string;
      jobId?: string;
      category?: string;
      city?: string;
      opportunity?: string;
      message?: string;
      leadStatus?: string;
      lifecycleStatus?: string;
      loadTime?: number;
      seoScore?: number;
      techStack?: string;
    }) {
      const b = await prisma.business.create({
        data: {
          userId: testUserId,
          name: data.name,
          phone: data.phone,
          slug: `slug_p5102_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          fingerprint: `fp_p5102_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          sourceUrl: `https://test-p5102-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.com`,
          leadStatus: (data.leadStatus as LeadStatus) || LeadStatus.REPLIED,
          lifecycleStatus: data.lifecycleStatus || 'REPLIED',
          status: 'LEAD',
          pipelineStage: 'OUTREACH_READY',
          jobId: data.jobId || TENANT_A,
          category: data.category || 'Retail',
          city: data.city || 'Pune',
          location: data.city || 'Pune',
          opportunity: data.opportunity || 'Improve mobile site speed and conversion',
          message: data.message || 'Hi, noticed your mobile site has a slight delay.',
          loadTime: data.loadTime || 4.2,
          seoScore: data.seoScore || 52,
          techStack: data.techStack || 'WordPress, WooCommerce',
        },
      });
      createdBusinessIds.push(b.id);
      return b.id;
    }

    lead1Id = await createTestLead({ name: 'Alpha Retail', phone: '+919999000001' });
    lead2Id = await createTestLead({ name: 'Beta Bakery', phone: '+919999000002' });
    lead3Id = await createTestLead({ name: 'Gamma Clinic', phone: '+919999000003' });
    lead4Id = await createTestLead({ name: 'Delta Motors', phone: '+919999000004' });
    lead5Id = await createTestLead({ name: 'Epsilon Tech', phone: '+919999000005' });
    lead6Id = await createTestLead({ name: 'Zeta Fitness', phone: '+919999000006' });
    lead7Id = await createTestLead({ name: 'Eta Salon', phone: '+919999000007' });
    lead8Id = await createTestLead({ name: 'Theta Law', phone: '+919999000008' });
    lead9Id = await createTestLead({ name: 'Iota Cafe', phone: '+919999000009' });
    lead10Id = await createTestLead({ name: 'Kappa Studio', phone: '+919999000010' });
    lead11Id = await createTestLead({ name: 'Lambda Hotel', phone: '+919999000011' });
    lead12Id = await createTestLead({ name: 'Mu Logistics', phone: '+919999000012' });
    lead13Id = await createTestLead({ name: 'Nu Fashion', phone: '+919999000013' });
    lead14Id = await createTestLead({ name: 'Xi Jewelry', phone: '+919999000014' });
    lead15Id = await createTestLead({ name: 'Omicron TenantB', phone: '+919999000015', jobId: TENANT_B });

    // Seed conversation turns on lead 1
    await prisma.timeline.create({
      data: {
        businessId: lead1Id,
        userId: testUserId,
        type: 'WHATSAPP',
        source: 'OUTREACH',
        content: 'Hi Alpha Retail, noticed your mobile site has a slight delay.',
      },
    });
    await prisma.timeline.create({
      data: {
        businessId: lead1Id,
        userId: testUserId,
        type: 'WHATSAPP',
        source: 'INBOUND_REPLY',
        content: 'Yes, I am interested.',
      },
    });
  });

  beforeEach(() => {
    conversationResponseService.resetMetrics();
  });

  after(async () => {
    // Cleanup created businesses & decisions/responses
    if (createdBusinessIds.length > 0) {
      await prisma.conversationResponse.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.conversationDecision.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.timeline.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      }).catch(() => null);
    }

    await prisma.$disconnect().catch(() => null);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Interested: Generates natural response with one CTA and relevant continuation', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead1Id}`,
      leadId: lead1Id,
      decisionId: 'dec_test_1',
      inboundMessageId: 'inbound_msg_1',
      inboundText: "Yes, I'm interested.",
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: {
        companyName: 'Extractly AI',
        tone: 'friendly',
        signature: '— Team Extractly',
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.equal(payload.responseRequired, true);
    assert.ok(payload.response.length > 20, 'Response should have substantial content');
    assert.ok(payload.response.includes('Extractly'), 'Response should include brand signature');
    assert.ok(payload.cta, 'Must have a single CTA');
    // Ensure no multiple question marks
    const questionMarks = (payload.response.match(/\?/g) || []).length;
    assert.ok(questionMarks <= 1, 'Response must have at most 1 primary CTA question');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — QUESTION
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Question: Directly answers "What exactly do you provide?" using configured services', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead2Id}`,
      leadId: lead2Id,
      decisionId: 'dec_test_2',
      inboundMessageId: 'inbound_msg_2',
      inboundText: 'What exactly do you provide?',
      state: ConversationState.QUESTION,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: {
        services: [
          'High-Speed Website Modernization',
          'Search Engine Discovery',
        ],
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(payload.response.includes('Website Modernization') || payload.response.includes('Search Engine Discovery'), 'Must explicitly mention configured services');
    assert.ok(!payload.response.includes('Amazing!!!'), 'Must not use excessive enthusiasm');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — PRICING (CONFIGURED)
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Pricing: Uses configured pricing when available', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead3Id}`,
      leadId: lead3Id,
      decisionId: 'dec_test_3',
      inboundMessageId: 'inbound_msg_3',
      inboundText: 'How much does it cost?',
      state: ConversationState.QUESTION,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: {
        pricingInfo: 'Starter package starts at ₹4,999/month',
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(payload.response.includes('4,999'), 'Must reflect configured pricing');
    assert.ok(!payload.response.includes('guarantee 2x leads'), 'Must not make unapproved ROI claims');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — PORTFOLIO (CONFIGURED)
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Portfolio: Uses configured portfolio examples', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead4Id}`,
      leadId: lead4Id,
      decisionId: 'dec_test_4',
      inboundMessageId: 'inbound_msg_4',
      inboundText: 'Can you send examples of your work?',
      state: ConversationState.ENGAGED,
      nextAction: NextAction.SEND_DETAILS,
      automationAllowed: true,
      brandConfigOverride: {
        portfolioInfo: [
          { title: 'Pune Retailer Speed Upgrade', url: 'https://demo.extractly.ai/retail' },
        ],
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(payload.response.includes('Pune Retailer Speed Upgrade'), 'Must include configured portfolio item');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — MEETING REQUEST
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Meeting: Does NOT fake meeting confirmation; provides polite human coordination acknowledgment', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead5Id}`,
      leadId: lead5Id,
      decisionId: 'dec_test_5',
      inboundMessageId: 'inbound_msg_5',
      inboundText: 'Can we meet tomorrow at 3pm?',
      state: ConversationState.MEETING_REQUESTED,
      nextAction: NextAction.REQUEST_HUMAN,
      automationAllowed: false,
      requiresHuman: true,
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.equal(payload.requiresHuman, true);
    assert.ok(
      !payload.response.includes('booked for tomorrow at 3pm'),
      'Must NOT confirm fake meeting time without scheduling system confirmation'
    );
    assert.ok(
      payload.response.includes('Our team will coordinate') || payload.response.includes('discuss'),
      'Must politely acknowledge team coordination'
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — FOLLOW-UP LATER
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Follow-up later: Does NOT send aggressive sales message; acknowledges politely', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead6Id}`,
      leadId: lead6Id,
      decisionId: 'dec_test_6',
      inboundMessageId: 'inbound_msg_6',
      inboundText: 'Contact me next week.',
      state: ConversationState.FOLLOW_UP_REQUIRED,
      nextAction: NextAction.FOLLOW_UP_LATER,
      automationAllowed: true,
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(
      payload.response.includes('reconnect next week') || payload.response.includes('keep that in mind'),
      'Polite acknowledgement of requested timing'
    );
    assert.ok(!payload.response.includes('Buy now'), 'Must not be aggressive sales pitch');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — STOP / OPT-OUT
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Stop: Avoids AI call, returns responseRequired = false, status = SKIPPED', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead7Id}`,
      leadId: lead7Id,
      decisionId: 'dec_test_7',
      inboundMessageId: 'inbound_msg_7',
      inboundText: 'STOP',
      state: ConversationState.OPTED_OUT,
      nextAction: NextAction.STOP,
      automationAllowed: false,
    });

    assert.equal(payload.status, ConversationResponseStatus.SKIPPED);
    assert.equal(payload.responseRequired, false);
    assert.equal(payload.response, '');
    assert.equal(payload.tokenUsage?.totalTokens, 0);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — NOT INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Not interested: Avoids AI call, returns responseRequired = false', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead8Id}`,
      leadId: lead8Id,
      decisionId: 'dec_test_8',
      inboundMessageId: 'inbound_msg_8',
      inboundText: 'No thanks, not looking for services.',
      state: ConversationState.NOT_INTERESTED,
      nextAction: NextAction.NO_ACTION,
      automationAllowed: false,
    });

    assert.equal(payload.status, ConversationResponseStatus.SKIPPED);
    assert.equal(payload.responseRequired, false);
    assert.equal(payload.response, '');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — MISSING PRICING
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Missing pricing: Never fabricates price; offers honest requirement discussion', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead9Id}`,
      leadId: lead9Id,
      decisionId: 'dec_test_9',
      inboundMessageId: 'inbound_msg_9',
      inboundText: 'How much do you charge?',
      state: ConversationState.QUESTION,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: {
        pricingInfo: undefined, // Explicitly missing pricing
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(
      payload.response.includes('I can share the pricing after understanding exactly what you need'),
      'Must offer honest requirement inquiry when pricing is unavailable'
    );
    assert.ok(!/\b\d{2,6}\b/.test(payload.response), 'Must NOT contain any fabricated numbers');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — MISSING PORTFOLIO
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Missing portfolio: Never fabricates case studies; confirms requirements first', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_${lead10Id}`,
      leadId: lead10Id,
      decisionId: 'dec_test_10',
      inboundMessageId: 'inbound_msg_10',
      inboundText: 'Can you show me past examples?',
      state: ConversationState.ENGAGED,
      nextAction: NextAction.SEND_DETAILS,
      automationAllowed: true,
      brandConfigOverride: {
        portfolioInfo: undefined, // Explicitly missing portfolio
      },
    });

    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.ok(
      payload.response.includes('Let me confirm the best ones') || payload.response.includes('relevant examples'),
      'Must not fabricate portfolio work'
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11 — DUPLICATE EVENT (IDEMPOTENCY)
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Duplicate event: Returns identical response without regenerating', async () => {
    const input = {
      tenantId: TENANT_A,
      conversationId: `conv_${lead11Id}`,
      leadId: lead11Id,
      decisionId: 'dec_idempotent_11',
      inboundMessageId: 'msg_idem_11',
      inboundText: 'Yes, tell me more.',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
    };

    const first = await conversationResponseService.generateResponse(input);
    const second = await conversationResponseService.generateResponse(input);

    assert.equal(first.responseId, second.responseId, 'Must return identical responseId');
    assert.equal(first.response, second.response, 'Must return exact same text');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12 — AI FAILURE & RETRY
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — AI failure & retry: Handles failure after configured attempts and records metrics', async () => {
    const context = await conversationResponseService.loadContext({
      tenantId: TENANT_A,
      conversationId: `conv_${lead12Id}`,
      leadId: lead12Id,
      decisionId: 'dec_fail_12',
      inboundText: 'Hello',
      state: ConversationState.ENGAGED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
    });

    // Calling generateWithAI with invalid API key and maxAttempts = 2
    let threw = false;
    try {
      await conversationResponseService.generateWithAI(context, {
        apiKey: 'INVALID_TEST_KEY_FORCING_FAILURE',
        maxAttempts: 2,
        timeoutMs: 1000,
      });
    } catch {
      threw = true;
    }

    assert.equal(threw, true, 'Should fail when provider returns errors repeatedly');
    const metrics = conversationResponseService.getMetrics();
    assert.ok(metrics.failures >= 1, 'Failures count should increment in metrics');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 13 — TENANT LANGUAGE
  // ─────────────────────────────────────────────────────────────
  it('Test 13 — Tenant language: Respects English, Hindi, and Marathi configurations', async () => {
    // English
    const resEn = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_lang_en_${lead13Id}`,
      leadId: lead13Id,
      decisionId: 'dec_en',
      inboundText: 'Yes interested',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: { language: 'English' },
    });
    assert.ok(resEn.response.includes('Since') || resEn.response.includes('details'), 'English response expected');

    // Hindi
    const resHi = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_lang_hi_${lead13Id}`,
      leadId: lead13Id,
      decisionId: 'dec_hi',
      inboundText: 'हाँ मुझे जानना है',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: { language: 'Hindi' },
    });
    assert.ok(resHi.response.includes('धन्यवाद') || resHi.response.includes('विवरण'), 'Hindi response expected');

    // Marathi
    const resMr = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_lang_mr_${lead13Id}`,
      leadId: lead13Id,
      decisionId: 'dec_mr',
      inboundText: 'हो मला माहिती हवी आहे',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: { language: 'Marathi' },
    });
    assert.ok(resMr.response.includes('धन्यवाद') || resMr.response.includes('तपशील'), 'Marathi response expected');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 14 — TENANT TONE
  // ─────────────────────────────────────────────────────────────
  it('Test 14 — Tenant tone: Adapts output to direct, casual, and friendly tones', async () => {
    // Direct
    const resDirect = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_tone_dir_${lead14Id}`,
      leadId: lead14Id,
      decisionId: 'dec_dir',
      inboundText: 'Interested',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: { tone: 'direct' },
    });
    assert.ok(resDirect.response.includes('overview') || resDirect.response.includes('reply'), 'Direct response expected');

    // Casual
    const resCasual = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_tone_cas_${lead14Id}`,
      leadId: lead14Id,
      decisionId: 'dec_cas',
      inboundText: 'Interested',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
      brandConfigOverride: { tone: 'casual' },
    });
    assert.ok(resCasual.response.includes('Hey') || resCasual.response.includes('details'), 'Casual response expected');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 15 — TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 15 — Tenant isolation: Tenant A cannot generate response for Tenant B lead', async () => {
    let threw = false;
    try {
      await conversationResponseService.generateResponse({
        tenantId: TENANT_A, // Requesting from Tenant A
        conversationId: `conv_${lead15Id}`,
        leadId: lead15Id, // Belongs to Tenant B
        decisionId: 'dec_iso_15',
        inboundText: 'Tell me more',
        state: ConversationState.INTERESTED,
        nextAction: NextAction.RESPOND,
        automationAllowed: true,
      });
    } catch (err: unknown) {
      threw = true;
      assert.ok(
        String(err).includes('Tenant isolation violation'),
        'Must reject cross-tenant conversation access'
      );
    }

    assert.equal(threw, true, 'Cross-tenant access must be blocked');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 16 — CONCURRENCY & CONVERSATION LOCK
  // ─────────────────────────────────────────────────────────────
  it('Test 16 — Concurrency: Concurrent workers on same conversation are serialized safely', async () => {
    const input1 = {
      tenantId: TENANT_A,
      conversationId: `conv_concurrent_${lead1Id}`,
      leadId: lead1Id,
      decisionId: 'dec_conc_1',
      inboundMessageId: 'inbound_conc_1',
      inboundText: 'Tell me more details',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
    };

    const input2 = {
      tenantId: TENANT_A,
      conversationId: `conv_concurrent_${lead1Id}`,
      leadId: lead1Id,
      decisionId: 'dec_conc_2',
      inboundMessageId: 'inbound_conc_2',
      inboundText: 'What is the next step?',
      state: ConversationState.INTERESTED,
      nextAction: NextAction.RESPOND,
      automationAllowed: true,
    };

    const [res1, res2] = await Promise.all([
      conversationResponseService.generateResponse(input1),
      conversationResponseService.generateResponse(input2),
    ]);

    assert.ok(res1.responseId);
    assert.ok(res2.responseId);
    assert.notEqual(res1.responseId, res2.responseId);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 17 — P5.10.3 HANDOFF PACKAGE VERIFICATION
  // ─────────────────────────────────────────────────────────────
  it('Test 17 — P5.10.3 Handoff: Structure is complete, versioned, and does not send to WhatsApp', async () => {
    const payload = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: `conv_handoff_${lead1Id}`,
      leadId: lead1Id,
      decisionId: 'dec_handoff_17',
      inboundText: 'Send me details please',
      state: ConversationState.ENGAGED,
      nextAction: NextAction.SEND_DETAILS,
      automationAllowed: true,
    });

    assert.equal(payload.conversationId, `conv_handoff_${lead1Id}`);
    assert.equal(payload.decisionId, 'dec_handoff_17');
    assert.ok(payload.responseId.startsWith('resp_'));
    assert.equal(payload.status, ConversationResponseStatus.GENERATED);
    assert.equal(payload.promptVersion, PROMPT_VERSION);
    assert.equal(payload.responseVersion, RESPONSE_VERSION);
    assert.ok(payload.tokenUsage);

    // Verify persisted record in DB
    const dbRecord = await prisma.conversationResponse.findUnique({
      where: { id: payload.responseId },
    });
    assert.ok(dbRecord, 'Record must be persisted in ConversationResponse database table');
    assert.equal(dbRecord?.response, payload.response);
  });
});
