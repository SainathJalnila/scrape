/**
 * P5.9 — Reply Detection & Lead Conversation Processing Service Tests
 *
 * Validates all 12 required test cases (Section 34):
 * - Test 1: Interested ("Yes, I'm interested. Please send details.") -> INTERESTED
 * - Test 2: Question ("What exactly do you provide?") -> QUESTION
 * - Test 3: Meeting ("Can we discuss this tomorrow?") -> MEETING_REQUEST
 * - Test 4: Not interested ("Not interested, thanks.") -> NOT_INTERESTED
 * - Test 5: Opt-out ("Please don't message me again.") -> STOP -> OPTED_OUT
 * - Test 6: Later ("Contact me next month.") -> FOLLOW_UP_LATER
 * - Test 7: Ambiguous ("Okay.") -> UNCLEAR (verifying not over-classified)
 * - Test 8: Duplicate webhook (Same provider message twice -> 1 stored message, idempotency verified)
 * - Test 9: Unknown contact (Message from unrecognized number -> UNKNOWN_CONTACT, no wrong lead association)
 * - Test 10: Tenant isolation (Tenant A inbound message must never appear under Tenant B)
 * - Test 11: AI failure (Safe fallback to UNCLEAR without crashing or losing message)
 * - Test 12: Pipeline attribution (reply -> lead -> campaign -> pipelineRun -> original outbound message)
 * Plus Metrics calculation and P5.10 handoff generation.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { replyProcessingService } from '../../../src/services/reply-processing.service';
import {
  ReplyCategory,
  SalesActionType,
  ProcessedReplyRecord,
} from '../../../src/contracts/reply-processing-contract';
import { LeadLifecycleStatus } from '../../../src/contracts/lead-lifecycle-contract';

describe('P5.9: Reply Detection & Lead Conversation Processing Engine', () => {
  const TENANT_A = 'tenant_extractly_workspace_a';
  const TENANT_B = 'tenant_extractly_workspace_b';
  const PIPELINE_RUN_ID = `test_run_p59_${Date.now()}`;
  const CAMPAIGN_ID = 'camp_health_q3_p59';

  let testUserId = 1;
  const createdBusinessIds: number[] = [];
  const processedRecords: ProcessedReplyRecord[] = [];

  // Track created businesses
  let lead1Id: number; // Interested
  let lead2Id: number; // Question
  let lead3Id: number; // Meeting
  let lead4Id: number; // Not interested
  let lead5Id: number; // Opt-out
  let lead6Id: number; // Later
  let lead7Id: number; // Ambiguous
  let lead8Id: number; // Duplicate
  let lead10Id: number; // Tenant B
  let lead12Id: number; // Pipeline attribution

  before(async () => {
    // 1. Ensure test user
    const users = await prisma.user.findMany({ take: 1 });
    if (users.length > 0) {
      testUserId = users[0].id;
    } else {
      const u = await prisma.user.create({
        data: {
          email: `test_p59_${Date.now()}@extractly.ai`,
          password: 'test_password_p59',
          role: 'USER',
        },
      });
      testUserId = u.id;
    }

    // 2. Create DailyPipelineRun for attribution test
    await prisma.dailyPipelineRun.create({
      data: {
        id: PIPELINE_RUN_ID,
        tenantId: TENANT_A,
        userId: testUserId,
        date: '2026-09-27',
        status: 'RUNNING',
        target: 10,
        replied: 0,
        opportunities: 0,
        campaignId: CAMPAIGN_ID,
      },
    });

    // Helper to create test business
    async function createTestLead(data: {
      name: string;
      phone: string;
      message: string;
      opportunity: string;
      jobId?: string;
    }) {
      const b = await prisma.business.create({
        data: {
          userId: testUserId,
          name: data.name,
          phone: data.phone,
          slug: `slug_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          fingerprint: `fp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          sourceUrl: `https://test-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.com`,
          leadStatus: 'OUTREACH_READY',
          lifecycleStatus: LeadLifecycleStatus.SENT,
          status: 'LEAD',
          pipelineStage: 'OUTREACH_READY',
          opportunity: data.opportunity,
          message: data.message,
          jobId: data.jobId || TENANT_A,
        },
      });
      createdBusinessIds.push(b.id);
      return b.id;
    }

    lead1Id = await createTestLead({
      name: 'Apex Dental Care',
      phone: '+919876543201',
      opportunity: 'Speed and mobile conversion',
      message: 'Hi Apex Dental team, noticed your mobile site takes 4.8s to load...',
    });

    lead2Id = await createTestLead({
      name: 'Elite Ortho Clinic',
      phone: '+919876543202',
      opportunity: 'Automated booking bot',
      message: 'Hi Elite Ortho, our WhatsApp bot automates patient inquiries...',
    });

    lead3Id = await createTestLead({
      name: 'Metro Cardiology Group',
      phone: '+919876543203',
      opportunity: 'Online appointment scheduling',
      message: 'Hi Metro Cardiology, let us demonstrate our scheduling tool...',
    });

    lead4Id = await createTestLead({
      name: 'Sunset Radiology',
      phone: '+919876543204',
      opportunity: 'Patient intake portal',
      message: 'Hi Sunset Radiology, reduce front-desk workload with AI intake...',
    });

    lead5Id = await createTestLead({
      name: 'Pacific Eye Center',
      phone: '+919876543205',
      opportunity: 'Review generation assistant',
      message: 'Hi Pacific Eye, gather 5-star Google reviews automatically...',
    });

    lead6Id = await createTestLead({
      name: 'Green Diagnostics Lab',
      phone: '+919876543206',
      opportunity: 'Automated test report delivery',
      message: 'Hi Green Diagnostics, deliver test reports via WhatsApp...',
    });

    lead7Id = await createTestLead({
      name: 'Central Physio Care',
      phone: '+919876543207',
      opportunity: 'Follow-up reminder engine',
      message: 'Hi Central Physio, send exercise follow-ups to patients...',
    });

    lead8Id = await createTestLead({
      name: 'Horizon Pediatrics',
      phone: '+919876543208',
      opportunity: 'Vaccine reminder automation',
      message: 'Hi Horizon Pediatrics, automated immunization reminders...',
    });

    lead10Id = await createTestLead({
      name: 'Tenant B Specialty Clinic',
      phone: '+919876543210',
      opportunity: 'Tenant B exclusive pipeline',
      message: 'Outreach from Tenant B workspace...',
      jobId: TENANT_B,
    });

    lead12Id = await createTestLead({
      name: 'Starlight Medical Center',
      phone: '+919876543212',
      opportunity: 'Pipeline attribution audit',
      message: 'Original outreach message for end-to-end attribution check...',
    });
  });

  after(async () => {
    // Cleanup timelines and test businesses
    if (createdBusinessIds.length > 0) {
      await prisma.timeline.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      });
      await prisma.leadLifecycleEvent.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      });
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      });
    }

    // Cleanup DailyPipelineRun
    await prisma.dailyPipelineRun.deleteMany({
      where: { id: PIPELINE_RUN_ID },
    });

    await prisma.$disconnect();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1 — INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 1 — Interested: "Yes, I\'m interested. Please send details."', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead1Id,
      text: "Yes, I'm interested. Please send details.",
      messageId: `msg_t1_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.INTERESTED);
    assert.ok(record.classification.confidence >= 0.85);
    assert.equal(record.newLeadStatus, 'REPLIED');
    assert.equal(record.newLifecycleStatus, LeadLifecycleStatus.INTERESTED);
    assert.equal(record.salesAction.actionType, SalesActionType.SALES_FOLLOW_UP);
    assert.equal(record.salesAction.priority, 'HIGH');

    // Verify DB Business status
    const b = await prisma.business.findUnique({ where: { id: lead1Id } });
    assert.ok(b?.leadStatus === 'REPLIED' || b?.leadStatus === 'PROPOSAL');
    assert.equal(b?.lifecycleStatus, LeadLifecycleStatus.INTERESTED);

    // Verify Timeline entry
    const t = await prisma.timeline.findFirst({
      where: { businessId: lead1Id, source: 'INBOUND_REPLY' },
    });
    assert.ok(t);
    assert.ok(t.content?.includes('[INTERESTED]'));
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2 — QUESTION
  // ─────────────────────────────────────────────────────────────
  it('Test 2 — Question: "What exactly do you provide?"', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead2Id,
      text: 'What exactly do you provide?',
      messageId: `msg_t2_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.QUESTION);
    assert.equal(record.newLeadStatus, 'REPLIED');
    assert.equal(record.newLifecycleStatus, 'ENGAGED');
    assert.equal(record.salesAction.actionType, SalesActionType.RESPOND_INQUIRY);
    assert.equal(record.salesAction.priority, 'HIGH');

    const b = await prisma.business.findUnique({ where: { id: lead2Id } });
    assert.equal(b?.leadStatus, 'REPLIED');
    assert.equal(b?.lifecycleStatus, 'ENGAGED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3 — MEETING REQUEST
  // ─────────────────────────────────────────────────────────────
  it('Test 3 — Meeting: "Can we discuss this tomorrow?"', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead3Id,
      text: 'Can we discuss this tomorrow?',
      messageId: `msg_t3_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.MEETING_REQUEST);
    assert.equal(record.newLeadStatus, 'REPLIED');
    assert.equal(record.newLifecycleStatus, 'MEETING_REQUESTED');
    assert.equal(record.salesAction.actionType, SalesActionType.SCHEDULE_MEETING);

    const b = await prisma.business.findUnique({ where: { id: lead3Id } });
    assert.equal(b?.leadStatus, 'REPLIED');
    assert.equal(b?.lifecycleStatus, 'MEETING_REQUESTED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4 — NOT INTERESTED
  // ─────────────────────────────────────────────────────────────
  it('Test 4 — Not interested: "Not interested, thanks."', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead4Id,
      text: 'Not interested, thanks.',
      messageId: `msg_t4_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.NOT_INTERESTED);
    assert.equal(record.newLeadStatus, 'LOST');
    assert.equal(record.newLifecycleStatus, 'NOT_INTERESTED');
    assert.equal(record.salesAction.actionType, SalesActionType.STOP_CAMPAIGN);

    // Verify Business is preserved in database (not deleted)
    const b = await prisma.business.findUnique({ where: { id: lead4Id } });
    assert.ok(b);
    assert.equal(b?.leadStatus, 'LOST');
    assert.equal(b?.lifecycleStatus, 'NOT_INTERESTED');

    // Conversation history preserved in Timeline
    const t = await prisma.timeline.findFirst({
      where: { businessId: lead4Id, source: 'INBOUND_REPLY' },
    });
    assert.ok(t);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5 — OPT-OUT / STOP
  // ─────────────────────────────────────────────────────────────
  it('Test 5 — Opt-out: "Please don\'t message me again."', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead5Id,
      text: "Please don't message me again.",
      messageId: `msg_t5_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.STOP);
    assert.equal(record.newLeadStatus, 'LOST');
    assert.equal(record.newLifecycleStatus, 'OPTED_OUT');
    assert.equal(record.salesAction.actionType, SalesActionType.BLOCK_OUTREACH);

    // Verify Business is ARCHIVED and lifecycleStatus is OPTED_OUT
    const b = await prisma.business.findUnique({ where: { id: lead5Id } });
    assert.equal(b?.status, 'ARCHIVED');
    assert.equal(b?.lifecycleStatus, 'OPTED_OUT');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6 — LATER
  // ─────────────────────────────────────────────────────────────
  it('Test 6 — Later: "Contact me next month."', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead6Id,
      text: 'Contact me next month.',
      messageId: `msg_t6_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.LATER);
    assert.equal(record.newLifecycleStatus, 'FOLLOW_UP_LATER');
    assert.equal(record.salesAction.actionType, SalesActionType.FOLLOW_UP_LATER);
    assert.ok(record.salesAction.suggestedFollowUpDate);

    // Verify timeline has nextFollowUp date set
    const t = await prisma.timeline.findFirst({
      where: { businessId: lead6Id, source: 'INBOUND_REPLY' },
    });
    assert.ok(t?.nextFollowUp);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7 — AMBIGUOUS (DO NOT OVER-CLASSIFY)
  // ─────────────────────────────────────────────────────────────
  it('Test 7 — Ambiguous: "Okay." -> UNCLEAR (Not marked as INTERESTED)', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead7Id,
      text: 'Okay.',
      messageId: `msg_t7_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.classification.category, ReplyCategory.UNCLEAR);
    assert.notEqual(record.classification.category, ReplyCategory.INTERESTED);
    assert.equal(record.newLifecycleStatus, 'HUMAN_REVIEW');
    assert.equal(record.salesAction.actionType, SalesActionType.HUMAN_REVIEW);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8 — DUPLICATE WEBHOOK (IDEMPOTENCY)
  // ─────────────────────────────────────────────────────────────
  it('Test 8 — Duplicate webhook: Send same provider message twice', async () => {
    const duplicateMessageId = `wa_msg_dup_${Date.now()}`;
    const input = {
      tenantId: TENANT_A,
      leadId: lead8Id,
      text: 'Yes, tell me more.',
      messageId: duplicateMessageId,
      timestamp: new Date().toISOString(),
    };

    // First send
    const firstResult = await replyProcessingService.processInboundReply(input);
    assert.equal(firstResult.isDuplicate, false);

    // Second send (retry)
    const secondResult = await replyProcessingService.processInboundReply(input);
    assert.equal(secondResult.isDuplicate, true);

    // Verify exactly ONE timeline message exists in database for this message ID
    const count = await prisma.timeline.count({
      where: {
        businessId: lead8Id,
        content: { contains: duplicateMessageId },
      },
    });
    assert.equal(count, 1, 'Expected exactly 1 database message, not 2');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 9 — UNKNOWN CONTACT
  // ─────────────────────────────────────────────────────────────
  it('Test 9 — Unknown contact: Unrecognized number without lead attachment', async () => {
    const unknownPhone = '+919999900000';
    const input = {
      tenantId: TENANT_A,
      from: unknownPhone,
      text: 'Hello, who is this?',
      messageId: `wa_msg_unknown_${Date.now()}`,
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.isUnknownContact, true);
    assert.equal(record.leadId, null);
    assert.equal(record.newLeadStatus, 'UNKNOWN_CONTACT');
    assert.equal(record.salesAction.actionType, SalesActionType.LOG_UNKNOWN);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 10 — TENANT ISOLATION
  // ─────────────────────────────────────────────────────────────
  it('Test 10 — Tenant isolation: Tenant A cannot access Tenant B lead', async () => {
    const input = {
      tenantId: TENANT_A, // Request claims Tenant A
      leadId: lead10Id,   // Lead 10 is registered to Tenant B
      text: 'Yes, interested in demo.',
      messageId: `wa_msg_tenant_violation_${Date.now()}`,
    };

    await assert.rejects(
      async () => {
        await replyProcessingService.processInboundReply(input);
      },
      /Tenant isolation violation/i
    );

    // Confirm Lead 10 remains untouched
    const b = await prisma.business.findUnique({ where: { id: lead10Id } });
    assert.equal(b?.lifecycleStatus, LeadLifecycleStatus.SENT);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 11 — AI FAILURE
  // ─────────────────────────────────────────────────────────────
  it('Test 11 — AI failure: Graceful fallback to UNCLEAR without data loss', async () => {
    // Non-deterministic ambiguous text with deterministic rules bypassed
    const classification = await replyProcessingService.classifyReply({
      text: 'We are contemplating various alternatives for our system configuration.',
      forceDeterministicOnly: true, // Forces AI path exhaustion fallback
    });

    assert.equal(classification.category, ReplyCategory.UNCLEAR);
    assert.ok(classification.confidence <= 0.6);

    // Verify service persists message safely even with UNCLEAR fallback
    const input = {
      tenantId: TENANT_A,
      leadId: lead7Id,
      text: 'We are contemplating various alternatives for our system configuration.',
      messageId: `wa_msg_ai_fail_${Date.now()}`,
    };

    const record = await replyProcessingService.processInboundReply(input);
    assert.ok(record.replyId);
    assert.equal(record.newLifecycleStatus, 'HUMAN_REVIEW');

    const timeline = await prisma.timeline.findFirst({
      where: { businessId: lead7Id, content: { contains: input.messageId } },
    });
    assert.ok(timeline, 'Original message must remain stored even if AI fails');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 12 — PIPELINE ATTRIBUTION
  // ─────────────────────────────────────────────────────────────
  it('Test 12 — Pipeline attribution: Reply -> Lead -> Campaign -> PipelineRun -> Outbound', async () => {
    const input = {
      tenantId: TENANT_A,
      leadId: lead12Id,
      campaignId: CAMPAIGN_ID,
      pipelineRunId: PIPELINE_RUN_ID,
      text: 'Yes, sounds interesting! Let us schedule a meeting tomorrow.',
      messageId: `wa_msg_attrib_${Date.now()}`,
      replyToMessageId: 'outreach_msg_original_123',
    };

    const record = await replyProcessingService.processInboundReply(input);
    processedRecords.push(record);

    assert.equal(record.leadId, lead12Id);
    assert.equal(record.campaignId, CAMPAIGN_ID);
    assert.equal(record.pipelineRunId, PIPELINE_RUN_ID);
    assert.equal(record.classification.category, ReplyCategory.MEETING_REQUEST);
    assert.ok(record.conversationContextSummary?.includes('Original outreach message'));

    // Verify DailyPipelineRun counters incremented
    const updatedRun = await prisma.dailyPipelineRun.findUnique({
      where: { id: PIPELINE_RUN_ID },
    });
    assert.ok(updatedRun);
    assert.ok((updatedRun.replied || 0) >= 1, 'PipelineRun replied count must increment');
    assert.ok((updatedRun.opportunities || 0) >= 1, 'Meeting request must increment opportunities');

    // Verify P5.10 Handoff payload
    const handoff = replyProcessingService.buildP510Handoff(record);
    assert.equal(handoff.leadId, lead12Id);
    assert.equal(handoff.campaignId, CAMPAIGN_ID);
    assert.equal(handoff.pipelineRunId, PIPELINE_RUN_ID);
    assert.equal(handoff.classification, ReplyCategory.MEETING_REQUEST);
    assert.equal(handoff.conversationStatus, 'MEETING_PENDING');
    assert.equal(handoff.nextAction, SalesActionType.SCHEDULE_MEETING);
    assert.equal(handoff.handoffTo, 'P5.10_FOLLOWUP_ENGINE');
  });

  // ─────────────────────────────────────────────────────────────
  // SECTION 28 — REPLY METRICS CALCULATION
  // ─────────────────────────────────────────────────────────────
  it('Section 28 — Reply Metrics Calculation: Aggregates category counts accurately', async () => {
    const metrics = replyProcessingService.computeMetrics(processedRecords);

    assert.ok(metrics.totalInbound >= 7);
    assert.ok(metrics.matchedReplies >= 6);
    assert.ok(metrics.unknownContacts >= 1);
    assert.ok(metrics.interested >= 1);
    assert.ok(metrics.questions >= 1);
    assert.ok(metrics.meetingRequests >= 2);
    assert.ok(metrics.notInterested >= 1);
    assert.ok(metrics.optOuts >= 1);
    assert.ok(metrics.later >= 1);
    assert.ok(metrics.unclear >= 1);
    assert.ok(metrics.deterministicCount >= 5);
  });
});
