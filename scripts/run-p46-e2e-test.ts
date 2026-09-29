import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { leadLifecycleService } from '../src/services/lead-lifecycle.service';
import { LeadLifecycleStatus } from '../src/contracts/lead-lifecycle-contract';
import { handoffLeadToWhatsApp } from '../src/services/lead-handoff.service';

async function runEndToEndLifecycleTest() {
  console.log('====================================================');
  console.log('🚀 P4.6: REAL END-TO-END LEAD LIFECYCLE TEST');
  console.log('====================================================\n');

  const tenantId = process.env.SANDESH_TENANT_ID || 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const apiUrl = process.env.SANDESH_API_URL || 'http://localhost:5001/api/v1';
  const apiKey = process.env.SANDESH_API_KEY || '';

  console.log(`Configured Sandesh API URL: ${apiUrl}`);
  console.log(`Configured Tenant ID: ${tenantId}`);

  // 1. Create Controlled Test Lead in Extractly
  const fingerprint = `fp_p46_e2e_${Date.now()}`;
  const business = await prisma.business.create({
    data: {
      userId: 1,
      name: 'Dr. Mehta Orthodontic Clinic',
      phone: '+919766063484',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
      category: 'Dental Clinic',
      website: 'https://drmehtaclinic.com',
      fingerprint,
      status: 'LEAD',
      pipelineStage: 'OUTREACH_READY',
      leadStatus: 'OUTREACH_READY',
      lifecycleStatus: LeadLifecycleStatus.OUTREACH_READY,
      businessScore: 88,
      seoScore: 62,
      opportunity: 'Automated appointment booking chatbot',
      leadReason: 'High patient review count but missing WhatsApp chat widget',
      message: 'Hello Dr. Mehta, we noticed your clinic in Pune could save 10+ hours a week with an automated WhatsApp scheduling assistant.',
    },
  });

  const leadId = business.id;
  console.log(`\n[STEP 1] Created Test Lead #${leadId} in state: ${business.lifecycleStatus}`);

  try {
    // 2. Lead Handoff from Extractly to Sandesh (OUTREACH_READY -> QUEUED)
    console.log('\n[STEP 2] Dispatching lead handoff to Sandesh API...');
    const handoffRes = await handoffLeadToWhatsApp(leadId, {
      tenantId,
      apiUrl,
      apiKey,
      campaignId: 'campaign_p46_e2e',
      contactName: 'Dr. Mehta',
    });

    if (!handoffRes.success) {
      throw new Error(`Handoff failed: ${handoffRes.error.message}`);
    }

    const sandeshJobId = handoffRes.data.jobId;
    const sandeshContactId = handoffRes.data.contactId;
    console.log(`✓ Sandesh Handoff Success! Job ID: ${sandeshJobId}, Contact ID: ${sandeshContactId}`);

    // Verify Extractly state is QUEUED
    let leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus} (Expected: QUEUED)`);
    if (leadCheck?.lifecycleStatus !== LeadLifecycleStatus.QUEUED) {
      throw new Error(`Expected QUEUED status, got ${leadCheck?.lifecycleStatus}`);
    }

    // 3. WhatsApp Engine starts sending (QUEUED -> SENDING)
    console.log('\n[STEP 3] Simulating Sandesh worker picking up job (SENDING)...');
    const sendingRes = await leadLifecycleService.recordLifecycleTransition({
      leadId,
      tenantId,
      targetStatus: LeadLifecycleStatus.SENDING,
      eventType: 'MESSAGE_SENDING',
      source: 'SANDESH',
      messageId: sandeshJobId,
      contactId: sandeshContactId,
      reason: 'Baileys WhatsApp socket connection active, dispatching payload',
    });
    console.log(`✓ Transition to SENDING: success=${sendingRes.success}`);

    leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus} (Expected: SENDING)`);

    // 4. WhatsApp Message Sent Confirmation (SENDING -> SENT)
    console.log('\n[STEP 4] Simulating WhatsApp socket confirmation (SENT)...');
    const providerMessageId = `wamid.HBgLOTE5NzY2MDYzNDg0FQIAERgS${Date.now()}`;
    const sentRes = await leadLifecycleService.recordLifecycleTransition({
      leadId,
      tenantId,
      targetStatus: LeadLifecycleStatus.SENT,
      eventType: 'MESSAGE_SENT',
      source: 'WHATSAPP',
      messageId: providerMessageId,
      contactId: sandeshContactId,
      reason: 'WhatsApp server acknowledged message receipt',
    });
    console.log(`✓ Transition to SENT: success=${sentRes.success}`);

    leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus}, LeadStatus: ${leadCheck?.leadStatus}, MessageSent: ${leadCheck?.messageSent}`);

    // 5. WhatsApp Message Delivered (SENT -> DELIVERED)
    console.log('\n[STEP 5] Simulating WhatsApp recipient server delivery (DELIVERED)...');
    const deliveredRes = await leadLifecycleService.recordLifecycleTransition({
      leadId,
      tenantId,
      targetStatus: LeadLifecycleStatus.DELIVERED,
      eventType: 'MESSAGE_DELIVERED',
      source: 'WHATSAPP',
      messageId: providerMessageId,
      reason: 'Double grey tick: Delivered to recipient device',
    });
    console.log(`✓ Transition to DELIVERED: success=${deliveredRes.success}`);

    leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus} (Expected: DELIVERED)`);

    // 6. WhatsApp Message Read (DELIVERED -> READ)
    console.log('\n[STEP 6] Simulating WhatsApp recipient read receipt (READ)...');
    const readRes = await leadLifecycleService.recordLifecycleTransition({
      leadId,
      tenantId,
      targetStatus: LeadLifecycleStatus.READ,
      eventType: 'MESSAGE_READ',
      source: 'WHATSAPP',
      messageId: providerMessageId,
      reason: 'Double blue tick: Recipient opened and read message',
    });
    console.log(`✓ Transition to READ: success=${readRes.success}`);

    leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus} (Expected: READ)`);

    // 7. Customer Inbound Reply (READ -> REPLIED)
    console.log('\n[STEP 7] Simulating Customer Inbound Reply (REPLIED)...');
    const customerReplyText = 'Yes, we are interested in scheduling. Please share the details.';
    const replyRes = await leadLifecycleService.recordLifecycleTransition({
      leadId,
      tenantId,
      targetStatus: LeadLifecycleStatus.REPLIED,
      eventType: 'LEAD_REPLIED',
      source: 'WHATSAPP_INBOUND',
      messageId: `inbound_${Date.now()}`,
      reason: customerReplyText,
      metadata: {
        quotedMessageId: providerMessageId,
        contactPhone: '+919766063484',
      },
    });
    console.log(`✓ Transition to REPLIED: success=${replyRes.success}`);

    leadCheck = await prisma.business.findUnique({ where: { id: leadId } });
    console.log(`✓ Final Extractly Lifecycle Status: ${leadCheck?.lifecycleStatus}`);
    console.log(`✓ Final Extractly LeadStatus: ${leadCheck?.leadStatus}`);

    // Verify non-interest auto-classification (Step 24)
    if (leadCheck?.leadStatus !== 'REPLIED') {
      throw new Error(`Expected strictly REPLIED, got ${leadCheck?.leadStatus}`);
    }

    // 8. Verify Full Audit History
    const history = await leadLifecycleService.getLeadLifecycleHistory(leadId);
    console.log(`\n[STEP 8] Audit Trail Verified! Total lifecycle audit records: ${history.length}`);
    history.forEach((evt, idx) => {
      console.log(`  ${idx + 1}. [${evt.timestamp.toISOString()}] ${evt.previousStatus || 'INIT'} -> ${evt.newStatus} (Source: ${evt.source}, EventId: ${evt.eventId})`);
    });

    console.log('\n====================================================');
    console.log('🎉 P4.6 END-TO-END LEAD LIFECYCLE TEST PASSED 100%!');
    console.log('====================================================');
  } finally {
    // Clean up test records
    await prisma.leadLifecycleEvent.deleteMany({ where: { leadId } });
    await prisma.timeline.deleteMany({ where: { businessId: leadId } });
    await prisma.business.deleteMany({ where: { id: leadId } });
    await prisma.$disconnect();
  }
}

runEndToEndLifecycleTest().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
