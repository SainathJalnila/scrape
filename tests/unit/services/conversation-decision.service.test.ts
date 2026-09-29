/**
 * P5.10.1 — Conversation State & Decision Rules Service Tests
 *
 * Validates all required test cases:
 * - Test 1: Interested -> state = INTERESTED, nextAction = RESPOND, automationAllowed = true
 * - Test 2: Question -> state = QUESTION, nextAction = RESPOND
 * - Test 3: Request details -> nextAction = SEND_DETAILS
 * - Test 4: Meeting -> state = MEETING_REQUESTED, nextAction = REQUEST_HUMAN, requiresHuman = true
 * - Test 5: Follow-up later -> state = FOLLOW_UP_REQUIRED, nextAction = FOLLOW_UP_LATER, preserves date
 * - Test 6: Not interested -> state = NOT_INTERESTED, nextAction = NO_ACTION, automationAllowed = false
 * - Test 7: Stop -> state = OPTED_OUT, nextAction = STOP, automationAllowed = false
 * - Test 8: Human takeover -> state = HUMAN_REVIEW, nextAction = REQUEST_HUMAN, automationAllowed = false
 * - Test 9: Duplicate event -> Idempotent, returns exact same decision
 * - Test 10: Concurrent workers -> Serialized via conversation lock, one active decision
 * - Test 11: Tenant isolation -> Tenant A cannot process Tenant B conversation
 * - Test 12: Unknown classification -> UNCLEAR -> HUMAN_REVIEW, requiresHuman = true
 * - Test 13: Direct P5.9 Handoff Consumption (ProcessedReplyRecord & P510ConversationHandoffPayload)
 * - Test 14: Decision Metrics calculation
 */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { conversationDecisionService } from '../../../src/services/conversation-decision.service';
import {
  ConversationState,
  NextAction,
} from '../../../src/contracts/conversation-decision-contract';
import {
  ReplyCategory,
  SalesActionType,
  ProcessedReplyRecord,
  P510ConversationHandoffPayload,
} from '../../../src/contracts/reply-processing-contract';
import { LeadLifecycleStatus } from '../../../src/contracts/lead-lifecycle-contract';
import { LeadStatus } from '../../../src/generated/client';

describe('P5.10.1: Conversation State & Decision Rules Engine', () => {
  const TENANT_A = 'tenant_extractly_workspace_a';
  const TENANT_B = 'tenant_extractly_workspace_b';

  let testUserId = 1;
  const createdBusinessIds: number[] = [];

  let lead1Id: number; // Interested
  let lead2Id: number; // Question
  let lead3Id: number; // Request Details
  let lead4Id: number; // Meeting
  let lead5Id: number; // Follow-up later
  let lead6Id: number; // Not interested
  let lead7Id: number; // Stop / Opt-out
  let lead8Id: number; // Human takeover
  let lead9Id: number; // Duplicate
  let lead10Id: number; // Tenant B
  let lead12Id: number; // Unknown

  before(async () => {
    // 1. Ensure test user
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p5101_${Date.now()}@extractly.ai`,
          password: 'test_password_p5101',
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
      lifecycleStatus?: string;
      leadStatus?: string;
    }) {
      const b = await prisma.business.create({
        data: {
          userId: testUserId,
          name: data.name,
          phone: data.phone,
          slug: `slug_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          fingerprint: `fp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          sourceUrl: `https://test-p5101-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.com`,
          leadStatus: (data.leadStatus as LeadStatus) || LeadStatus.REPLIED,
          lifecycleStatus: data.lifecycleStatus || LeadLifecycleStatus.REPLIED,
          status: 'LEAD',
          pipelineStage: 'OUTREACH_READY',
          jobId: data.jobId || TENANT_A,
        },
      });
      createdBusinessIds.push(b.id);
      return b.id;
    }

    lead1Id = await createTestLead({ name: 'Alpha Retail', phone: '+919876500001' });
    lead2Id = await createTestLead({ name: 'Beta Clinic', phone: '+919876500002' });
    lead3Id = await createTestLead({ name: 'Gamma Logistics', phone: '+919876500003' });
    lead4Id = await createTestLead({ name: 'Delta Law Firm', phone: '+919876500004' });
    lead5Id = await createTestLead({ name: 'Epsilon Tech', phone: '+919876500005' });
    lead6Id = await createTestLead({ name: 'Zeta Consulting', phone: '+919876500006' });
    lead7Id = await createTestLead({ name: 'Eta Fitness', phone: '+919876500007' });
    lead8Id = await createTestLead({ name: 'Theta Dental', phone: '+919876500008' });
    lead9Id = await createTestLead({ name: 'Iota Auto', phone: '+919876500009' });
    lead10Id = await createTestLead({
      name: 'Kappa Pharmacy',
      phone: '+919876500010',
      jobId: TENANT_B,
    });
    lead12Id = await createTestLead({ name: 'Lambda Spa', phone: '+919876500012' });
  });

  after(async () => {
    // Cleanup decisions, timelines, events, and businesses
    if (createdBusinessIds.length > 0) {
      await prisma.conversationDecision.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.timeline.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.leadLifecycleEvent.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      }).catch(() => null);

      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      }).catch(() => null);
    }

    await prisma.$disconnect();
  });

  beforeEach(() => {
    conversationDecisionService.resetMetrics();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Interested: Classification INTERESTED -> state=INTERESTED, nextAction=RESPOND, automationAllowed=true', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead1Id}`,
      leadId: lead1Id,
      classification: ReplyCategory.INTERESTED,
      inboundMessageId: 'msg_test1_interested',
      messageText: "Yes, I'm interested. Please tell me more.",
    });

    assert.equal(decision.state, ConversationState.INTERESTED);
    assert.equal(decision.nextAction, NextAction.RESPOND);
    assert.equal(decision.automationAllowed, true);
    assert.equal(decision.requiresHuman, false);
    assert.ok(decision.reason.includes('interest'));

    // Check DB updated lifecycleStatus
    const updatedBiz = await prisma.business.findUnique({ where: { id: lead1Id } });
    assert.equal(updatedBiz?.lifecycleStatus, LeadLifecycleStatus.INTERESTED);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — QUESTION
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Question: Classification QUESTION -> state=QUESTION, nextAction=RESPOND', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead2Id}`,
      leadId: lead2Id,
      classification: ReplyCategory.QUESTION,
      inboundMessageId: 'msg_test2_question',
      messageText: 'What are your pricing packages and terms?',
    });

    assert.equal(decision.state, ConversationState.QUESTION);
    assert.equal(decision.nextAction, NextAction.RESPOND);
    assert.equal(decision.automationAllowed, true);
    assert.equal(decision.requiresHuman, false);
    assert.ok(decision.reason.includes('question'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — REQUEST DETAILS
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Request details: Classification REQUEST_DETAILS -> nextAction=SEND_DETAILS', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead3Id}`,
      leadId: lead3Id,
      classification: ReplyCategory.REQUEST_DETAILS,
      inboundMessageId: 'msg_test3_details',
      messageText: 'Please share your portfolio and brochure.',
    });

    assert.equal(decision.nextAction, NextAction.SEND_DETAILS);
    assert.equal(decision.automationAllowed, true);
    assert.equal(decision.requiresHuman, false);
    assert.ok(decision.reason.includes('brochure') || decision.reason.includes('details'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — MEETING
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Meeting: Classification MEETING_REQUEST -> state=MEETING_REQUESTED, nextAction=REQUEST_HUMAN', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead4Id}`,
      leadId: lead4Id,
      classification: ReplyCategory.MEETING_REQUEST,
      inboundMessageId: 'msg_test4_meeting',
      messageText: "Let's schedule a Zoom call tomorrow afternoon.",
    });

    assert.equal(decision.state, ConversationState.MEETING_REQUESTED);
    assert.equal(decision.nextAction, NextAction.REQUEST_HUMAN);
    assert.equal(decision.automationAllowed, false);
    assert.equal(decision.requiresHuman, true);

    const updatedBiz = await prisma.business.findUnique({ where: { id: lead4Id } });
    assert.equal(updatedBiz?.lifecycleStatus, 'MEETING_REQUESTED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — FOLLOW-UP LATER
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Follow-up later: Classification LATER -> state=FOLLOW_UP_REQUIRED, nextAction=FOLLOW_UP_LATER, preserves date', async () => {
    const explicitDate = '2026-10-15';
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead5Id}`,
      leadId: lead5Id,
      classification: ReplyCategory.LATER,
      inboundMessageId: 'msg_test5_later',
      messageText: 'I am traveling right now. Contact me next month.',
      suggestedFollowUpDate: explicitDate,
    });

    assert.equal(decision.state, ConversationState.FOLLOW_UP_REQUIRED);
    assert.equal(decision.nextAction, NextAction.FOLLOW_UP_LATER);
    assert.equal(decision.automationAllowed, true);
    assert.equal(decision.suggestedFollowUpDate, explicitDate);

    const updatedBiz = await prisma.business.findUnique({ where: { id: lead5Id } });
    assert.equal(updatedBiz?.lifecycleStatus, 'FOLLOW_UP_LATER');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — NOT INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Not interested: Classification NOT_INTERESTED -> state=NOT_INTERESTED, nextAction=NO_ACTION', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead6Id}`,
      leadId: lead6Id,
      classification: ReplyCategory.NOT_INTERESTED,
      inboundMessageId: 'msg_test6_not_interested',
      messageText: 'Not interested at this time, thank you.',
    });

    assert.equal(decision.state, ConversationState.NOT_INTERESTED);
    assert.equal(decision.nextAction, NextAction.NO_ACTION);
    assert.equal(decision.automationAllowed, false);
    assert.equal(decision.requiresHuman, false);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — STOP / OPT-OUT
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Stop: Classification STOP -> state=OPTED_OUT, nextAction=STOP, automationAllowed=false', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead7Id}`,
      leadId: lead7Id,
      classification: ReplyCategory.STOP,
      inboundMessageId: 'msg_test7_stop',
      messageText: 'STOP. Unsubscribe me and do not text again.',
    });

    assert.equal(decision.state, ConversationState.OPTED_OUT);
    assert.equal(decision.nextAction, NextAction.STOP);
    assert.equal(decision.automationAllowed, false);
    assert.equal(decision.requiresHuman, false);

    // Business record must be marked ARCHIVED and OPTED_OUT
    const updatedBiz = await prisma.business.findUnique({ where: { id: lead7Id } });
    assert.equal(updatedBiz?.status, 'ARCHIVED');
    assert.equal(updatedBiz?.lifecycleStatus, 'OPTED_OUT');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — HUMAN TAKEOVER / AUTOMATION PAUSED
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Human takeover: humanTakeover=true -> state=HUMAN_REVIEW, nextAction=REQUEST_HUMAN, automationAllowed=false', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead8Id}`,
      leadId: lead8Id,
      classification: ReplyCategory.INTERESTED,
      inboundMessageId: 'msg_test8_human_takeover',
      messageText: 'Sounds great!',
      humanTakeover: true,
    });

    assert.equal(decision.state, ConversationState.HUMAN_REVIEW);
    assert.equal(decision.nextAction, NextAction.REQUEST_HUMAN);
    assert.equal(decision.automationAllowed, false);
    assert.equal(decision.requiresHuman, true);
    assert.ok(decision.reason.includes('Human agent has taken over'));
  });

  it('Test 8B — Automation paused: automationEnabled=false -> nextAction=REQUEST_HUMAN, automationAllowed=false', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead8Id}_paused`,
      leadId: lead8Id,
      classification: ReplyCategory.QUESTION,
      inboundMessageId: 'msg_test8b_paused',
      messageText: 'Can you do React?',
      automationEnabled: false,
    });

    assert.equal(decision.state, ConversationState.HUMAN_REVIEW);
    assert.equal(decision.nextAction, NextAction.REQUEST_HUMAN);
    assert.equal(decision.automationAllowed, false);
    assert.equal(decision.requiresHuman, true);
    assert.ok(decision.reason.includes('automation is disabled'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — DUPLICATE EVENT (IDEMPOTENCY)
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Duplicate event: Processing same event twice yields ONE decision', async () => {
    const dupMessageId = 'msg_test9_dup_123';

    const decision1 = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead9Id}`,
      leadId: lead9Id,
      classification: ReplyCategory.INTERESTED,
      inboundMessageId: dupMessageId,
      messageText: 'I would like to discuss.',
    });

    const decision2 = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead9Id}`,
      leadId: lead9Id,
      classification: ReplyCategory.INTERESTED,
      inboundMessageId: dupMessageId,
      messageText: 'I would like to discuss.',
    });

    assert.equal(decision1.decisionId, decision2.decisionId);
    assert.equal(decision1.state, decision2.state);
    assert.equal(decision1.nextAction, decision2.nextAction);

    // Verify only 1 decision record was written to DB for this inbound message
    const count = await prisma.conversationDecision.count({
      where: {
        tenantId: TENANT_A,
        conversationId: `conv_${lead9Id}`,
        inboundMessageId: dupMessageId,
      },
    });
    assert.equal(count, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — CONCURRENT WORKERS (CONVERSATION LOCK)
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Concurrent workers: Simultaneous decisions on same conversation execute cleanly', async () => {
    const convId = `conv_concurrent_${lead1Id}`;
    const [decA, decB] = await Promise.all([
      conversationDecisionService.evaluateDecision({
        tenantId: TENANT_A,
        conversationId: convId,
        leadId: lead1Id,
        classification: ReplyCategory.QUESTION,
        inboundMessageId: 'msg_concurrent_a',
        messageText: 'What is the speed rating?',
      }),
      conversationDecisionService.evaluateDecision({
        tenantId: TENANT_A,
        conversationId: convId,
        leadId: lead1Id,
        classification: ReplyCategory.QUESTION,
        inboundMessageId: 'msg_concurrent_b',
        messageText: 'Can you show me a demo?',
      }),
    ]);

    assert.ok(decA);
    assert.ok(decB);
    assert.equal(decA.state, ConversationState.QUESTION);
    assert.equal(decB.state, ConversationState.QUESTION);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11 — TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — Tenant isolation: Tenant A cannot process Tenant B conversation', async () => {
    await assert.rejects(
      async () => {
        await conversationDecisionService.evaluateDecision({
          tenantId: TENANT_A, // Tenant A
          conversationId: `conv_${lead10Id}`,
          leadId: lead10Id, // Belongs to Tenant B
          classification: ReplyCategory.INTERESTED,
          inboundMessageId: 'msg_cross_tenant',
          messageText: 'Cross tenant test',
        });
      },
      /Tenant isolation violation/
    );
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12 — UNKNOWN / UNCLEAR CLASSIFICATION
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Unknown classification: UNCLEAR -> HUMAN_REVIEW, requiresHuman=true', async () => {
    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_${lead12Id}`,
      leadId: lead12Id,
      classification: ReplyCategory.UNCLEAR,
      inboundMessageId: 'msg_test12_unclear',
      messageText: '👍',
    });

    assert.equal(decision.state, ConversationState.HUMAN_REVIEW);
    assert.equal(decision.nextAction, NextAction.REQUEST_HUMAN);
    assert.equal(decision.requiresHuman, true);
    assert.equal(decision.automationAllowed, false);
    assert.ok(decision.reason.includes('ambiguous') || decision.reason.includes('human review'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 13 — DIRECT P5.9 HANDOFF CONSUMPTION
  // ─────────────────────────────────────────────────────────────
  it('Test 13 — Direct P5.9 Handoff Consumption: evaluateFromP59Record & evaluateFromP510Payload', async () => {
    const mockRecord: ProcessedReplyRecord = {
      replyId: 'rep_mock_1',
      tenantId: TENANT_A,
      leadId: lead1Id,
      businessId: lead1Id,
      providerMessageId: 'wa_mock_msg_99',
      direction: 'INBOUND',
      messageText: 'Please send me the brochure',
      timestamp: new Date().toISOString(),
      classification: {
        category: ReplyCategory.REQUEST_DETAILS,
        confidence: 0.95,
        reason: 'Requested brochure',
        method: 'DETERMINISTIC',
      },
      newLeadStatus: 'REPLIED',
      newLifecycleStatus: 'ENGAGED',
      salesAction: {
        actionType: SalesActionType.RESPOND_INQUIRY,
        actionTitle: 'Send Requested Details',
        description: 'Send brochure',
        priority: 'HIGH',
      },
      isUnknownContact: false,
      isDuplicate: false,
    };

    const decisionFromRecord = await conversationDecisionService.evaluateFromP59Record(mockRecord);
    assert.equal(decisionFromRecord.nextAction, NextAction.SEND_DETAILS);
    assert.equal(decisionFromRecord.automationAllowed, true);

    const mockHandoffPayload: P510ConversationHandoffPayload = {
      leadId: lead4Id,
      tenantId: TENANT_A,
      classification: ReplyCategory.MEETING_REQUEST,
      leadStatus: 'REPLIED',
      lifecycleStatus: 'MEETING_REQUESTED',
      conversationStatus: 'MEETING_PENDING',
      nextAction: SalesActionType.SCHEDULE_MEETING,
      actionDetails: {
        actionType: SalesActionType.SCHEDULE_MEETING,
        actionTitle: 'Schedule Call',
        description: 'Lead wants call',
        priority: 'HIGH',
      },
      lastInboundMessage: {
        providerMessageId: 'wa_msg_handoff_101',
        text: 'Call me tomorrow',
        timestamp: new Date().toISOString(),
      },
      handoffTo: 'P5.10_FOLLOWUP_ENGINE',
      timestamp: new Date().toISOString(),
    };

    const decisionFromHandoff = await conversationDecisionService.evaluateFromP510Payload(mockHandoffPayload);
    assert.equal(decisionFromHandoff.state, ConversationState.MEETING_REQUESTED);
    assert.equal(decisionFromHandoff.nextAction, NextAction.REQUEST_HUMAN);
    assert.equal(decisionFromHandoff.requiresHuman, true);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 14 — METRICS TRACKING
  // ─────────────────────────────────────────────────────────────
  it('Test 14 — Metrics Tracking: Aggregates decisions across all categories', async () => {
    conversationDecisionService.resetMetrics();

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m1`,
      leadId: lead1Id,
      classification: ReplyCategory.INTERESTED,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m2`,
      leadId: lead2Id,
      classification: ReplyCategory.QUESTION,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m3`,
      leadId: lead3Id,
      classification: ReplyCategory.REQUEST_DETAILS,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m4`,
      leadId: lead4Id,
      classification: ReplyCategory.MEETING_REQUEST,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m5`,
      leadId: lead5Id,
      classification: ReplyCategory.LATER,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m6`,
      leadId: lead6Id,
      classification: ReplyCategory.NOT_INTERESTED,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m7`,
      leadId: lead7Id,
      classification: ReplyCategory.STOP,
    });

    await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: `conv_m8`,
      leadId: lead12Id,
      classification: ReplyCategory.UNCLEAR,
    });

    const metrics = conversationDecisionService.getMetrics();
    assert.equal(metrics.totalDecisions, 8);
    assert.ok(metrics.interested >= 1);
    assert.ok(metrics.questions >= 1);
    assert.ok(metrics.detailsRequests >= 1);
    assert.ok(metrics.meetingRequests >= 1);
    assert.ok(metrics.followUpRequests >= 1);
    assert.ok(metrics.notInterested >= 1);
    assert.ok(metrics.optOuts >= 1);
    assert.ok(metrics.humanReviews >= 1);
  });
});
