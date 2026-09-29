import { describe, it, beforeEach, afterEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { processInboundReply } from '../../../src/services/whatsapp-inbound-reply.service';
import { prisma } from '../../../src/lib/prisma';
import { LeadStatus } from '../../../src/generated/client';

describe('P4.5: Extractly Inbound WhatsApp Reply Processing Tests', () => {
  let testBusinessId: number;

  beforeEach(async () => {
    // Create a temporary test business with OUTREACH_READY status
    const created = await prisma.business.create({
      data: {
        userId: 1,
        name: 'P4.5 Inbound Test Dental',
        phone: '+919766063484',
        fingerprint: `fp_p45_test_${Date.now()}`,
        leadStatus: LeadStatus.OUTREACH_READY,
        status: 'LEAD',
        pipelineStage: 'OUTREACH_READY',
      },
    });
    testBusinessId = created.id;
  });

  afterEach(async () => {
    if (testBusinessId) {
      await prisma.timeline.deleteMany({ where: { businessId: testBusinessId } });
      await prisma.business.deleteMany({ where: { id: testBusinessId } });
    }
  });

  it('Step 11: Updates lead status strictly to REPLIED upon customer reply', async () => {
    const replyText = 'Yes, tell me more about your AI scheduling bot.';
    const result = await processInboundReply({
      leadId: testBusinessId,
      content: replyText,
      contactPhone: '+919766063484',
      replyToMessageId: '3EB0_OUTREACH_123',
      receivedAt: new Date(),
    });

    assert.equal(result.success, true);
    assert.equal(result.leadStatus, LeadStatus.REPLIED);
    assert.notEqual(result.leadStatus, 'INTERESTED');

    // Verify database state
    const refreshed = await prisma.business.findUnique({
      where: { id: testBusinessId },
    });
    assert.equal(refreshed?.leadStatus, LeadStatus.REPLIED);
  });

  it('Step 8: Creates Timeline entry with type WHATSAPP and source INBOUND_REPLY', async () => {
    const replyText = 'Not interested right now, thanks.';
    const result = await processInboundReply({
      leadId: testBusinessId,
      content: replyText,
      receivedAt: new Date(),
    });

    assert.equal(result.success, true);
    assert.ok(result.timelineId);

    const timeline = await prisma.timeline.findUnique({
      where: { id: result.timelineId },
    });
    assert.ok(timeline);
    assert.equal(timeline?.businessId, testBusinessId);
    assert.equal(timeline?.type, 'WHATSAPP');
    assert.equal(timeline?.source, 'INBOUND_REPLY');
    assert.equal(timeline?.content, replyText);
  });

  it('Throws error when leadId does not exist', async () => {
    await assert.rejects(
      async () => {
        await processInboundReply({
          leadId: 99999999,
          content: 'Hello',
        });
      },
      /not found/i
    );
  });

  after(async () => {
    await prisma.$disconnect();
    setTimeout(() => process.exit(0), 50);
  });
});
