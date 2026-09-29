import 'dotenv/config';
import { describe, it, beforeEach, afterEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../../../src/lib/prisma';
import { LeadLifecycleStatus } from '../../../src/contracts/lead-lifecycle-contract';
import { POST as lifecyclePost, GET as lifecycleGet } from '../../../src/app/api/integrations/whatsapp/lifecycle/route';
import { POST as replyPost } from '../../../src/app/api/integrations/whatsapp/reply/route';

describe('P4.6: Lifecycle & Reply API Route Tests', () => {
  const TEST_TENANT = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  let testBusinessId: number;

  beforeEach(async () => {
    const created = await prisma.business.create({
      data: {
        userId: 1,
        name: 'API Route Test Dental',
        phone: '+919766063484',
        fingerprint: `fp_api_route_${Date.now()}_${Math.random()}`,
        status: 'LEAD',
        pipelineStage: 'OUTREACH_READY',
        leadStatus: 'OUTREACH_READY',
        lifecycleStatus: LeadLifecycleStatus.OUTREACH_READY,
      },
    });
    testBusinessId = created.id;
  });

  afterEach(async () => {
    if (testBusinessId) {
      await prisma.leadLifecycleEvent.deleteMany({ where: { leadId: testBusinessId } });
      await prisma.timeline.deleteMany({ where: { businessId: testBusinessId } });
      await prisma.business.deleteMany({ where: { id: testBusinessId } });
    }
  });

  it('POST /api/integrations/whatsapp/lifecycle successfully updates state to QUEUED and SENT', async () => {
    const reqQueued = new NextRequest('http://localhost:3000/api/integrations/whatsapp/lifecycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: `evt_api_queued_${Date.now()}`,
        eventType: 'MESSAGE_QUEUED',
        targetStatus: 'QUEUED',
        source: 'SANDESH',
        tenantId: TEST_TENANT,
        leadId: testBusinessId,
        reason: 'Outreach queued in Sandesh engine',
      }),
    });

    const resQueued = await lifecyclePost(reqQueued);
    const jsonQueued = await resQueued.json();
    assert.equal(resQueued.status, 200);
    assert.equal(jsonQueued.success, true);
    assert.equal(jsonQueued.data.newStatus, 'QUEUED');

    // Send SENT event
    const reqSent = new NextRequest('http://localhost:3000/api/integrations/whatsapp/lifecycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: `evt_api_sent_${Date.now()}`,
        eventType: 'MESSAGE_SENT',
        targetStatus: 'SENT',
        source: 'WHATSAPP',
        tenantId: TEST_TENANT,
        leadId: testBusinessId,
        messageId: 'wamid.HBgLOTE5NzY2MDYzNDg0',
      }),
    });

    const resSent = await lifecyclePost(reqSent);
    const jsonSent = await resSent.json();
    assert.equal(resSent.status, 200);
    assert.equal(jsonSent.success, true);
    assert.equal(jsonSent.data.newStatus, 'SENT');
  });

  it('GET /api/integrations/whatsapp/lifecycle returns audit history', async () => {
    // Record an event first
    const reqSent = new NextRequest('http://localhost:3000/api/integrations/whatsapp/lifecycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: `evt_api_history_${Date.now()}`,
        eventType: 'MESSAGE_SENT',
        targetStatus: 'SENT',
        source: 'WHATSAPP',
        tenantId: TEST_TENANT,
        leadId: testBusinessId,
      }),
    });
    await lifecyclePost(reqSent);

    // Retrieve history
    const getReq = new NextRequest(`http://localhost:3000/api/integrations/whatsapp/lifecycle?leadId=${testBusinessId}`);
    const getRes = await lifecycleGet(getReq);
    const getJson = await getRes.json();

    assert.equal(getRes.status, 200);
    assert.equal(getJson.success, true);
    assert.ok(getJson.data.historyCount >= 1);
    assert.equal(getJson.data.events[0].leadId, testBusinessId);
  });

  it('POST /api/integrations/whatsapp/reply marks lead as REPLIED', async () => {
    // Setup to SENT first
    await prisma.business.update({
      where: { id: testBusinessId },
      data: { lifecycleStatus: 'SENT' },
    });

    const reqReply = new NextRequest('http://localhost:3000/api/integrations/whatsapp/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: TEST_TENANT,
        leadId: testBusinessId,
        content: 'Hi, I received your message. Tell me about pricing.',
        contactPhone: '+919766063484',
        messageId: 'inbound_msg_987',
      }),
    });

    const resReply = await replyPost(reqReply);
    const jsonReply = await resReply.json();

    assert.equal(resReply.status, 200);
    assert.equal(jsonReply.success, true);
    assert.equal(jsonReply.data.leadStatus, 'REPLIED');

    const business = await prisma.business.findUnique({ where: { id: testBusinessId } });
    assert.equal(business?.leadStatus, 'REPLIED');
    assert.equal(business?.lifecycleStatus, 'REPLIED');
  });

  after(async () => {
    await prisma.$disconnect();
  });
});
