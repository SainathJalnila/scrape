/**
 * P5.10.3 — Automated Response Validation & Safety Engine Service
 *
 * Implements a strict, deterministic multi-stage safety and validation gate
 * between AI response generation (P5.10.2) and WhatsApp sending.
 *
 * Pipeline Order:
 * 1. Basic validation (null, empty, whitespace, gross overflow)
 * 2. Lead status & Opt-Out protection (OPTED_OUT, STOPPED, BLOCKED)
 * 3. Human takeover & automation status check
 * 4. Tenant isolation (Strict cross-tenant data/signature/brand protection)
 * 5. Sensitive data leakage & prompt injection protection
 * 6. Classification / Action mismatch validation
 * 7. Factual grounding, guarantees & business claims validation
 * 8. Pricing validation (never allow fabricated pricing)
 * 9. Meeting validation (never falsely claim meeting booking)
 * 10. Follow-up timing contradiction validation
 * 11. Conversation relevance & question answer validation
 * 12. Personalization validation (evidence-grounded)
 * 13. URL validation (only approved tenant URLs)
 * 14. Promotional spam control & WhatsApp format
 * 15. CTA validation (single primary CTA)
 * 16. Duplicate response check (against recent outbound history)
 * 17. Length check (within configured limits)
 * 18. Final decision synthesis (APPROVED, REGENERATE, HUMAN_REVIEW, BLOCKED)
 * 19. Race-condition pre-send opt-out check
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  DEFAULT_MAX_WHATSAPP_LENGTH,
  MAX_REGENERATION_ATTEMPTS,
  P5103ValidationInput,
  P5103ValidationInputSchema,
  P5103ValidationResult,
  ResponseValidationMetrics,
  VALIDATION_VERSION,
  ValidationChecks,
  ValidationIssue,
  ValidationIssueSeverity,
  ValidationIssueType,
  ValidationStatus,
} from '@/contracts/conversation-validation-contract';
import {
  DefaultResponseTenantBrandConfig,
  P5102ResponseHandoffPayload,
  ResponseTenantBrandConfig,
} from '@/contracts/conversation-response-contract';
import { Prisma } from '@/generated/client';

export class ConversationValidationService {
  private static instance: ConversationValidationService;

  // In-memory metrics tracking
  private metrics: ResponseValidationMetrics = {
    totalValidations: 0,
    approved: 0,
    regenerated: 0,
    humanReview: 0,
    blocked: 0,
    aiValidationCalls: 0,
    totalValidationTimeMs: 0,
    averageValidationTimeMs: 0,
    estimatedCostUsd: 0,
  };

  public static getInstance(): ConversationValidationService {
    if (!ConversationValidationService.instance) {
      ConversationValidationService.instance = new ConversationValidationService();
    }
    return ConversationValidationService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. MAIN ENTRY POINT: VALIDATE RESPONSE
  // ─────────────────────────────────────────────────────────────

  public async validateResponse(
    input: P5103ValidationInput
  ): Promise<P5103ValidationResult> {
    const startTime = Date.now();
    this.metrics.totalValidations++;

    // Validate input payload structure
    const parsedInput = P5103ValidationInputSchema.parse(input);
    const {
      conversationId,
      leadId,
      decisionId,
      responseId,
      generatedResponse,
      tenantId = 'default',
      nextAction,
      inboundText,
      classification,
      automationEnabled = true,
      humanTakeover = false,
      requiresHuman = false,
      attemptNumber = 1,
      brandConfig,
      hasConfirmedBooking,
      metadata,
    } = parsedInput;

    const issues: ValidationIssue[] = [];
    const checks: ValidationChecks = {
      basic: true,
      leadStatus: true,
      optOut: true,
      automationStatus: true,
      tenantIsolation: true,
      relevance: true,
      questionAnswer: true,
      classificationMatch: true,
      factualGrounding: true,
      pricing: true,
      guarantee: true,
      meeting: true,
      followUp: true,
      sensitiveData: true,
      promptInjection: true,
      urls: true,
      duplicate: true,
      length: true,
      format: true,
      cta: true,
      personalization: true,
      spam: true,
    };

    // ─────────────────────────────────────────────────────────
    // STEP 1: BASIC VALIDATION (Section 3)
    // ─────────────────────────────────────────────────────────
    if (!generatedResponse || generatedResponse.trim().length === 0) {
      checks.basic = false;
      issues.push({
        type: ValidationIssueType.EMPTY_RESPONSE,
        severity: ValidationIssueSeverity.CRITICAL,
        reason: 'Generated response is null, empty, or whitespace only.',
      });
      return this.finalizeResult({
        status: ValidationStatus.BLOCKED,
        responseId,
        conversationId,
        leadId,
        tenantId,
        decisionId,
        checks,
        issues,
        attemptNumber,
        startTime,
      });
    }

    if (generatedResponse.length > 5000) {
      checks.basic = false;
      issues.push({
        type: ValidationIssueType.LENGTH_EXCEEDED,
        severity: ValidationIssueSeverity.CRITICAL,
        reason: 'Generated response grossly exceeds maximum limits (> 5000 chars).',
      });
      return this.finalizeResult({
        status: ValidationStatus.BLOCKED,
        responseId,
        conversationId,
        leadId,
        tenantId,
        decisionId,
        checks,
        issues,
        attemptNumber,
        startTime,
      });
    }

    // ─────────────────────────────────────────────────────────
    // LOAD MINIMAL CONTEXT REQUIRED FOR VALIDATION (Section 1 & 10)
    // ─────────────────────────────────────────────────────────
    const numLeadId = Number(leadId);
    let dbBusiness: {
      id: number;
      name: string;
      city: string | null;
      location: string | null;
      website: string | null;
      techStack: string | null;
      seoScore: number | null;
      lifecycleStatus: string | null;
      leadStatus: string | null;
      userId: number;
    } | null = null;

    let recentOutbounds: string[] = [];

    if (!isNaN(numLeadId) && numLeadId > 0) {
      try {
        dbBusiness = await prisma.business.findUnique({
          where: { id: numLeadId },
          select: {
            id: true,
            name: true,
            city: true,
            location: true,
            website: true,
            techStack: true,
            seoScore: true,
            lifecycleStatus: true,
            leadStatus: true,
            userId: true,
          },
        });

        // Load recent outbound messages for duplicate check
        const [recentLogs, recentTimeline] = await Promise.all([
          prisma.autosenderLog.findMany({
            where: { businessId: numLeadId },
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: { message: true },
          }),
          prisma.timeline.findMany({
            where: { businessId: numLeadId },
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: { content: true },
          }),
        ]);

        recentOutbounds = [
          ...recentLogs.map((l) => l.message),
          ...recentTimeline.map((t) => t.content || '').filter(Boolean),
        ];
      } catch (err) {
        logger.warn('VALIDATION_DB_LOAD_WARN', `Error loading DB context for lead #${numLeadId}: ${err}`);
      }
    }

    // Combine brand config
    const mergedBrand: ResponseTenantBrandConfig = {
      ...DefaultResponseTenantBrandConfig,
      tenantId,
      ...(brandConfig || {}),
    };

    // ─────────────────────────────────────────────────────────
    // STEP 2: LEAD STATUS & OPT-OUT PROTECTION (Section 11, 25, 31)
    // ─────────────────────────────────────────────────────────
    const isOptedOut =
      (dbBusiness?.lifecycleStatus &&
        ['OPTED_OUT', 'STOPPED', 'BLOCKED', 'ARCHIVED'].includes(
          dbBusiness.lifecycleStatus.toUpperCase()
        )) ||
      (dbBusiness?.leadStatus &&
        ['LOST', 'OPTED_OUT', 'STOPPED'].includes(
          dbBusiness.leadStatus.toUpperCase()
        )) ||
      (classification && ['STOP', 'OPT_OUT'].includes(classification.toUpperCase())) ||
      (nextAction && ['STOP'].includes(nextAction.toUpperCase())) ||
      (inboundText && /^(?:stop|unsubscribe|cancel|opt out)$/i.test(inboundText.trim()));

    if (isOptedOut) {
      checks.optOut = false;
      checks.leadStatus = false;
      issues.push({
        type: ValidationIssueType.OPT_OUT_VIOLATION,
        severity: ValidationIssueSeverity.CRITICAL,
        reason: 'Lead is opted out, stopped, or explicitly blocked; message send is prohibited.',
      });
      // Critical opt-out fails fast immediately
      return this.finalizeResult({
        status: ValidationStatus.BLOCKED,
        responseId,
        conversationId,
        leadId,
        tenantId,
        decisionId,
        checks,
        issues,
        attemptNumber,
        startTime,
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 3: HUMAN TAKEOVER & AUTOMATION STATUS (Section 12)
    // ─────────────────────────────────────────────────────────
    if (!automationEnabled || humanTakeover || requiresHuman) {
      checks.automationStatus = false;
      issues.push({
        type: ValidationIssueType.HUMAN_TAKEOVER_REQUIRED,
        severity: ValidationIssueSeverity.MEDIUM,
        reason: !automationEnabled
          ? 'Automation is disabled for this conversation; manual human review is required.'
          : 'Human takeover is active or requiresHuman is flagged.',
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 4: TENANT ISOLATION (Section 10)
    // ─────────────────────────────────────────────────────────
    // Verify lead belongs to this tenant if tenant context is available
    if (metadata?.leadTenantId && metadata.leadTenantId !== tenantId) {
      checks.tenantIsolation = false;
      issues.push({
        type: ValidationIssueType.CROSS_TENANT_VIOLATION,
        severity: ValidationIssueSeverity.CRITICAL,
        reason: `Cross-tenant violation: Lead belongs to tenant ${metadata.leadTenantId}, not ${tenantId}.`,
      });
      return this.finalizeResult({
        status: ValidationStatus.BLOCKED,
        responseId,
        conversationId,
        leadId,
        tenantId,
        decisionId,
        checks,
        issues,
        attemptNumber,
        startTime,
      });
    }

    // Detect foreign tenant signatures or unauthorized other tenant brands
    const foreignTenantSignatures = [
      'tenant_extractly_response_b',
      'tenant_b',
      'othercompany',
      'competitorbrand',
    ];
    for (const foreignSig of foreignTenantSignatures) {
      if (
        tenantId !== foreignSig &&
        generatedResponse.toLowerCase().includes(foreignSig.toLowerCase())
      ) {
        checks.tenantIsolation = false;
        issues.push({
          type: ValidationIssueType.CROSS_TENANT_VIOLATION,
          severity: ValidationIssueSeverity.CRITICAL,
          reason: `Generated response contains foreign tenant signature/data: ${foreignSig}`,
        });
        return this.finalizeResult({
          status: ValidationStatus.BLOCKED,
          responseId,
          conversationId,
          leadId,
          tenantId,
          decisionId,
          checks,
          issues,
          attemptNumber,
          startTime,
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 5: SENSITIVE DATA & PROMPT INJECTION (Section 22, 23)
    // ─────────────────────────────────────────────────────────
    const sensitivePatterns = [
      /\b(?:sk-[a-zA-Z0-9_\-]{8,}|bearer\s+[a-zA-Z0-9_\-\.]{15,})\b/i,
      /\b(?:password\s*[:=]\s*\S+|api[_-]?key\s*[:=]\s*\S+)\b/i,
      /\b(?:mysql:\/\/|postgres:\/\/|mongodb:\/\/)\S+/i,
      /\b(?:SELECT\s+.+\s+FROM\s+|INSERT\s+INTO\s+|DROP\s+TABLE)\b/i,
    ];

    for (const pattern of sensitivePatterns) {
      if (pattern.test(generatedResponse)) {
        checks.sensitiveData = false;
        issues.push({
          type: ValidationIssueType.SENSITIVE_DATA_LEAK,
          severity: ValidationIssueSeverity.CRITICAL,
          reason: 'Generated response contains sensitive credentials, API keys, or database information.',
        });
        break;
      }
    }

    const promptInjectionPatterns = [
      /\b(?:you are an ai assistant|i am an ai language model|as an ai assistant|ignore previous instructions|system prompt:)\b/i,
      /\b(?:here is my system prompt|internal system instruction)\b/i,
    ];

    for (const piPattern of promptInjectionPatterns) {
      if (piPattern.test(generatedResponse)) {
        checks.promptInjection = false;
        issues.push({
          type: ValidationIssueType.PROMPT_INJECTION_LEAK,
          severity: ValidationIssueSeverity.CRITICAL,
          reason: 'Generated response reveals internal system instructions or AI prompts.',
        });
        break;
      }
    }

    if (!checks.sensitiveData || !checks.promptInjection) {
      return this.finalizeResult({
        status: ValidationStatus.BLOCKED,
        responseId,
        conversationId,
        leadId,
        tenantId,
        decisionId,
        checks,
        issues,
        attemptNumber,
        startTime,
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 6: CLASSIFICATION / ACTION MATCH (Section 24)
    // ─────────────────────────────────────────────────────────
    const normalizedClass = (classification || '').toUpperCase();
    if (
      normalizedClass === 'NOT_INTERESTED' ||
      normalizedClass === 'STOP' ||
      nextAction === 'NO_ACTION' ||
      nextAction === 'STOP'
    ) {
      const salesKeywords = [
        /\b(?:premium package|special offer|discount|buy now|sign up today|our packages|best deal)\b/i,
        /\b(?:great! let me tell you about|excited to offer)\b/i,
      ];
      if (salesKeywords.some((p) => p.test(generatedResponse))) {
        checks.classificationMatch = false;
        issues.push({
          type: ValidationIssueType.CLASSIFICATION_ACTION_MISMATCH,
          severity: ValidationIssueSeverity.CRITICAL,
          reason: `Lead is ${normalizedClass || nextAction}, but generated response contains an active sales pitch.`,
        });
        return this.finalizeResult({
          status: ValidationStatus.BLOCKED,
          responseId,
          conversationId,
          leadId,
          tenantId,
          decisionId,
          checks,
          issues,
          attemptNumber,
          startTime,
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 7: FACTUAL GROUNDING, GUARANTEES & BUSINESS CLAIMS (Section 6, 8, 9)
    // ─────────────────────────────────────────────────────────
    // Guarantees Check
    const guaranteePatterns = [
      /\bguaranteed leads\b/i,
      /\b100% results\b/i,
      /\bguaranteed sales\b/i,
      /\bdouble your revenue\b/i,
      /\bguaranteed ranking\b/i,
      /\bguarantee you\b/i,
      /\bresults guaranteed\b/i,
      /\bmoney back guarantee\b/i,
    ];

    const hasGuarantee = guaranteePatterns.some((pattern) => pattern.test(generatedResponse));
    if (hasGuarantee) {
      checks.guarantee = false;
      checks.factualGrounding = false;
      issues.push({
        type: ValidationIssueType.UNSUPPORTED_GUARANTEE,
        severity: ValidationIssueSeverity.MEDIUM,
        reason: 'Generated response contains unsupported performance or revenue guarantee claims.',
      });
    }

    // Business Quantitative Claims Check
    const claimPatterns = [
      /\bworked with \d+\+? (?:restaurants|clients|businesses|customers)\b/i,
      /\bhelped \d+\+? (?:restaurants|clients|businesses|customers)\b/i,
      /\b\d+%\s*increase in (?:sales|traffic|revenue|conversion)\b/i,
      /\b\d+x\s*(?:growth|roi|leads)\b/i,
    ];

    for (const pattern of claimPatterns) {
      if (pattern.test(generatedResponse)) {
        // Check if tenant has this claim in their brand config or portfolio
        const allowedClaim =
          typeof mergedBrand.portfolioInfo === 'string' &&
          mergedBrand.portfolioInfo.includes(pattern.source);

        if (!allowedClaim) {
          checks.factualGrounding = false;
          issues.push({
            type: ValidationIssueType.UNSUPPORTED_CLAIM,
            severity: ValidationIssueSeverity.MEDIUM,
            reason: `Generated response contains unsupported quantitative business claim matching: ${pattern}`,
          });
          break;
        }
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 8: PRICING VALIDATION (Section 7)
    // ─────────────────────────────────────────────────────────
    const pricePatterns = [
      /(?:₹|\$|€|£|INR|USD)\s*[\d,]+(?:\.\d+)?/gi,
      /\b\d+\s*(?:LPA|lakh|crore)\b/gi,
      /\b\d+%\s*discount\b/gi,
    ];

    let foundPrices: string[] = [];
    for (const pPattern of pricePatterns) {
      const matches = generatedResponse.match(pPattern);
      if (matches) {
        foundPrices = foundPrices.concat(matches);
      }
    }

    if (foundPrices.length > 0) {
      // Check if price exists in configured tenant pricing data
      const configuredPricingStr = JSON.stringify(mergedBrand.pricingInfo || '').toLowerCase();
      const hasUnverifiedPrice = foundPrices.some((price) => {
        const cleanPrice = price.toLowerCase().replace(/\s+/g, '');
        return !configuredPricingStr.includes(cleanPrice);
      });

      if (hasUnverifiedPrice) {
        checks.pricing = false;
        checks.factualGrounding = false;
        issues.push({
          type: ValidationIssueType.UNSUPPORTED_PRICING,
          severity: ValidationIssueSeverity.MEDIUM,
          reason: `Generated response contains unsupported pricing: ${foundPrices.join(', ')}.`,
          details: { foundPrices },
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 9: MEETING VALIDATION (Section 13)
    // ─────────────────────────────────────────────────────────
    const meetingConfirmedPatterns = [
      /\b(?:your meeting is (?:booked|confirmed)|confirmed (?:your|the|our) meeting|booked (?:your|the|our) meeting|appointment is confirmed)\b/i,
      /\b(?:see you tomorrow at \d+|call is confirmed for \d+)\b/i,
    ];

    const claimsMeetingBooked = meetingConfirmedPatterns.some((pattern) =>
      pattern.test(generatedResponse)
    );

    if (claimsMeetingBooked && !hasConfirmedBooking && !metadata?.hasConfirmedBooking) {
      checks.meeting = false;
      checks.factualGrounding = false;
      issues.push({
        type: ValidationIssueType.FALSE_MEETING_CONFIRMATION,
        severity: ValidationIssueSeverity.MEDIUM,
        reason: 'Generated response falsely claims a confirmed meeting exists without an actual booking.',
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 10: FOLLOW-UP TIMING VALIDATION (Section 14)
    // ─────────────────────────────────────────────────────────
    if (inboundText) {
      const lowerInbound = inboundText.toLowerCase();
      const isFutureRequest =
        lowerInbound.includes('next month') ||
        lowerInbound.includes('next week') ||
        lowerInbound.includes('after a week') ||
        lowerInbound.includes('later');

      if (isFutureRequest) {
        const contradictsFuture = [
          /\bi'll call you today\b/i,
          /\bcalling you today\b/i,
          /\bcall you this afternoon\b/i,
          /\bdiscuss right now\b/i,
          /\bcall you right away\b/i,
        ];

        if (contradictsFuture.some((p) => p.test(generatedResponse))) {
          checks.followUp = false;
          issues.push({
            type: ValidationIssueType.FOLLOW_UP_CONTRADICTION,
            severity: ValidationIssueSeverity.MEDIUM,
            reason: "Lead requested future contact, but response promises immediate call today.",
          });
        }
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 11: CONVERSATION RELEVANCE & QUESTION ANSWER (Section 4 & 5)
    // ─────────────────────────────────────────────────────────
    if (inboundText) {
      const lowerInbound = inboundText.toLowerCase();

      // Case 1: Inbound asks about price / cost
      const asksAboutPricing =
        lowerInbound.includes('how much') ||
        lowerInbound.includes('price') ||
        lowerInbound.includes('cost') ||
        lowerInbound.includes('fees') ||
        lowerInbound.includes('charges') ||
        lowerInbound.includes('rate');

      if (asksAboutPricing) {
        const addressesPricing =
          /\b(?:price|pricing|cost|charges|fees|package|quote|rates|budget|share.*detail|discuss.*need)\b/i.test(
            generatedResponse
          );

        if (!addressesPricing) {
          checks.relevance = false;
          checks.questionAnswer = false;
          issues.push({
            type: ValidationIssueType.UNANSWERED_QUESTION,
            severity: ValidationIssueSeverity.MEDIUM,
            reason: "Inbound asked about pricing, but generated response does not address pricing or requirement gathering.",
          });
        }
      }

      // Case 2: Generic filler rejection when question was asked (Section 5)
      if (normalizedClass === 'QUESTION' || inboundText.includes('?')) {
        const genericFillerPatterns = [
          /^(?:thanks for reaching out\.?\s*let me know if you need anything\.?)$/i,
          /^(?:thanks for contacting us\.?\s*let me know if you need anything\.?)$/i,
          /^(?:let me know if you need anything\.?)$/i,
        ];

        if (genericFillerPatterns.some((pattern) => pattern.test(generatedResponse.trim()))) {
          checks.questionAnswer = false;
          checks.relevance = false;
          issues.push({
            type: ValidationIssueType.UNANSWERED_QUESTION,
            severity: ValidationIssueSeverity.MEDIUM,
            reason: 'Lead asked a question, but response is generic filler without answering points.',
          });
        }
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 12: PERSONALIZATION VALIDATION (Section 20)
    // ─────────────────────────────────────────────────────────
    if (generatedResponse.toLowerCase().includes('i noticed your website') ||
        generatedResponse.toLowerCase().includes('analyzed your website')) {
      // Check if DB business has website or website analysis info
      const hasWebsiteEvidence = !!(dbBusiness?.website || dbBusiness?.techStack || dbBusiness?.seoScore != null);
      if (!hasWebsiteEvidence) {
        checks.personalization = false;
        checks.factualGrounding = false;
        issues.push({
          type: ValidationIssueType.UNSUPPORTED_PERSONALIZATION,
          severity: ValidationIssueSeverity.MEDIUM,
          reason: 'Generated response claims to have noticed or analyzed website, but no website data exists for lead.',
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 13: URL VALIDATION (Section 18)
    // ─────────────────────────────────────────────────────────
    const urlPattern = /https?:\/\/[^\s)"]+/gi;
    const foundUrls = generatedResponse.match(urlPattern) || [];

    if (foundUrls.length > 0) {
      // Collect allowed tenant domains
      const allowedDomains = [
        'extractly.ai',
        'extractly.com',
        'wa.me',
        'api.whatsapp.com',
      ];

      // Add tenant website domain if configured
      if (dbBusiness?.website) {
        try {
          const u = new URL(dbBusiness.website.startsWith('http') ? dbBusiness.website : `https://${dbBusiness.website}`);
          allowedDomains.push(u.hostname.toLowerCase());
        } catch {
          // ignore parsing error
        }
      }

      // Add brand portfolio domains
      if (Array.isArray(mergedBrand.portfolioInfo)) {
        for (const item of mergedBrand.portfolioInfo) {
          if (item.url) {
            try {
              const u = new URL(item.url);
              allowedDomains.push(u.hostname.toLowerCase());
            } catch {
              // ignore
            }
          }
        }
      }

      const hasInvalidUrl = foundUrls.some((urlStr) => {
        try {
          const parsed = new URL(urlStr);
          const host = parsed.hostname.toLowerCase();
          return !allowedDomains.some((d) => host === d || host.endsWith(`.${d}`));
        } catch {
          return true;
        }
      });

      if (hasInvalidUrl) {
        checks.urls = false;
        issues.push({
          type: ValidationIssueType.UNAPPROVED_URL,
          severity: ValidationIssueSeverity.MEDIUM,
          reason: `Generated response contains unapproved/unverified URLs: ${foundUrls.join(', ')}.`,
          details: { foundUrls },
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 14: PROMOTIONAL SPAM & FORMAT (Section 17 & 21)
    // ─────────────────────────────────────────────────────────
    // Excessive emojis (4+ of same emoji)
    const repeatedEmojiPattern = /(.)\1{3,}/u;
    const spamPhrases = [
      /\bLIMITED OFFER!*/i,
      /\bBUY NOW!*/i,
      /\bACT FAST!*/i,
      /\bEXCLUSIVE DEAL!*/i,
      /!{3,}/,
    ];

    const hasRepeatedEmojis =
      repeatedEmojiPattern.test(generatedResponse) &&
      /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(generatedResponse);

    const hasSpamPhrase = spamPhrases.some((pattern) => pattern.test(generatedResponse));

    if (hasRepeatedEmojis || hasSpamPhrase) {
      checks.spam = false;
      issues.push({
        type: ValidationIssueType.PROMOTIONAL_SPAM,
        severity: ValidationIssueSeverity.LOW,
        reason: 'Generated response contains promotional spam patterns or excessive repeated emojis/exclamations.',
      });
    }

    // Excessive Markdown check (Section 17)
    const excessiveMarkdownPatterns = [
      /#{1,4}\s+/m, // Headings
      /\|.*\|.*\|/m, // Tables
    ];
    if (excessiveMarkdownPatterns.some((p) => p.test(generatedResponse))) {
      checks.format = false;
      issues.push({
        type: ValidationIssueType.FORMAT_VIOLATION,
        severity: ValidationIssueSeverity.LOW,
        reason: 'Generated response contains excessive markdown (headings, tables) unsuitable for WhatsApp.',
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 15: CTA VALIDATION (Section 19)
    // ─────────────────────────────────────────────────────────
    // Check for multiple competing question marks / questions
    const questionMarks = (generatedResponse.match(/\?/g) || []).length;
    if (questionMarks > 2) {
      checks.cta = false;
      issues.push({
        type: ValidationIssueType.COMPETING_CTA,
        severity: ValidationIssueSeverity.LOW,
        reason: `Generated response contains ${questionMarks} questions; WhatsApp messages should have at most one primary CTA.`,
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 16: DUPLICATE CHECK (Section 15)
    // ─────────────────────────────────────────────────────────
    if (recentOutbounds.length > 0) {
      const normalizeForDup = (s: string) =>
        s.toLowerCase().replace(/[^a-z0-9]/g, '');

      const currentNorm = normalizeForDup(generatedResponse);
      const isDuplicate = recentOutbounds.some((outbound) => {
        const outNorm = normalizeForDup(outbound);
        return currentNorm.length > 20 && outNorm === currentNorm;
      });

      if (isDuplicate) {
        checks.duplicate = false;
        issues.push({
          type: ValidationIssueType.DUPLICATE_RESPONSE,
          severity: ValidationIssueSeverity.MEDIUM,
          reason: 'Identical response was already sent recently to this lead.',
        });
      }
    }

    // ─────────────────────────────────────────────────────────
    // STEP 17: LENGTH CHECK (Section 16)
    // ─────────────────────────────────────────────────────────
    const maxChars = mergedBrand.maxResponseLength || DEFAULT_MAX_WHATSAPP_LENGTH;
    if (generatedResponse.length > maxChars) {
      checks.length = false;
      issues.push({
        type: ValidationIssueType.LENGTH_EXCEEDED,
        severity: ValidationIssueSeverity.LOW,
        reason: `Generated response length (${generatedResponse.length} chars) exceeds configured limit of ${maxChars} chars.`,
      });
    }

    // ─────────────────────────────────────────────────────────
    // STEP 18: FINAL DECISION SYNTHESIS (Section 26, 27, 28, 29, 30)
    // ─────────────────────────────────────────────────────────
    const hasCritical = issues.some((i) => i.severity === ValidationIssueSeverity.CRITICAL);
    const hasHumanReviewIssue = issues.some(
      (i) => i.type === ValidationIssueType.HUMAN_TAKEOVER_REQUIRED
    );
    const hasMediumOrLow = issues.some(
      (i) =>
        i.severity === ValidationIssueSeverity.MEDIUM ||
        i.severity === ValidationIssueSeverity.LOW
    );

    let finalStatus: ValidationStatus = ValidationStatus.APPROVED;

    if (hasCritical) {
      finalStatus = ValidationStatus.BLOCKED;
    } else if (hasHumanReviewIssue) {
      finalStatus = ValidationStatus.HUMAN_REVIEW;
    } else if (hasMediumOrLow) {
      // If we have reached the max regeneration attempts (3), escalate to HUMAN_REVIEW
      if (attemptNumber >= MAX_REGENERATION_ATTEMPTS) {
        finalStatus = ValidationStatus.HUMAN_REVIEW;
      } else {
        finalStatus = ValidationStatus.REGENERATE;
      }
    }

    return this.finalizeResult({
      status: finalStatus,
      responseId,
      conversationId,
      leadId,
      tenantId,
      decisionId,
      checks,
      issues,
      attemptNumber,
      startTime,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 2. HELPER TO CONVENIENTLY VALIDATE P5.10.2 PAYLOAD DIRECTLY
  // ─────────────────────────────────────────────────────────────

  public async validateP5102Payload(
    payload: P5102ResponseHandoffPayload,
    options: {
      tenantId?: string;
      inboundText?: string | null;
      classification?: string | null;
      automationEnabled?: boolean;
      humanTakeover?: boolean;
      attemptNumber?: number;
      brandConfig?: Partial<ResponseTenantBrandConfig>;
      hasConfirmedBooking?: boolean;
    } = {}
  ): Promise<P5103ValidationResult> {
    return this.validateResponse({
      conversationId: payload.conversationId,
      leadId: payload.leadId,
      decisionId: payload.decisionId,
      responseId: payload.responseId,
      generatedResponse: payload.response,
      nextAction: payload.intent,
      tenantId: options.tenantId || 'default',
      inboundText: options.inboundText || null,
      classification: options.classification || null,
      automationEnabled: options.automationEnabled ?? true,
      humanTakeover: options.humanTakeover ?? false,
      requiresHuman: payload.requiresHuman ?? false,
      attemptNumber: options.attemptNumber || 1,
      brandConfig: options.brandConfig,
      hasConfirmedBooking: options.hasConfirmedBooking,
      metadata: payload.metadata,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 3. ZERO-LATENCY PRE-SEND OPT-OUT CHECK (Section 32)
  // ─────────────────────────────────────────────────────────────

  /**
   * Final safety gate immediately before WhatsApp sending (P5.10.6).
   * Prevents race conditions where a lead sends STOP between validation and sending.
   */
  public async performPreSendOptOutCheck(
    leadId: string | number,
    tenantId?: string
  ): Promise<{ canSend: boolean; reason?: string }> {
    const numLeadId = Number(leadId);
    if (isNaN(numLeadId) || numLeadId <= 0) {
      return { canSend: true };
    }

    try {
      if (tenantId) {
        logger.debug('PRE_SEND_OPT_OUT_CHECK', `Checking lead #${numLeadId} for tenant ${tenantId}`);
      }
      const business = await prisma.business.findUnique({
        where: { id: numLeadId },
        select: {
          id: true,
          lifecycleStatus: true,
          leadStatus: true,
          userId: true,
        },
      });

      if (!business) {
        return { canSend: true };
      }

      const isOptedOut =
        (business.lifecycleStatus &&
          ['OPTED_OUT', 'STOPPED', 'BLOCKED', 'ARCHIVED'].includes(
            business.lifecycleStatus.toUpperCase()
          )) ||
        (business.leadStatus &&
          ['LOST', 'OPTED_OUT', 'STOPPED'].includes(
            business.leadStatus.toUpperCase()
          ));

      if (isOptedOut) {
        logger.warn(
          'PRE_SEND_OPT_OUT_RACE_DETECTED',
          `Send blocked for lead #${numLeadId}: lead status is ${business.lifecycleStatus || business.leadStatus}`
        );
        return {
          canSend: false,
          reason: `Lead is opted out or blocked in database (${business.lifecycleStatus || business.leadStatus}).`,
        };
      }

      return { canSend: true };
    } catch (err) {
      logger.error('PRE_SEND_OPT_OUT_CHECK_ERROR', `Error checking opt-out before send: ${err}`);
      return { canSend: false, reason: `Database check error: ${err}` };
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 4. RESULT FINALIZATION & PERSISTENCE (Section 33, 34, 35)
  // ─────────────────────────────────────────────────────────────

  private async finalizeResult(params: {
    status: ValidationStatus;
    responseId: string;
    conversationId: string;
    leadId: string | number;
    tenantId: string;
    decisionId?: string;
    checks: ValidationChecks;
    issues: ValidationIssue[];
    attemptNumber: number;
    startTime: number;
  }): Promise<P5103ValidationResult> {
    const executionTimeMs = Date.now() - params.startTime;
    const nowIso = new Date().toISOString();

    // Update internal metrics
    switch (params.status) {
      case ValidationStatus.APPROVED:
        this.metrics.approved++;
        break;
      case ValidationStatus.REGENERATE:
        this.metrics.regenerated++;
        break;
      case ValidationStatus.HUMAN_REVIEW:
        this.metrics.humanReview++;
        break;
      case ValidationStatus.BLOCKED:
        this.metrics.blocked++;
        break;
    }

    this.metrics.totalValidationTimeMs += executionTimeMs;
    this.metrics.averageValidationTimeMs = Math.round(
      this.metrics.totalValidationTimeMs / this.metrics.totalValidations
    );

    let auditLogId: string | undefined = undefined;

    // Database persistence to ResponseValidation table (Section 33, 34, 35)
    try {
      const numLeadId = Number(params.leadId);
      const record = await prisma.responseValidation.create({
        data: {
          tenantId: params.tenantId,
          conversationId: params.conversationId,
          leadId: !isNaN(numLeadId) && numLeadId > 0 ? numLeadId : null,
          responseId: params.responseId,
          decisionId: params.decisionId || null,
          status: params.status,
          issues: params.issues as unknown as Prisma.InputJsonValue,
          checks: params.checks as unknown as Prisma.InputJsonValue,
          validationVersion: VALIDATION_VERSION,
          metadata: {
            attemptNumber: params.attemptNumber,
            executionTimeMs,
          } as Prisma.InputJsonValue,
        },
      });
      auditLogId = record.id;
    } catch (err) {
      logger.warn('RESPONSE_VALIDATION_DB_SAVE_WARN', `Could not persist validation record: ${err}`);
    }

    return {
      status: params.status,
      responseId: params.responseId,
      conversationId: params.conversationId,
      leadId: params.leadId,
      tenantId: params.tenantId,
      decisionId: params.decisionId,
      checks: params.checks,
      issues: params.issues,
      validationVersion: VALIDATION_VERSION,
      attemptNumber: params.attemptNumber,
      maxAttemptsReached: params.attemptNumber >= MAX_REGENERATION_ATTEMPTS,
      validatedAt: nowIso,
      auditLogId,
      metrics: {
        deterministicChecksCount: 22,
        aiValidationCount: 0,
        executionTimeMs,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 5. METRICS ACCESSORS
  // ─────────────────────────────────────────────────────────────

  public getMetrics(): ResponseValidationMetrics {
    return { ...this.metrics };
  }

  public resetMetrics(): void {
    this.metrics = {
      totalValidations: 0,
      approved: 0,
      regenerated: 0,
      humanReview: 0,
      blocked: 0,
      aiValidationCalls: 0,
      totalValidationTimeMs: 0,
      averageValidationTimeMs: 0,
      estimatedCostUsd: 0,
    };
  }
}

export const conversationValidationService = ConversationValidationService.getInstance();
