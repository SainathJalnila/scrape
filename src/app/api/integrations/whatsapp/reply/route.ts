import { NextRequest, NextResponse } from 'next/server';
import { replyProcessingService } from '@/services/reply-processing.service';
import { whatsappDeliveryService } from '@/services/whatsapp-delivery.service';
import { conversationDecisionService } from '@/services/conversation-decision.service';
import { conversationResponseService } from '@/services/conversation-response.service';
import { conversationValidationService } from '@/services/conversation-validation.service';

export interface WhatsAppInboundReplyPayload {
  tenantId?: string;
  leadId?: string | number;
  from?: string;
  contactPhone?: string;
  chatId?: string;
  messageId?: string;
  providerMessageId?: string;
  content?: string;
  text?: string;
  replyToMessageId?: string | null;
  receivedAt?: string | Date;
  timestamp?: string | Date;
  eventId?: string;
  campaignId?: string;
  pipelineRunId?: string;
}

/**
 * POST /api/integrations/whatsapp/reply
 *
 * P5.9: Receives inbound WhatsApp reply from WhatsApp Auto Sender / Sandesh,
 * associates with tenant, lead, business, campaign, and pipeline run,
 * applies deterministic rules + AI classification, updates CRM lead lifecycle,
 * enforces opt-out / STOP, schedules sales action, and outputs P5.10 handoff.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as WhatsAppInboundReplyPayload;
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }

    // Security: Validate token if SANDESH_API_KEY is configured
    const authHeader = request.headers.get('authorization') || '';
    const configuredApiKey = (process.env.SANDESH_API_KEY || '').trim();
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (configuredApiKey && token && token !== configuredApiKey) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid API key' },
        { status: 401 }
      );
    }

    const tenantHeader = request.headers.get('x-tenant-id') || '';
    const tenantId =
      body.tenantId ||
      tenantHeader ||
      process.env.SANDESH_TENANT_ID ||
      'c493c7df-3a48-4f49-943a-08788e26dd39';

    const rawPhone = body.contactPhone || body.from || '';
    const messageText = body.content || body.text || '';
    const messageId =
      body.messageId ||
      body.providerMessageId ||
      `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Validate that we have at least one identifier
    if (!body.leadId && !rawPhone && !body.chatId && !body.replyToMessageId) {
      return NextResponse.json(
        {
          success: false,
          error: 'At least one contact identifier (leadId, contactPhone, from, or replyToMessageId) is required',
        },
        { status: 400 }
      );
    }

    // Execute P5.9 Core Inbound Reply Processing
    const processedRecord = await replyProcessingService.processInboundReply({
      tenantId,
      leadId: body.leadId,
      from: body.from || rawPhone,
      contactPhone: rawPhone,
      chatId: body.chatId,
      messageId,
      text: messageText,
      content: messageText,
      replyToMessageId: body.replyToMessageId,
      timestamp: body.receivedAt || body.timestamp,
      campaignId: body.campaignId,
      pipelineRunId: body.pipelineRunId,
    });

    // P5.8: Inform WhatsApp Delivery Engine for tracking if lead is known
    const resolvedLeadId = processedRecord.leadId || body.leadId;
    if (resolvedLeadId) {
      await whatsappDeliveryService
        .handleInboundReply({
          tenantId,
          leadId: resolvedLeadId,
          content: messageText,
          contactPhone: rawPhone,
          messageId,
          replyToMessageId: body.replyToMessageId,
          receivedAt: body.receivedAt || body.timestamp,
        })
        .catch(() => null);
    }

    // Section 33: Prepare P5.10 Handoff
    const handoff = replyProcessingService.buildP510Handoff(processedRecord);

    // P5.10.1: Deterministic Conversation State & Decision Engine
    const decision = await conversationDecisionService
      .evaluateFromP59Record(processedRecord)
      .catch((err) => {
        console.warn('[P5.10.1] Failed to evaluate conversation decision:', err);
        return null;
      });

    // P5.10.2: AI Response Generation Engine (No WhatsApp sending here)
    let generatedResponse = null;
    let validationResult = null;
    if (decision) {
      generatedResponse = await conversationResponseService
        .generateResponseForDecision(decision, processedRecord.messageText)
        .catch((err) => {
          console.warn('[P5.10.2] Failed to generate AI response:', err);
          return null;
        });

      // P5.10.3: Automated Response Validation & Safety Engine
      if (generatedResponse && generatedResponse.responseRequired && generatedResponse.response) {
        validationResult = await conversationValidationService
          .validateP5102Payload(generatedResponse, {
            tenantId,
            inboundText: processedRecord.messageText,
            classification: processedRecord.classification.category,
            automationEnabled: decision.automationAllowed,
            humanTakeover: decision.requiresHuman,
          })
          .catch((err) => {
            console.warn('[P5.10.3] Failed to validate generated response:', err);
            return null;
          });
      }
    }

    const message = processedRecord.isUnknownContact
      ? 'Inbound reply logged for UNKNOWN_CONTACT'
      : `Lead #${processedRecord.leadId} classified as ${processedRecord.classification.category} -> ${processedRecord.salesAction.actionTitle}`;

    return NextResponse.json({
      success: true,
      message,
      data: {
        ...processedRecord,
        leadStatus: processedRecord.newLeadStatus,
      },
      handoff,
      decision,
      generatedResponse,
      validationResult,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[API] /api/integrations/whatsapp/reply error:', err);

    if (errMsg.includes('Tenant isolation violation') || errMsg.includes('TENANT_MISMATCH')) {
      return NextResponse.json(
        { success: false, error: errMsg, code: 'TENANT_MISMATCH' },
        { status: 403 }
      );
    }

    if (errMsg.includes('LEAD_NOT_FOUND')) {
      return NextResponse.json(
        { success: false, error: errMsg, code: 'LEAD_NOT_FOUND' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 }
    );
  }
}

