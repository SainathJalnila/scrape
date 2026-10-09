/**
 * P5.9 — Reply Detection & Lead Conversation Processing Service
 *
 * Implements inbound WhatsApp reply handling, multi-identifier lead resolution,
 * server-side tenant isolation, deterministic & AI classification,
 * CRM lead lifecycle updates, opt-out enforcement, sales actions,
 * pipeline attribution, and P5.10 conversation handoff.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';
import { Business, BusinessStatus, LeadStatus } from '@/generated/client';
import { followUpSchedulingService } from './follow-up-scheduling.service';
import {
  InboundMessageInput,
  P510ConversationHandoffPayload,
  ProcessedReplyRecord,
  ReplyCategory,
  ReplyClassificationResult,
  ReplyProcessingMetrics,
  SalesAction,
  SalesActionType,
} from '@/contracts/reply-processing-contract';

// ─────────────────────────────────────────────────────────────
// DETERMINISTIC PATTERNS (Section 11)
// ─────────────────────────────────────────────────────────────

const STOP_PATTERNS = [
  /\b(?:stop|unsubscribe|remove me|don't message|dont message|cancel|leave me alone|do not text|do not message|block me|opt out)\b/i,
  /^stop$/i,
  /^unsubscribe$/i,
];

const NOT_INTERESTED_PATTERNS = [
  /\b(?:not interested|no thanks|no thank you|not looking|don't want|dont want|never contact|pass on this|wrong number)\b/i,
  /^no$/i,
  /^not interested$/i,
];

const CALL_REQUEST_PATTERNS = [
  /\b(?:call me|give me a call|ring me|can you call|call on this number|reach me on call|please call)\b/i,
];

const MEETING_REQUEST_PATTERNS = [
  /\b(?:let's meet|lets meet|meet tomorrow|discuss.*tomorrow|discuss this tomorrow|can we discuss|discuss on call|schedule a call|schedule a meeting|have a call tomorrow|book a time|zoom meeting|google meet|meet on|available tomorrow)\b/i,
];

const INTERESTED_PATTERNS = [
  /\b(?:yes interested|i am interested|sounds interesting|i'm interested|definitely interested|love to know more|tell me more|let's do it|lets do it|ready to proceed|i would like to know)\b/i,
  /\b(?:yes please|yes, please|interested)\b/i,
];

const REQUEST_DETAILS_PATTERNS = [
  /\b(?:send details|share details|more info|send more info|share brochure|email me details|send presentation|pricing details|portfolio|send proposal)\b/i,
];

const LATER_PATTERNS = [
  /\b(?:contact me next month|next month|next week|after a week|contact later|follow up later|busy right now|busy currently|traveling now|ping me later)\b/i,
];

const UNCLEAR_PATTERNS = [
  /^(?:ok|okay|k|hmm|fine|cool|thumbs up|noted|seen|sure|alright)$/i,
  /^[\p{Emoji}\s]+$/u,
];

export class ReplyProcessingService {
  private static instance: ReplyProcessingService;
  private processedMessageIds = new Set<string>();

  public static getInstance(): ReplyProcessingService {
    if (!ReplyProcessingService.instance) {
      ReplyProcessingService.instance = new ReplyProcessingService();
    }
    return ReplyProcessingService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. LEAD RESOLUTION (Section 5 & 6)
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolves the lead identity using strong cascaded identifiers:
   * 1. Direct leadId in payload
   * 2. Provider contact / chat ID
   * 3. Normalized phone number
   * 4. Outbound message relationship
   */
  public async resolveLeadIdentity(
    input: InboundMessageInput
  ): Promise<{
    leadId: number | null;
    business: Business | null;
    normalizedPhone: string | null;
    isUnknown: boolean;
  }> {
    // 1. Direct leadId provided
    if (input.leadId) {
      const numId = Number(input.leadId);
      if (!isNaN(numId) && numId > 0) {
        const directBusiness = await prisma.business.findUnique({
          where: { id: numId },
        });
        if (directBusiness) {
          return {
            leadId: directBusiness.id,
            business: directBusiness,
            normalizedPhone: directBusiness.phone,
            isUnknown: false,
          };
        }
      }
    }

    // 2. Resolve via Phone Number
    const rawPhone = input.from || input.contactPhone || '';
    if (rawPhone && rawPhone.trim().length >= 7) {
      const cleanPhone = normalizePhoneNumberSync(rawPhone.trim());
      const rawDigits = rawPhone.replace(/\D/g, '');

      // Search Business by normalized phone or suffix match
      const businessByPhone = await prisma.business.findFirst({
        where: {
          OR: [
            { phone: cleanPhone },
            { phone: rawPhone },
            { phone: { contains: rawDigits.slice(-10) } },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });

      if (businessByPhone) {
        return {
          leadId: businessByPhone.id,
          business: businessByPhone,
          normalizedPhone: cleanPhone,
          isUnknown: false,
        };
      }
    }

    // 3. Resolve via Quoted / ReplyTo Message ID
    if (input.replyToMessageId) {
      const log = await prisma.autosenderLog.findFirst({
        where: {
          message: { contains: input.replyToMessageId },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (log) {
        const business = await prisma.business.findUnique({
          where: { id: log.businessId },
        });
        if (business) {
          return {
            leadId: business.id,
            business,
            normalizedPhone: business.phone,
            isUnknown: false,
          };
        }
      }
    }

    // Unknown contact
    return {
      leadId: null,
      business: null,
      normalizedPhone: rawPhone ? normalizePhoneNumberSync(rawPhone) : null,
      isUnknown: true,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 2. CONVERSATION CONTEXT GATHERING (Section 22)
  // ─────────────────────────────────────────────────────────────

  public async getRecentConversationContext(
    businessId: number,
    limit = 3
  ): Promise<{
    originalOutreach?: string;
    recentMessages: Array<{ role: 'outbound' | 'inbound'; text: string; date: string }>;
  }> {
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      include: {
        timelines: {
          where: { type: 'WHATSAPP' },
          orderBy: { createdAt: 'desc' },
          take: limit,
        },
      },
    });

    const recentMessages = (business?.timelines || [])
      .reverse()
      .map((t) => ({
        role: (t.source === 'INBOUND_REPLY' ? 'inbound' : 'outbound') as 'outbound' | 'inbound',
        text: t.content || '',
        date: t.createdAt.toISOString(),
      }));

    return {
      originalOutreach: business?.message || undefined,
      recentMessages,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. CLASSIFICATION ENGINE (Section 10, 11, 12, 13, 14)
  // ─────────────────────────────────────────────────────────────

  /**
   * Classifies inbound message text using deterministic rules first,
   * falling back to OpenRouter AI for ambiguous conversational text.
   */
  public async classifyReply(params: {
    text: string;
    businessName?: string;
    opportunity?: string;
    originalOutreach?: string;
    recentContext?: Array<{ role: string; text: string }>;
    forceDeterministicOnly?: boolean;
  }): Promise<ReplyClassificationResult> {
    const cleanText = (params.text || '').trim();

    if (!cleanText) {
      return {
        category: ReplyCategory.UNCLEAR,
        confidence: 1.0,
        reason: 'Empty message text',
        method: 'DETERMINISTIC',
      };
    }

    // Step A: Deterministic Rules (Section 11)
    for (const pattern of STOP_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.STOP,
          confidence: 0.98,
          reason: 'Matched explicit opt-out / stop phrase',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of NOT_INTERESTED_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.NOT_INTERESTED,
          confidence: 0.95,
          reason: 'Matched explicit negative rejection phrase',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of CALL_REQUEST_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.CALL_REQUEST,
          confidence: 0.92,
          reason: 'Matched direct phone call request',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of MEETING_REQUEST_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.MEETING_REQUEST,
          confidence: 0.92,
          reason: 'Matched meeting or discussion scheduling request',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of INTERESTED_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.INTERESTED,
          confidence: 0.92,
          reason: 'Matched explicit interest / positive engagement phrase',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of REQUEST_DETAILS_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.REQUEST_DETAILS,
          confidence: 0.9,
          reason: 'Matched information / detail request',
          method: 'DETERMINISTIC',
        };
      }
    }

    for (const pattern of LATER_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.LATER,
          confidence: 0.9,
          reason: 'Matched follow up later request',
          method: 'DETERMINISTIC',
        };
      }
    }

    // Section 14: Do NOT over-classify short acknowledgment ("Okay")
    for (const pattern of UNCLEAR_PATTERNS) {
      if (pattern.test(cleanText)) {
        return {
          category: ReplyCategory.UNCLEAR,
          confidence: 0.85,
          reason: 'Ambiguous short acknowledgment without sufficient context',
          method: 'DETERMINISTIC',
        };
      }
    }

    // Step B: Question mark or query syntax -> QUESTION
    if (cleanText.includes('?') && cleanText.length > 8) {
      return {
        category: ReplyCategory.QUESTION,
        confidence: 0.88,
        reason: 'Message contains explicit question inquiry',
        method: 'DETERMINISTIC',
      };
    }

    if (params.forceDeterministicOnly) {
      return {
        category: ReplyCategory.UNCLEAR,
        confidence: 0.6,
        reason: 'Deterministic rules exhausted, AI classification skipped',
        method: 'DETERMINISTIC',
      };
    }

    // Step C: AI Classification via OpenRouter (Section 12 & 13)
    const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
    const model = (process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free').trim();

    if (!apiKey) {
      return {
        category: ReplyCategory.UNCLEAR,
        confidence: 0.5,
        reason: 'OpenRouter API key unavailable, fallback to UNCLEAR',
        method: 'FALLBACK',
      };
    }

    let attempt = 0;
    const maxAttempts = 3;

    while (attempt < maxAttempts) {
      attempt++;
      try {
        const systemPrompt = `You are an accurate B2B WhatsApp reply classifier for Extractly AI.
Classify the inbound message into strictly ONE of these categories:
- INTERESTED: Lead wants to buy, proceed, or learn more
- QUESTION: Lead is asking a question about services, pricing, or credibility
- REQUEST_DETAILS: Lead asks for a brochure, link, presentation, or more info
- CALL_REQUEST: Lead wants a phone call
- MEETING_REQUEST: Lead wants to schedule a meeting, demo, or Zoom
- NOT_INTERESTED: Lead politely or firmly declines
- STOP: Lead requests to unsubscribe, stop messaging, or block
- LATER: Lead asks to follow up next month, next week, or later
- UNCLEAR: Ambiguous, one-word acknowledgment, or cannot determine intent

Return ONLY valid JSON matching:
{
  "category": "INTERESTED" | "QUESTION" | "REQUEST_DETAILS" | "CALL_REQUEST" | "MEETING_REQUEST" | "NOT_INTERESTED" | "STOP" | "LATER" | "UNCLEAR",
  "confidence": 0.0 to 1.0,
  "reason": "Brief explanation"
}`;

        const userPrompt = JSON.stringify({
          businessName: params.businessName || 'Target Business',
          opportunityPitched: params.opportunity || 'Website speed & conversion optimization',
          originalOutreachMessage: params.originalOutreach || 'Hi, noticed your mobile site has delay...',
          inboundReplyText: cleanText,
          recentConversationHistory: params.recentContext || [],
        });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://extractly.ai',
            'X-Title': 'Extractly P5.9 Reply Classifier',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
            max_tokens: 150,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const json = await response.json();
          const content = json.choices?.[0]?.message?.content?.trim();
          if (content) {
            const parsed = JSON.parse(content);
            const categoryUpper = String(parsed.category || '').toUpperCase();
            if (Object.values(ReplyCategory).includes(categoryUpper as ReplyCategory)) {
              return {
                category: categoryUpper as ReplyCategory,
                confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
                reason: parsed.reason || 'AI classification',
                method: 'AI',
              };
            }
          }
        }
      } catch (err: unknown) {
        logger.warn('AI_CLASSIFICATION_RETRY', `Attempt ${attempt}/${maxAttempts} failed: ${err}`);
      }
    }

    return {
      category: ReplyCategory.UNCLEAR,
      confidence: 0.5,
      reason: 'AI classification retries exhausted, safe fallback to UNCLEAR',
      method: 'FALLBACK',
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 4. SALES ACTION MAPPING (Section 27)
  // ─────────────────────────────────────────────────────────────

  public determineSalesAction(
    category: ReplyCategory,
    cleanText: string
  ): SalesAction {
    switch (category) {
      case ReplyCategory.INTERESTED:
        return {
          actionType: SalesActionType.SALES_FOLLOW_UP,
          actionTitle: 'Sales Follow-up Required',
          description: `Positive interest received: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.QUESTION:
        return {
          actionType: SalesActionType.RESPOND_INQUIRY,
          actionTitle: 'Respond to Inquiry',
          description: `Customer asked a question: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.REQUEST_DETAILS:
        return {
          actionType: SalesActionType.RESPOND_INQUIRY,
          actionTitle: 'Send Requested Details / Brochure',
          description: `Customer requested more information: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.MEETING_REQUEST:
        return {
          actionType: SalesActionType.SCHEDULE_MEETING,
          actionTitle: 'Schedule Meeting / Discovery Call',
          description: `Customer requested discussion/meeting: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.CALL_REQUEST:
        return {
          actionType: SalesActionType.CALL_LEAD,
          actionTitle: 'Outbound Phone Call Required',
          description: `Direct phone call requested: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.LATER: {
        const nextMonthDate = new Date();
        nextMonthDate.setDate(nextMonthDate.getDate() + 30);
        return {
          actionType: SalesActionType.FOLLOW_UP_LATER,
          actionTitle: 'Follow up later',
          description: `Customer requested later follow up: "${cleanText.slice(0, 80)}"`,
          priority: 'MEDIUM',
          suggestedFollowUpDate: nextMonthDate.toISOString().split('T')[0],
        };
      }
      case ReplyCategory.NOT_INTERESTED:
        return {
          actionType: SalesActionType.STOP_CAMPAIGN,
          actionTitle: 'Stop Campaign / Archived',
          description: `Customer declined outreach: "${cleanText.slice(0, 80)}"`,
          priority: 'LOW',
        };
      case ReplyCategory.STOP:
        return {
          actionType: SalesActionType.BLOCK_OUTREACH,
          actionTitle: 'Opted-Out / Block Outreach',
          description: `Customer explicitly opted out: "${cleanText.slice(0, 80)}"`,
          priority: 'HIGH',
        };
      case ReplyCategory.UNCLEAR:
      default:
        return {
          actionType: SalesActionType.HUMAN_REVIEW,
          actionTitle: 'Human Review Required',
          description: `Ambiguous response requires manual inspection: "${cleanText.slice(0, 80)}"`,
          priority: 'MEDIUM',
        };
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 5. MAIN INBOUND REPLY PROCESSOR (Section 2, 7, 8, 9, 15, 16, 29)
  // ─────────────────────────────────────────────────────────────

  /**
   * Core orchestrator turning:
   * OUTBOUND MESSAGE -> INBOUND REPLY -> LEAD STATUS -> SALES ACTION
   */
  public async processInboundReply(
    input: InboundMessageInput
  ): Promise<ProcessedReplyRecord> {
    const providerMessageId = input.messageId || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const tenantId = input.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';
    const rawText = input.text || input.content || '';
    const timestampStr = input.timestamp
      ? new Date(input.timestamp).toISOString()
      : new Date().toISOString();
    const timestamp = new Date(timestampStr);

    logger.info('INBOUND_REPLY_RECEIVED', `Processing inbound message ${providerMessageId} for tenant ${tenantId}`, {
      tenantId,
      providerMessageId,
      from: input.from || input.contactPhone,
    });

    // Section 9: Duplicate Inbound Events Protection (Idempotency)
    const idempotencyKey = `p59_msg_${providerMessageId}`;
    if (this.processedMessageIds.has(idempotencyKey)) {
      logger.info('INBOUND_DUPLICATE_IGNORED', `Duplicate webhook for ${providerMessageId} ignored`);
      const existingTimeline = await prisma.timeline.findFirst({
        where: {
          content: { contains: providerMessageId },
        },
        orderBy: { createdAt: 'desc' },
      });

      return {
        replyId: `rep_${providerMessageId}`,
        tenantId,
        leadId: existingTimeline?.businessId || (input.leadId ? Number(input.leadId) : null),
        providerMessageId,
        direction: 'INBOUND',
        messageText: rawText,
        timestamp: timestampStr,
        classification: {
          category: ReplyCategory.UNCLEAR,
          confidence: 1.0,
          reason: 'Duplicate message',
          method: 'DETERMINISTIC',
        },
        newLeadStatus: 'REPLIED',
        newLifecycleStatus: 'REPLIED',
        salesAction: {
          actionType: SalesActionType.HUMAN_REVIEW,
          actionTitle: 'Duplicate Message',
          description: 'Message already processed',
          priority: 'LOW',
        },
        isUnknownContact: false,
        isDuplicate: true,
      };
    }

    // Step 1: Resolve Lead Identity (Section 5 & 6)
    const resolution = await this.resolveLeadIdentity(input);

    if (resolution.isUnknown || !resolution.leadId || !resolution.business) {
      // Unknown contact: do not incorrectly attach to another lead
      this.processedMessageIds.add(idempotencyKey);
      logger.warn('UNKNOWN_CONTACT_RECEIVED', `Inbound message from ${input.from || input.contactPhone} is not associated with any lead`);

      return {
        replyId: `rep_${Date.now()}_unknown`,
        tenantId,
        leadId: null,
        businessId: null,
        providerMessageId,
        direction: 'INBOUND',
        messageText: rawText,
        timestamp: timestampStr,
        classification: {
          category: ReplyCategory.UNCLEAR,
          confidence: 1.0,
          reason: 'Contact not found in lead database',
          method: 'DETERMINISTIC',
        },
        newLeadStatus: 'UNKNOWN_CONTACT',
        newLifecycleStatus: 'UNKNOWN_CONTACT',
        salesAction: {
          actionType: SalesActionType.LOG_UNKNOWN,
          actionTitle: 'Log Unknown Contact',
          description: `Message from unrecognized number: ${input.from || input.contactPhone}`,
          priority: 'LOW',
        },
        isUnknownContact: true,
        isDuplicate: false,
      };
    }

    const business = resolution.business;
    const leadId = resolution.leadId;

    // Step 2: Tenant Isolation Check (Section 4 & 32)
    if (business.jobId && business.jobId.startsWith('tenant_') && business.jobId !== tenantId) {
      logger.error('TENANT_ISOLATION_VIOLATION', `Tenant ${tenantId} attempted to access lead #${leadId} belonging to ${business.jobId}`);
      throw new Error(`Tenant isolation violation: Lead #${leadId} does not belong to workspace ${tenantId}`);
    }

    // Step 3: Fetch Recent Conversation Context (Section 22)
    const contextData = await this.getRecentConversationContext(leadId, 3);

    // Step 4: Classify Reply (Deterministic First, then AI) (Section 10, 11, 12)
    const classification = await this.classifyReply({
      text: rawText,
      businessName: business.name || undefined,
      opportunity: business.opportunity || undefined,
      originalOutreach: contextData.originalOutreach || business.message || undefined,
      recentContext: contextData.recentMessages,
    });

    // Step 5: Determine Sales Action (Section 27)
    const salesAction = this.determineSalesAction(classification.category, rawText);

    // Step 6: Map to CRM Lead Status & Lifecycle Status (Section 15 & 16)
    let newLeadStatus: LeadStatus = LeadStatus.REPLIED;
    let newLifecycleStatus: string = LeadLifecycleStatus.REPLIED;
    let businessStatusUpdate: { status?: BusinessStatus } = {};

    switch (classification.category) {
      case ReplyCategory.INTERESTED:
        newLeadStatus = LeadStatus.REPLIED;
        newLifecycleStatus = LeadLifecycleStatus.INTERESTED;
        break;
      case ReplyCategory.QUESTION:
      case ReplyCategory.REQUEST_DETAILS:
        newLeadStatus = LeadStatus.REPLIED;
        newLifecycleStatus = 'ENGAGED';
        break;
      case ReplyCategory.MEETING_REQUEST:
      case ReplyCategory.CALL_REQUEST:
        newLeadStatus = LeadStatus.REPLIED;
        newLifecycleStatus = 'MEETING_REQUESTED';
        break;
      case ReplyCategory.LATER:
        newLeadStatus = LeadStatus.CONTACTED;
        newLifecycleStatus = 'FOLLOW_UP_LATER';
        break;
      case ReplyCategory.NOT_INTERESTED:
        newLeadStatus = LeadStatus.LOST;
        newLifecycleStatus = 'NOT_INTERESTED';
        break;
      case ReplyCategory.STOP:
        newLeadStatus = LeadStatus.LOST;
        newLifecycleStatus = 'OPTED_OUT';
        businessStatusUpdate = { status: BusinessStatus.ARCHIVED };
        break;
      case ReplyCategory.UNCLEAR:
      default:
        newLeadStatus = LeadStatus.REPLIED;
        newLifecycleStatus = 'HUMAN_REVIEW';
        break;
    }

    // Step 7: Persist in Database (Section 23 - Message Stored First)
    // 7A: Create Timeline record with conversation entry & sales action
    const timeline = await prisma.timeline.create({
      data: {
        businessId: leadId,
        userId: business.userId,
        type: 'WHATSAPP',
        source: 'INBOUND_REPLY',
        content: `[${classification.category}] ${rawText} (ID: ${providerMessageId})`,
        nextFollowUp: salesAction.suggestedFollowUpDate
          ? new Date(salesAction.suggestedFollowUpDate)
          : null,
        createdAt: timestamp,
      },
    });
    salesAction.timelineId = timeline.id;

    // 7B: Update Business Lead Status & Lifecycle Status
    await prisma.business.update({
      where: { id: leadId },
      data: {
        leadStatus: newLeadStatus,
        lifecycleStatus: newLifecycleStatus,
        ...businessStatusUpdate,
      },
    });

    // P5.10.4: Cancel pending follow-ups on reply & cancel all if opted out (Section 13 & 14)
    if (classification.category === ReplyCategory.STOP) {
      await followUpSchedulingService.cancelPendingActionsForLead(leadId, tenantId, 'Lead opted out: STOP received (P5.10.4 Section 14)').catch(() => null);
    } else {
      await followUpSchedulingService.handleInboundReplyCancellation(input.chatId || `lead_${leadId}`, leadId).catch(() => null);
      await followUpSchedulingService.handleInboundReplyCancellation(providerMessageId, leadId).catch(() => null);
    }

    // 7C: Record LeadLifecycleEvent
    const eventId = `evt_reply_${leadId}_${providerMessageId}`;
    await leadLifecycleService
      .recordLifecycleTransition({
        leadId,
        tenantId,
        campaignId: input.campaignId || business.jobId || null,
        targetStatus: newLifecycleStatus as LeadLifecycleStatus,
        eventType: 'LEAD_REPLIED',
        source: 'WHATSAPP_INBOUND',
        eventId,
        messageId: providerMessageId,
        reason: `[${classification.category}] ${rawText}`,
        timestamp,
        metadata: {
          classification,
          salesAction,
          replyToMessageId: input.replyToMessageId || null,
          contactPhone: resolution.normalizedPhone,
        },
      })
      .catch(() => null);

    // 7D: Update DailyPipelineRun Attribution (Section 29)
    const pipelineRunId = input.pipelineRunId;
    if (pipelineRunId) {
      try {
        await prisma.dailyPipelineRun.update({
          where: { id: pipelineRunId },
          data: {
            replied: { increment: 1 },
            ...(classification.category === ReplyCategory.INTERESTED ||
            classification.category === ReplyCategory.MEETING_REQUEST
              ? { opportunities: { increment: 1 } }
              : {}),
          },
        });
      } catch {
        // Non-fatal if pipelineRunId not in daily table
      }
    }

    this.processedMessageIds.add(idempotencyKey);

    logger.info('INBOUND_REPLY_PROCESSED', `Lead #${leadId} classified as ${classification.category} -> ${salesAction.actionTitle}`, {
      leadId,
      category: classification.category,
      method: classification.method,
      newLeadStatus,
      newLifecycleStatus,
    });

    return {
      replyId: `rep_${Date.now()}_${leadId}`,
      tenantId,
      leadId,
      businessId: leadId,
      businessName: business.name,
      campaignId: input.campaignId || business.jobId || null,
      pipelineRunId: input.pipelineRunId || null,
      chatId: input.chatId || null,
      providerMessageId,
      direction: 'INBOUND',
      messageText: rawText,
      timestamp: timestampStr,
      classification,
      previousLeadStatus: business.leadStatus,
      newLeadStatus,
      newLifecycleStatus,
      salesAction,
      isUnknownContact: false,
      isDuplicate: false,
      conversationContextSummary: contextData.originalOutreach
        ? `Outreach: "${contextData.originalOutreach.slice(0, 60)}..." | Reply: "${rawText.slice(0, 60)}"`
        : undefined,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 6. P5.10 HANDOFF (Section 33)
  // ─────────────────────────────────────────────────────────────

  public buildP510Handoff(record: ProcessedReplyRecord): P510ConversationHandoffPayload {
    let conversationStatus: P510ConversationHandoffPayload['conversationStatus'] = 'NEEDS_FOLLOW_UP';

    if (record.classification.category === ReplyCategory.STOP) {
      conversationStatus = 'BLOCKED';
    } else if (record.classification.category === ReplyCategory.NOT_INTERESTED) {
      conversationStatus = 'ARCHIVED';
    } else if (record.classification.category === ReplyCategory.MEETING_REQUEST) {
      conversationStatus = 'MEETING_PENDING';
    } else if (
      record.classification.category === ReplyCategory.QUESTION ||
      record.classification.category === ReplyCategory.REQUEST_DETAILS
    ) {
      conversationStatus = 'ENGAGED';
    } else if (record.classification.category === ReplyCategory.UNCLEAR) {
      conversationStatus = 'UNCLEAR';
    } else if (record.isUnknownContact) {
      conversationStatus = 'UNKNOWN_CONTACT';
    }

    return {
      leadId: record.leadId || 'unknown',
      businessId: record.businessId || null,
      businessName: record.businessName || null,
      tenantId: record.tenantId,
      campaignId: record.campaignId || null,
      pipelineRunId: record.pipelineRunId || null,
      classification: record.classification.category,
      leadStatus: record.newLeadStatus,
      lifecycleStatus: record.newLifecycleStatus,
      conversationStatus,
      nextAction: record.salesAction.actionType,
      actionDetails: record.salesAction,
      lastInboundMessage: {
        providerMessageId: record.providerMessageId,
        text: record.messageText,
        timestamp: record.timestamp,
      },
      handoffTo: 'P5.10_FOLLOWUP_ENGINE',
      timestamp: new Date().toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 7. COMPUTE REPLY METRICS (Section 28)
  // ─────────────────────────────────────────────────────────────

  public computeMetrics(processedRecords: ProcessedReplyRecord[]): ReplyProcessingMetrics {
    const metrics: ReplyProcessingMetrics = {
      totalInbound: processedRecords.length,
      matchedReplies: 0,
      unknownContacts: 0,
      interested: 0,
      questions: 0,
      requestDetails: 0,
      callRequests: 0,
      meetingRequests: 0,
      notInterested: 0,
      optOuts: 0,
      later: 0,
      unclear: 0,
      deterministicCount: 0,
      aiCount: 0,
      fallbackCount: 0,
    };

    for (const r of processedRecords) {
      if (r.isUnknownContact) {
        metrics.unknownContacts++;
      } else {
        metrics.matchedReplies++;
      }

      switch (r.classification.category) {
        case ReplyCategory.INTERESTED:
          metrics.interested++;
          break;
        case ReplyCategory.QUESTION:
          metrics.questions++;
          break;
        case ReplyCategory.REQUEST_DETAILS:
          metrics.requestDetails++;
          break;
        case ReplyCategory.CALL_REQUEST:
          metrics.callRequests++;
          break;
        case ReplyCategory.MEETING_REQUEST:
          metrics.meetingRequests++;
          break;
        case ReplyCategory.NOT_INTERESTED:
          metrics.notInterested++;
          break;
        case ReplyCategory.STOP:
          metrics.optOuts++;
          break;
        case ReplyCategory.LATER:
          metrics.later++;
          break;
        case ReplyCategory.UNCLEAR:
        default:
          metrics.unclear++;
          break;
      }

      if (r.classification.method === 'DETERMINISTIC') {
        metrics.deterministicCount++;
      } else if (r.classification.method === 'AI') {
        metrics.aiCount++;
      } else {
        metrics.fallbackCount++;
      }
    }

    return metrics;
  }
}

export const replyProcessingService = ReplyProcessingService.getInstance();
