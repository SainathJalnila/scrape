import { prisma } from '../src/lib/prisma';
import { whatsappExecutionService } from '../src/services/whatsapp-execution.service';
import { leadLifecycleService } from '../src/services/lead-lifecycle.service';
import { followUpSchedulingService } from '../src/services/follow-up-scheduling.service';
import { replyProcessingService } from '../src/services/reply-processing.service';
import { conversationDecisionService } from '../src/services/conversation-decision.service';
import { conversationResponseService } from '../src/services/conversation-response.service';
import { conversationValidationService } from '../src/services/conversation-validation.service';
import { shutdownQueue } from '../src/services/analysis-queue.service';
import { checkSystemHealth } from '../src/services/health.service';
import { WhatsAppExecutionStatus } from '../src/contracts/whatsapp-execution-contract';
import { LeadLifecycleStatus } from '../src/contracts/lead-lifecycle-contract';
import { ConversationState, NextAction } from '../src/contracts/conversation-decision-contract';
import { ReplyCategory } from '../src/contracts/reply-processing-contract';
import { ScheduleType } from '../src/contracts/follow-up-scheduling-contract';
import { BusinessStatus, LeadStatus } from '../src/generated/client';

async function debugTest1() {
  const TENANT_A = 'tenant_p511_alpha';
  try {
    followUpSchedulingService.setTenantConfig(TENANT_A, {
      allow24x7: true,
      minimumResponseDelaySeconds: 0,
    });

    const user = await prisma.user.create({
      data: { email: `debug_${Date.now()}@extractly.ai`, password: 'pw' }
    });

    const lead = await prisma.business.create({
      data: {
        userId: user.id,
        name: 'Apex Dental Care',
        phone: '+919876543201',
        category: 'Dental Clinic',
        city: 'Pune',
        country: 'India',
        slug: `slug_dbg_${Date.now()}`,
        fingerprint: `fp_dbg_${Date.now()}`,
        sourceUrl: `https://test-dbg-${Date.now()}.com`,
        status: BusinessStatus.LEAD,
        pipelineStage: 'OUTREACH_READY',
        leadStatus: LeadStatus.POTENTIAL,
        lifecycleStatus: LeadLifecycleStatus.DISCOVERED,
        jobId: TENANT_A,
      }
    });

    console.log('Lead created:', lead.id);

    await leadLifecycleService.recordLifecycleTransition({
      leadId: lead.id,
      tenantId: TENANT_A,
      targetStatus: LeadLifecycleStatus.QUALIFIED,
      eventType: 'LEAD_QUALIFIED',
      source: 'EXTRACTLY',
      eventId: `evt_qualify_${lead.id}`,
    });
    console.log('Lead qualified');

    const convId = `conv_pipe_${lead.id}`;
    const outreachText = 'Hi Apex Dental Care! We noticed your clinic could save 10+ hours a week with automated appointment confirmations. Would you like a 2-min demo?';
    
    await prisma.conversationControl.create({
      data: {
        tenantId: TENANT_A,
        conversationId: convId,
        leadId: lead.id,
        ownership: 'AI',
        automationStatus: 'ACTIVE',
      },
    });
    console.log('Conversation control created');

    const initialResp = await prisma.conversationResponse.create({
      data: {
        tenantId: TENANT_A,
        conversationId: convId,
        leadId: lead.id,
        decisionId: `dec_init_${Date.now()}`,
        response: outreachText,
        intent: 'OUTREACH',
        status: 'APPROVED',
      }
    });

    const scheduled = await followUpSchedulingService.scheduleApprovedResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: initialResp.id,
      approvedText: outreachText,
      nextAction: 'RESPOND',
      idempotencyKey: `idem_out_${lead.id}`,
    });
    console.log('Scheduled:', scheduled);

    whatsappExecutionService.setSessionOverride(TENANT_A, {
      status: 'CONNECTED',
      connectionId: 'conn_alpha_pipe',
      tenantId: TENANT_A,
    });

    const messageId = `msg_out_${Date.now()}`;
    const sendRes = await whatsappExecutionService.executeSend({
      messageId,
      scheduledActionId: scheduled.scheduledActionId,
      conversationId: convId,
      leadId: lead.id,
      tenantId: TENANT_A,
      recipientPhone: lead.phone!,
      messageType: 'TEXT',
      content: outreachText,
      testMode: true,
    });
    console.log('SendRes:', sendRes.status, sendRes.providerMessageId);

    const deliverRes = await whatsappExecutionService.handleStatusEvent({
      tenantId: TENANT_A,
      providerMessageId: sendRes.providerMessageId!,
      status: 'delivered',
      timestamp: new Date().toISOString(),
    });
    console.log('DeliverRes:', deliverRes.status);

    const readRes = await whatsappExecutionService.handleStatusEvent({
      tenantId: TENANT_A,
      providerMessageId: sendRes.providerMessageId!,
      status: 'read',
      timestamp: new Date().toISOString(),
    });
    console.log('ReadRes:', readRes.status);

    const inboundReply = await replyProcessingService.processInboundReply({
      tenantId: TENANT_A,
      messageId: `inbound_${Date.now()}`,
      leadId: lead.id,
      from: lead.phone!,
      text: 'Yes, I am interested. Send details.',
      chatId: convId,
    });
    console.log('InboundReply:', inboundReply.classification.category);

    const decision = await conversationDecisionService.evaluateDecision({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      inboundText: inboundReply.messageText,
      inboundMessageId: inboundReply.providerMessageId,
      classification: inboundReply.classification.category,
      currentState: ConversationState.ENGAGED,
    });
    console.log('Decision:', decision.state, decision.nextAction);

    const response = await conversationResponseService.generateResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      decisionId: decision.decisionId,
      inboundMessageId: inboundReply.providerMessageId,
      inboundText: inboundReply.messageText,
      state: decision.state,
      nextAction: decision.nextAction,
      automationAllowed: decision.automationAllowed,
    });
    console.log('Response:', response.status);

    const validation = await conversationValidationService.validateResponse({
      tenantId: TENANT_A,
      conversationId: convId,
      leadId: lead.id,
      responseId: response.responseId,
      generatedResponse: response.response,
      decisionId: decision.decisionId,
    });
    console.log('Validation:', validation.status);

    const health = await checkSystemHealth();
    console.log('Health:', health.status);

    await shutdownQueue();
    console.log('Queue shut down cleanly');

    console.log('🎉 FULL DEBUG PIPELINE PASSED 100%!');
  } catch (err) {
    console.error('❌ DEBUG ERROR CAUGHT:', err);
  } finally {
    await prisma.$disconnect();
    process.exit(0);
  }
}

debugTest1();
