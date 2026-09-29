/**
 * P5.10.2 — AI Response Generation Engine Service
 *
 * Implements automated, context-aware, evidence-grounded WhatsApp response generation
 * for inbound replies based on P5.10.1 decision engine outputs.
 *
 * Features:
 * - P5.10.1 Decision Integration (Respects STOP, NO_ACTION, REQUEST_HUMAN, etc.)
 * - Rich Context Loading from DB (Business, Timelines, Analysis, Tenant Config)
 * - Anti-Hallucination & Evidence Rules (Never invent pricing, portfolio, ROI, or results)
 * - Structured AI Output via OpenRouter with JSON mode
 * - Deterministic High-Fidelity Fallback Engine
 * - Multi-Language Support (English, Hindi, Marathi)
 * - Multi-Tone Support (professional, friendly, direct, consultative, casual)
 * - Single Primary CTA Enforcement
 * - WhatsApp-first mobile-friendly brevity (< 500 chars, sentence-safe shortening)
 * - Prompt & Response Versioning (v1.0 / conversation-response-v1)
 * - Distributed In-Memory & DB Idempotency + Concurrency Locking
 * - Retry with Exponential Backoff
 * - Cost & Token Usage Tracking
 * - P5.10.3 Handoff Packaging (No direct WhatsApp sending)
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  ConversationState,
  NextAction,
} from '@/contracts/conversation-decision-contract';
import {
  ConversationResponseContext,
  ConversationResponseMetrics,
  ConversationResponseStatus,
  ConversationTurn,
  DEFAULT_MAX_GENERATION_ATTEMPTS,
  DEFAULT_MAX_RESPONSE_LENGTH,
  DefaultResponseTenantBrandConfig,
  P5102GenerationInput,
  P5102ResponseHandoffPayload,
  PROMPT_VERSION,
  RESPONSE_VERSION,
  ResponseTenantBrandConfig,
  StructuredAIResponseOutput,
  StructuredAIResponseOutputSchema,
} from '@/contracts/conversation-response-contract';
import { Prisma } from '@/generated/client';
import { conversationValidationService } from './conversation-validation.service';
import {
  P5103ValidationResult,
  ValidationStatus,
} from '@/contracts/conversation-validation-contract';

export class ConversationResponseService {
  private static instance: ConversationResponseService;

  // In-memory locks for concurrency control
  private activeLocks = new Set<string>();

  // In-memory cache for fast idempotency lookups
  private responseCache = new Map<string, P5102ResponseHandoffPayload>();

  // Metrics tracking
  private metrics: ConversationResponseMetrics = {
    totalRequests: 0,
    responsesGenerated: 0,
    noResponseCases: 0,
    regenerations: 0,
    failures: 0,
    humanHandoffs: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    averageResponseLength: 0,
  };

  public static getInstance(): ConversationResponseService {
    if (!ConversationResponseService.instance) {
      ConversationResponseService.instance = new ConversationResponseService();
    }
    return ConversationResponseService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONCURRENCY CONTROL / CONVERSATION LOCK (Section 31)
  // ─────────────────────────────────────────────────────────────

  private async acquireLock(lockKey: string, maxWaitMs = 3000): Promise<() => void> {
    const startTime = Date.now();
    while (this.activeLocks.has(lockKey)) {
      if (Date.now() - startTime > maxWaitMs) {
        logger.warn('CONVERSATION_RESPONSE_LOCK_TIMEOUT', `Timeout waiting for lock: ${lockKey}`);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    this.activeLocks.add(lockKey);
    return () => {
      this.activeLocks.delete(lockKey);
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 2. CONTEXT LOADING (Section 2 & 3)
  // ─────────────────────────────────────────────────────────────

  public async loadContext(
    input: P5102GenerationInput
  ): Promise<ConversationResponseContext> {
    const { tenantId, leadId, decisionId, conversationId, state, nextAction, automationAllowed } = input;
    const numLeadId = Number(leadId);

    let business: {
      id: number;
      name: string;
      category: string | null;
      city: string | null;
      location: string | null;
      website: string | null;
      rating: number | null;
      reviewCount: number | null;
      opportunity: string | null;
      message: string | null;
      seoScore: number | null;
      loadTime: number | null;
      techStack: string | null;
      websiteStatus: string | null;
      jobId: string | null;
      timelines: Array<{
        id: number;
        content: string | null;
        source: string | null;
        createdAt: Date;
      }>;
    } | null = null;

    if (!isNaN(numLeadId) && numLeadId > 0) {
      business = await prisma.business.findUnique({
        where: { id: numLeadId },
        select: {
          id: true,
          name: true,
          category: true,
          city: true,
          location: true,
          website: true,
          rating: true,
          reviewCount: true,
          opportunity: true,
          message: true,
          seoScore: true,
          loadTime: true,
          techStack: true,
          websiteStatus: true,
          jobId: true,
          timelines: {
            where: { type: 'WHATSAPP' },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      });

      // Strict Tenant Isolation Check (Section 36 Test 15)
      if (business && business.jobId && business.jobId.startsWith('tenant_') && business.jobId !== tenantId) {
        logger.error(
          'TENANT_ISOLATION_VIOLATION',
          `Tenant ${tenantId} cannot access lead #${numLeadId} owned by ${business.jobId}`
        );
        throw new Error(
          `Tenant isolation violation: Lead #${numLeadId} does not belong to workspace ${tenantId}`
        );
      }
    }

    // Load Tenant Brand Voice & Configuration
    const brandConfig: ResponseTenantBrandConfig = {
      ...DefaultResponseTenantBrandConfig,
      tenantId,
      ...(input.brandConfigOverride || {}),
    };

    // If userId or AutosenderConfig is present, merge tenant details
    try {
      const dbConfig = await prisma.autosenderConfig.findFirst({
        where: {
          user: {
            businesses: {
              some: { id: numLeadId },
            },
          },
        },
      });

      if (dbConfig) {
        if (dbConfig.businessType) {
          brandConfig.companyName = brandConfig.companyName || `${dbConfig.businessType} Solutions`;
        }
      }
    } catch {
      // AutosenderConfig lookup is optional
    }

    // Extract recent conversation history in chronological order
    const recentConversation: ConversationTurn[] = (business?.timelines || [])
      .slice()
      .reverse()
      .map((t) => ({
        role: t.source === 'INBOUND_REPLY' ? 'inbound' : 'outbound',
        text: t.content || '',
        date: t.createdAt.toISOString(),
        source: t.source || undefined,
      }));

    // Find original outreach message
    const originalOutreach =
      business?.message ||
      recentConversation.find((t) => t.role === 'outbound')?.text ||
      undefined;

    // Determine latest inbound text
    const latestInbound =
      input.inboundText ||
      recentConversation.filter((t) => t.role === 'inbound').pop()?.text ||
      '';

    // Format Extractly findings
    let extractlyFinding = '';
    if (business?.loadTime && business.loadTime > 3.0) {
      extractlyFinding = `Mobile load time is ${business.loadTime.toFixed(1)}s (exceeds 3s threshold)`;
    } else if (business?.seoScore && business.seoScore < 60) {
      extractlyFinding = `Mobile SEO score is ${business.seoScore}/100 with optimization opportunities`;
    } else if (business?.websiteStatus === 'DOWN') {
      extractlyFinding = 'Website is currently inaccessible on mobile';
    } else if (business?.opportunity) {
      extractlyFinding = business.opportunity;
    }

    // Match recommended service
    let recommendedService = brandConfig.services[0] || 'Digital Presence Optimization';
    if (business?.techStack && typeof business.techStack === 'string') {
      if (business.techStack.toLowerCase().includes('wordpress')) {
        recommendedService = 'WordPress Performance & Speed Tuning';
      }
    }

    return {
      tenantId,
      conversationId,
      leadId,
      decisionId,
      inboundMessageId: input.inboundMessageId || null,
      inboundText: latestInbound,
      state,
      nextAction,
      automationAllowed,
      requiresHuman: input.requiresHuman ?? false,
      businessName: business?.name || 'Business Partner',
      businessCategory: business?.category || undefined,
      location: business?.location || business?.city || undefined,
      city: business?.city || undefined,
      website: business?.website || undefined,
      rating: business?.rating || undefined,
      reviewCount: business?.reviewCount || undefined,
      originalOutreach,
      extractlyFinding: extractlyFinding || undefined,
      opportunity: business?.opportunity || undefined,
      recommendedService,
      seoScore: business?.seoScore || undefined,
      loadTime: business?.loadTime || undefined,
      techStack: business?.techStack || undefined,
      recentConversation,
      tenantCompany: brandConfig.companyName,
      tenantServices: brandConfig.services,
      tenantTone: brandConfig.tone,
      tenantLanguage: brandConfig.language,
      tenantSignature: brandConfig.signature,
      ctaConfig: brandConfig.ctaPreference,
      pricingInfo: brandConfig.pricingInfo,
      portfolioInfo: brandConfig.portfolioInfo,
      maxResponseLength: brandConfig.maxResponseLength || DEFAULT_MAX_RESPONSE_LENGTH,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 3. SENTENCE-SAFE SHORTENING (Section 24)
  // ─────────────────────────────────────────────────────────────

  public safelyShortenResponse(text: string, maxLength: number): string {
    const trimmed = text.trim();
    if (trimmed.length <= maxLength) return trimmed;

    // Split into sentences preserving punctuation
    const sentenceEndRegex = /([.?!।])\s+/gu;
    const sentences: string[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = sentenceEndRegex.exec(trimmed)) !== null) {
      const sentence = trimmed.substring(lastIndex, match.index + match[1].length).trim();
      if (sentence) sentences.push(sentence);
      lastIndex = match.index + match[0].length;
    }
    const remaining = trimmed.substring(lastIndex).trim();
    if (remaining) sentences.push(remaining);

    // If no sentence delimiters found, search for clean clause or newline
    if (sentences.length <= 1) {
      const paragraphs = trimmed.split('\n\n');
      if (paragraphs.length > 1 && paragraphs[0].length <= maxLength) {
        return paragraphs[0].trim();
      }
      // If still too long, do not cut mid-word
      const words = trimmed.split(' ');
      let result = '';
      for (const w of words) {
        if ((result ? `${result} ${w}` : w).length <= maxLength - 3) {
          result = result ? `${result} ${w}` : w;
        } else {
          break;
        }
      }
      return `${result}...`;
    }

    let result = '';
    for (const s of sentences) {
      const candidate = result ? `${result} ${s}` : s;
      if (candidate.length <= maxLength) {
        result = candidate;
      } else {
        break;
      }
    }

    return result || sentences[0].substring(0, maxLength);
  }

  // ─────────────────────────────────────────────────────────────
  // 4. PROMPT BUILDER (Section 25 & 26)
  // ─────────────────────────────────────────────────────────────

  public buildAIPrompts(context: ConversationResponseContext): {
    systemPrompt: string;
    userPrompt: string;
  } {
    const pricingSummary = context.pricingInfo
      ? typeof context.pricingInfo === 'string'
        ? context.pricingInfo
        : JSON.stringify(context.pricingInfo)
      : 'NONE_CONFIGURED';

    const portfolioSummary = context.portfolioInfo
      ? typeof context.portfolioInfo === 'string'
        ? context.portfolioInfo
        : JSON.stringify(context.portfolioInfo)
      : 'NONE_CONFIGURED';

    const systemPrompt = `You are generating a WhatsApp response for a business lead in the Extractly AI lead pipeline.
Prompt Version: ${PROMPT_VERSION}
Response Version: ${RESPONSE_VERSION}

CRITICAL RULES:
1. Continue the existing conversation naturally. Do not restart the sales pitch from zero.
2. Directly answer the lead's actual inbound message or question.
3. Use ONLY supplied facts.
   - NEVER invent or fabricate pricing, discounts, ROI figures, or guaranteed results.
   - NEVER invent portfolio examples, client names, reviews, traffic, or case studies.
   - If the lead asks for pricing and pricing is NONE_CONFIGURED, respond honestly: "I can share the pricing after understanding exactly what you need. Would you like to discuss it briefly?"
   - If the lead asks for portfolio/examples and portfolio is NONE_CONFIGURED, respond honestly: "I can share relevant examples. Let me confirm the best ones for your requirement."
   - Only mention services actually configured for this tenant: [${context.tenantServices.join(', ')}].
4. Tone: ${context.tenantTone}. Avoid excessive enthusiasm (NEVER use "Amazing!!!", "🔥🔥🔥", or "Dear valued customer!!!").
5. Language: ${context.tenantLanguage}. Keep business names, URLs, and technical terms unchanged.
6. WhatsApp-first writing: short (1-3 short paragraphs), mobile friendly, conversational.
7. CTA Rule: Include exactly ONE primary call-to-action question. Never ask multiple questions.
8. Length: Total response MUST be under ${context.maxResponseLength} characters.
9. Signature: ${context.tenantSignature ? `Append "${context.tenantSignature}" at the end.` : 'Do not append any signature.'}
10. Follow the supplied nextAction: ${context.nextAction}.

Return ONLY a valid JSON object matching this schema:
{
  "response": "Full WhatsApp response text ready to send",
  "intent": "${context.nextAction}",
  "cta": "Single CTA question",
  "requiresHuman": false,
  "answeringPoints": ["Point 1", "Point 2"]
}`;

    const userPromptPayload = {
      lead: {
        businessName: context.businessName,
        category: context.businessCategory || null,
        location: context.location || null,
        city: context.city || null,
        website: context.website || null,
        rating: context.rating || null,
        reviewCount: context.reviewCount || null,
      },
      analysis: {
        finding: context.extractlyFinding || null,
        opportunity: context.opportunity || null,
        recommendedService: context.recommendedService,
      },
      conversation: {
        originalOutreach: context.originalOutreach || null,
        inboundReply: context.inboundText,
        recentTurns: context.recentConversation.slice(-4),
        state: context.state,
        nextAction: context.nextAction,
      },
      tenant: {
        companyName: context.tenantCompany,
        configuredServices: context.tenantServices,
        pricingInfo: pricingSummary,
        portfolioInfo: portfolioSummary,
        tone: context.tenantTone,
        language: context.tenantLanguage,
        signature: context.tenantSignature || null,
      },
    };

    const userPrompt = `Generate the structured WhatsApp response for this conversation:\n${JSON.stringify(
      userPromptPayload,
      null,
      2
    )}`;

    return { systemPrompt, userPrompt };
  }

  // ─────────────────────────────────────────────────────────────
  // 5. DETERMINISTIC HIGH-FIDELITY FALLBACK ENGINE (Sections 7-18)
  // ─────────────────────────────────────────────────────────────

  /**
   * Deterministic response generator adhering to all safety, pricing, portfolio,
   * language, tone, CTA, and tenant isolation rules without external network dependencies.
   */
  public generateDeterministicFallback(
    context: ConversationResponseContext
  ): StructuredAIResponseOutput {
    const lang = (context.tenantLanguage || 'English').toLowerCase();
    const tone = context.tenantTone || 'friendly';
    const isMarathi = lang.includes('marathi') || lang === 'mr';
    const isHindi = lang.includes('hindi') || lang === 'hi';
    const inbound = (context.inboundText || '').trim().toLowerCase();

    const servicesList = context.tenantServices.slice(0, 3).join(', ');
    const signature = context.tenantSignature ? `\n\n${context.tenantSignature}` : '';

    // ── CASE 1: QUESTION REGARDING PRICING (Section 9) ──
    const isPricingQuery =
      inbound.includes('cost') ||
      inbound.includes('price') ||
      inbound.includes('pricing') ||
      inbound.includes('rate') ||
      inbound.includes('charges') ||
      inbound.includes('fees') ||
      inbound.includes('package') ||
      inbound.includes('how much');

    if (isPricingQuery) {
      if (context.pricingInfo && context.pricingInfo !== 'NONE_CONFIGURED') {
        const pricingText =
          typeof context.pricingInfo === 'string'
            ? context.pricingInfo
            : Array.isArray(context.pricingInfo)
            ? context.pricingInfo.map((p) => `${p.service}: ${p.startingAt || p.price}`).join(', ')
            : Object.entries(context.pricingInfo)
                .map(([k, v]) => `${k}: ${v}`)
                .join(', ');

        if (isMarathi) {
          return {
            response: `आमचे दर पुढीलप्रमाणे आहेत: ${pricingText}.\n\nआपल्या गरजेनुसार अधिक माहिती हवी असल्यास सांगावे.${signature}`,
            intent: NextAction.RESPOND,
            cta: 'आपल्या गरजेनुसार अधिक माहिती हवी असल्यास सांगावे.',
            requiresHuman: false,
          };
        } else if (isHindi) {
          return {
            response: `हमारी दरें इस प्रकार हैं: ${pricingText}।\n\nक्या आप अपनी आवश्यकता के अनुसार विस्तार से चर्चा करना चाहेंगे?${signature}`,
            intent: NextAction.RESPOND,
            cta: 'क्या आप अपनी आवश्यकता के अनुसार विस्तार से चर्चा करना चाहेंगे?',
            requiresHuman: false,
          };
        } else {
          return {
            response: `Our pricing starts at: ${pricingText}.\n\nWould you like me to share more details based on your specific requirement?${signature}`,
            intent: NextAction.RESPOND,
            cta: 'Would you like me to share more details based on your specific requirement?',
            requiresHuman: false,
          };
        }
      }

      // No pricing configured -> NEVER invent prices
      if (isMarathi) {
        return {
          response: `आपल्या नेमक्या गरजा समजून घेतल्यानंतर मी अचूक दर सांगू शकेन.\n\nआपण याबद्दल थोडक्यात चर्चा करू इच्छिता का?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'आपण याबद्दल थोडक्यात चर्चा करू इच्छिता का?',
          requiresHuman: false,
        };
      } else if (isHindi) {
        return {
          response: `आपकी आवश्यकताओं को समझने के बाद ही मैं उचित मूल्य साझा कर सकता हूँ।\n\nक्या आप संक्षेप में चर्चा करना चाहेंगे?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'क्या आप संक्षेप में चर्चा करना चाहेंगे?',
          requiresHuman: false,
        };
      } else {
        return {
          response: `I can share the pricing after understanding exactly what you need.\n\nWould you like to discuss it briefly?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'Would you like to discuss it briefly?',
          requiresHuman: false,
        };
      }
    }

    // ── CASE 2: QUESTION REGARDING PORTFOLIO / EXAMPLES (Section 10) ──
    const isPortfolioQuery =
      inbound.includes('example') ||
      inbound.includes('portfolio') ||
      inbound.includes('sample') ||
      inbound.includes('work') ||
      inbound.includes('show') ||
      inbound.includes('case stud') ||
      inbound.includes('previous');

    if (isPortfolioQuery) {
      if (context.portfolioInfo && context.portfolioInfo !== 'NONE_CONFIGURED') {
        const portfolioText =
          typeof context.portfolioInfo === 'string'
            ? context.portfolioInfo
            : Array.isArray(context.portfolioInfo)
            ? context.portfolioInfo.map((item) => `${item.title}${item.url ? ` (${item.url})` : ''}`).join(', ')
            : JSON.stringify(context.portfolioInfo);

        if (isMarathi) {
          return {
            response: `नक्कीच. आमची काही कामे खालीलप्रमाणे आहेत: ${portfolioText}.\n\nआपल्याला याबद्दल अधिक माहिती पाहायला आवडेल का?${signature}`,
            intent: NextAction.SEND_DETAILS,
            cta: 'आपल्याला याबद्दल अधिक माहिती पाहायला आवडेल का?',
            requiresHuman: false,
          };
        } else if (isHindi) {
          return {
            response: `ज़रूर, हमारे कुछ काम के उदाहरण यहाँ हैं: ${portfolioText}।\n\nक्या आप इससे जुड़े और उदाहरण देखना चाहेंगे?${signature}`,
            intent: NextAction.SEND_DETAILS,
            cta: 'क्या आप इससे जुड़े और उदाहरण देखना चाहेंगे?',
            requiresHuman: false,
          };
        } else {
          return {
            response: `Sure, here are some relevant examples of our work: ${portfolioText}.\n\nWould you like to see a few more details?${signature}`,
            intent: NextAction.SEND_DETAILS,
            cta: 'Would you like to see a few more details?',
            requiresHuman: false,
          };
        }
      }

      // No portfolio configured -> NEVER invent examples
      if (isMarathi) {
        return {
          response: `मी संबंधित उदाहरणे शेअर करू शकेन. आपल्या गरजेनुसार सर्वोत्तम उदाहरणे तपासून पाठवतो.\n\nआपल्याला पाहायला आवडेल का?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'आपल्याला पाहायला आवडेल का?',
          requiresHuman: false,
        };
      } else if (isHindi) {
        return {
          response: `मैं प्रासंगिक उदाहरण साझा कर सकता हूँ। आपकी आवश्यकता के अनुसार सबसे अच्छे उदाहरण देखकर बताता हूँ।\n\nक्या आप देखना चाहेंगे?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'क्या आप देखना चाहेंगे?',
          requiresHuman: false,
        };
      } else {
        return {
          response: `I can share relevant examples. Let me confirm the best ones for your requirement.\n\nWould you like me to send them over?${signature}`,
          intent: NextAction.RESPOND,
          cta: 'Would you like me to send them over?',
          requiresHuman: false,
        };
      }
    }

    // ── CASE 3: MEETING REQUEST / HUMAN HANDOFF (Section 11 & 13) ──
    if (context.nextAction === NextAction.REQUEST_HUMAN || context.requiresHuman) {
      if (isMarathi) {
        return {
          response: `नक्कीच, यावर चर्चा करायला आवडेल. आमची टीम पुढील पायरीसाठी आपल्याशी लवकरच संपर्क साधेल.${signature}`,
          intent: NextAction.REQUEST_HUMAN,
          cta: 'आमची टीम पुढील पायरीसाठी आपल्याशी संपर्क साधेल.',
          requiresHuman: true,
        };
      } else if (isHindi) {
        return {
          response: `ज़रूर, इस पर चर्चा करके खुशी होगी। हमारी टीम अगली प्रक्रिया के लिए जल्द ही आपसे संपर्क करेगी।${signature}`,
          intent: NextAction.REQUEST_HUMAN,
          cta: 'हमारी टीम अगली प्रक्रिया के लिए आपसे संपर्क करेगी।',
          requiresHuman: true,
        };
      } else {
        return {
          response: `Sure, happy to discuss this. Our team will coordinate with you for the next step.${signature}`,
          intent: NextAction.REQUEST_HUMAN,
          cta: 'Our team will coordinate with you for the next step.',
          requiresHuman: true,
        };
      }
    }

    // ── CASE 4: FOLLOW UP LATER (Section 12) ──
    if (context.nextAction === NextAction.FOLLOW_UP_LATER) {
      if (isMarathi) {
        return {
          response: `नक्कीच, मी हे लक्षात ठेवीन. आपण पुढील आठवड्यात पुन्हा संपर्क करू.${signature}`,
          intent: NextAction.FOLLOW_UP_LATER,
          cta: 'आपण पुढील आठवड्यात पुन्हा संपर्क करू.',
          requiresHuman: false,
        };
      } else if (isHindi) {
        return {
          response: `ज़रूर, मैं इसे ध्यान में रखूँगा। हम अगले हफ्ते फिर से संपर्क कर सकते हैं।${signature}`,
          intent: NextAction.FOLLOW_UP_LATER,
          cta: 'हम अगले हफ्ते फिर से संपर्क कर सकते हैं।',
          requiresHuman: false,
        };
      } else {
        return {
          response: `Sure, I'll keep that in mind. We can reconnect next week.${signature}`,
          intent: NextAction.FOLLOW_UP_LATER,
          cta: 'We can reconnect next week.',
          requiresHuman: false,
        };
      }
    }

    // ── CASE 5: SEND DETAILS (Section 8) ──
    if (context.nextAction === NextAction.SEND_DETAILS) {
      if (isMarathi) {
        return {
          response: `नक्कीच. आम्ही व्यवसायांना मदत करतो: ${servicesList}.\n\nआपल्याला याबद्दलचे अधिक तपशील पाठवू का?${signature}`,
          intent: NextAction.SEND_DETAILS,
          cta: 'आपल्याला याबद्दलचे अधिक तपशील पाठवू का?',
          requiresHuman: false,
        };
      } else if (isHindi) {
        return {
          response: `ज़रूर। हम व्यवसायों की ऑनलाइन उपस्थिति और ग्राहक जुड़ाव बढ़ाने में मदद करते हैं: ${servicesList}।\n\nक्या आप इसके विवरण देखना चाहेंगे?${signature}`,
          intent: NextAction.SEND_DETAILS,
          cta: 'क्या आप इसके विवरण देखना चाहेंगे?',
          requiresHuman: false,
        };
      } else {
        return {
          response: `Sure. We help businesses improve their online presence, lead generation, and customer conversion through ${servicesList}.\n\nWould you like me to send over the details?${signature}`,
          intent: NextAction.SEND_DETAILS,
          cta: 'Would you like me to send over the details?',
          requiresHuman: false,
        };
      }
    }

    // ── CASE 6: QUESTION ABOUT SERVICES ("What do you provide?") (Section 7) ──
    const isServiceQuery =
      inbound.includes('what do you provide') ||
      inbound.includes('what do you do') ||
      inbound.includes('what service') ||
      inbound.includes('what exactly');

    if (isServiceQuery) {
      if (isMarathi) {
        return {
          response: `आम्ही मुख्यत्वे व्यवसायांसाठी ${servicesList} या सेवा देतो.\n\nआपल्या ${context.businessName} साठी यातील कोणते उपयुक्त ठरेल यावर चर्चा करायला आवडेल का?${signature}`,
          intent: NextAction.RESPOND,
          cta: `आपल्या ${context.businessName} साठी यातील कोणते उपयुक्त ठरेल यावर चर्चा करायला आवडेल का?`,
          requiresHuman: false,
        };
      } else if (isHindi) {
        return {
          response: `हम मुख्य रूप से ${servicesList} की सेवाएँ प्रदान करते हैं, जिससे ऑनलाइन लीड और बिक्री में सुधार होता है।\n\nक्या आप जानना चाहेंगे कि यह ${context.businessName} के लिए कैसे काम कर सकता है?${signature}`,
          intent: NextAction.RESPOND,
          cta: `क्या आप जानना चाहेंगे कि यह ${context.businessName} के लिए कैसे काम कर सकता है?`,
          requiresHuman: false,
        };
      } else {
        return {
          response: `We specialize in ${servicesList} to help businesses increase customer inquiries and improve digital performance.\n\nWould you like to see how this can help ${context.businessName}?${signature}`,
          intent: NextAction.RESPOND,
          cta: `Would you like to see how this can help ${context.businessName}?`,
          requiresHuman: false,
        };
      }
    }

    // ── CASE 7: INTERESTED / DEFAULT CONTINUATION (Section 6 & 14 Tone) ──
    let greeting = 'Hi, thanks for your reply.';
    let closingCta = 'Would you like me to share a few details?';

    if (tone === 'direct') {
      greeting = 'Thanks for your reply.';
      closingCta = 'Want me to send a 2-minute overview?';
    } else if (tone === 'consultative') {
      greeting = 'Glad to connect with you.';
      closingCta = 'Would you be open to a quick look at the recommendations?';
    } else if (tone === 'casual') {
      greeting = 'Hey, great to hear back!';
      closingCta = 'Want me to shoot over the details?';
    }

    if (isMarathi) {
      return {
        response: `आपला प्रतिसाद मिळाल्याबद्दल धन्यवाद. आपल्या ${context.businessName} साठी आम्ही कार्यक्षमता व ग्राहक संपर्क वाढवण्यावर लक्ष केंद्रित करू शकतो.\n\nयाचे थोडक्यात तपशील पाठवू का?${signature}`,
        intent: NextAction.RESPOND,
        cta: 'याचे थोडक्यात तपशील पाठवू का?',
        requiresHuman: false,
      };
    } else if (isHindi) {
      return {
        response: `आपके उत्तर के लिए धन्यवाद। ${context.businessName} के लिए हम आपकी ऑनलाइन उपस्थिति और ग्राहक पूछताछ में सुधार पर ध्यान केंद्रित कर सकते हैं।\n\nक्या मैं इसका संक्षिप्त विवरण भेज दूँ?${signature}`,
        intent: NextAction.RESPOND,
        cta: 'क्या मैं इसका संक्षिप्त विवरण भेज दूँ?',
        requiresHuman: false,
      };
    } else {
      const opportunityMention = context.opportunity
        ? `the main area we would focus on is ${context.opportunity}`
        : `we focus on improving your online inquiries and customer conversion`;

      return {
        response: `${greeting} Since you're interested, ${opportunityMention}.\n\n${closingCta}${signature}`,
        intent: NextAction.RESPOND,
        cta: closingCta,
        requiresHuman: false,
      };
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 6. OPENROUTER AI INVOCATION WITH RETRIES (Sections 5, 28, 29)
  // ─────────────────────────────────────────────────────────────

  public async generateWithAI(
    context: ConversationResponseContext,
    options: {
      apiKey?: string;
      model?: string;
      timeoutMs?: number;
      maxAttempts?: number;
    } = {}
  ): Promise<{
    structured: StructuredAIResponseOutput;
    tokenUsage: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      estimatedCostUsd: number;
    };
  }> {
    const apiKey = (options.apiKey || process.env.OPENROUTER_API_KEY || '').trim();
    const model = (options.model || process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free').trim();
    const maxAttempts = options.maxAttempts || DEFAULT_MAX_GENERATION_ATTEMPTS;
    const timeoutMs = options.timeoutMs || 8000;

    // If API key is not configured, fall back to deterministic response generator
    if (!apiKey) {
      logger.info('AI_GENERATION_FALLBACK_DETERMINISTIC', 'No OPENROUTER_API_KEY configured; using deterministic fallback');
      const fallback = this.generateDeterministicFallback(context);
      return {
        structured: fallback,
        tokenUsage: {
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          estimatedCostUsd: 0,
        },
      };
    }

    const { systemPrompt, userPrompt } = this.buildAIPrompts(context);
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt < maxAttempts) {
      attempt++;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://extractly.ai',
            'X-Title': 'Extractly P5.10.2 Response Generator',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            response_format: { type: 'json_object' },
            max_tokens: 350,
            temperature: 0.6,
          }),
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`OpenRouter HTTP ${response.status}: ${errorText}`);
        }

        const json = await response.json();
        const rawContent = json.choices?.[0]?.message?.content?.trim();
        if (!rawContent) {
          throw new Error('Empty response from AI model');
        }

        // Clean JSON formatting
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawContent);
        } catch {
          const cleaned = rawContent.replace(/```(?:json)?/g, '').trim();
          parsed = JSON.parse(cleaned);
        }

        const validated = StructuredAIResponseOutputSchema.parse(parsed);

        const usage = json.usage || {};
        const inputTokens = usage.prompt_tokens || 190;
        const outputTokens = usage.completion_tokens || 85;
        const totalTokens = usage.total_tokens || inputTokens + outputTokens;
        const estimatedCostUsd = Number(((inputTokens * 0.0000005) + (outputTokens * 0.0000015)).toFixed(6));

        return {
          structured: validated,
          tokenUsage: {
            inputTokens,
            outputTokens,
            totalTokens,
            estimatedCostUsd,
          },
        };
      } catch (err: unknown) {
        clearTimeout(timer);
        lastError = err;
        logger.warn(
          'AI_RESPONSE_GENERATION_ATTEMPT_FAILED',
          `Attempt ${attempt}/${maxAttempts} failed: ${err instanceof Error ? err.message : String(err)}`
        );
        if (attempt < maxAttempts) {
          // Exponential backoff
          await new Promise((resolve) => setTimeout(resolve, attempt * 150));
        }
      }
    }

    // Exhausted retries
    this.metrics.failures++;
    throw new Error(`AI generation failed after ${maxAttempts} attempts: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
  }

  // ─────────────────────────────────────────────────────────────
  // 7. MAIN ENTRYPOINT: GENERATE RESPONSE (Sections 2, 4, 30, 33)
  // ─────────────────────────────────────────────────────────────

  public async generateResponse(
    input: P5102GenerationInput,
    options: {
      apiKey?: string;
      model?: string;
      forceDeterministicOnly?: boolean;
    } = {}
  ): Promise<P5102ResponseHandoffPayload> {
    this.metrics.totalRequests++;

    const {
      tenantId,
      conversationId,
      leadId,
      decisionId,
      inboundMessageId,
      state,
      nextAction,
    } = input;

    // Section 30: Idempotency Key
    const idempotencyKey = `${tenantId}:${conversationId}:${inboundMessageId || 'default'}:${decisionId}`;

    // Check In-Memory Cache
    if (this.responseCache.has(idempotencyKey)) {
      logger.info('RESPONSE_IDEMPOTENCY_CACHE_HIT', `Returning cached response for ${idempotencyKey}`);
      return this.responseCache.get(idempotencyKey)!;
    }

    // Acquire Concurrency Lock (Section 31)
    const lockKey = `${tenantId}:${conversationId}`;
    const releaseLock = await this.acquireLock(lockKey);

    try {
      // Check Database Idempotency
      try {
        const existingDbResponse = await prisma.conversationResponse.findFirst({
          where: {
            tenantId,
            conversationId,
            decisionId,
          },
        });

        if (existingDbResponse) {
          const cachedHandoff: P5102ResponseHandoffPayload = {
            conversationId: existingDbResponse.conversationId,
            leadId: existingDbResponse.leadId || leadId,
            decisionId: existingDbResponse.decisionId,
            responseId: existingDbResponse.id,
            response: existingDbResponse.response,
            status: existingDbResponse.status as ConversationResponseStatus,
            responseRequired: existingDbResponse.status !== ConversationResponseStatus.SKIPPED,
            intent: existingDbResponse.intent,
            cta: existingDbResponse.cta || undefined,
            requiresHuman: existingDbResponse.requiresHuman,
            promptVersion: existingDbResponse.promptVersion,
            responseVersion: existingDbResponse.responseVersion,
            language: existingDbResponse.language,
            tone: existingDbResponse.tone,
            tokenUsage: {
              inputTokens: existingDbResponse.inputTokens,
              outputTokens: existingDbResponse.outputTokens,
              totalTokens: existingDbResponse.totalTokens,
              estimatedCostUsd: existingDbResponse.estimatedCostUsd,
            },
            metadata: (existingDbResponse.metadata as Record<string, unknown>) || undefined,
            createdAt: existingDbResponse.createdAt.toISOString(),
          };

          this.responseCache.set(idempotencyKey, cachedHandoff);
          return cachedHandoff;
        }
      } catch {
        // Table or record query fallback
      }

      // Section 4 & 34: NO RESPONSE CASES (STOP, NO_ACTION, OPTED_OUT, NOT_INTERESTED)
      // Do NOT call AI. Saves costs and prevents accidental messaging.
      if (
        nextAction === NextAction.STOP ||
        nextAction === NextAction.NO_ACTION ||
        state === ConversationState.OPTED_OUT ||
        state === ConversationState.NOT_INTERESTED
      ) {
        this.metrics.noResponseCases++;

        const skippedPayload: P5102ResponseHandoffPayload = {
          conversationId,
          leadId,
          decisionId,
          responseId: `resp_skip_${Date.now()}`,
          response: '',
          status: ConversationResponseStatus.SKIPPED,
          responseRequired: false,
          intent: nextAction,
          requiresHuman: false,
          promptVersion: PROMPT_VERSION,
          responseVersion: RESPONSE_VERSION,
          language: 'English',
          tone: 'neutral',
          tokenUsage: {
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
          },
          createdAt: new Date().toISOString(),
        };

        this.responseCache.set(idempotencyKey, skippedPayload);
        return skippedPayload;
      }

      // Load Context from DB
      const context = await this.loadContext(input);

      // Section 13: Human Handoff (requiresHuman = true, REQUEST_HUMAN)
      if (context.requiresHuman || nextAction === NextAction.REQUEST_HUMAN) {
        this.metrics.humanHandoffs++;
      }

      let structured: StructuredAIResponseOutput;
      let tokenUsage = {
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
      };

      if (options.forceDeterministicOnly) {
        structured = this.generateDeterministicFallback(context);
      } else {
        try {
          const aiResult = await this.generateWithAI(context, {
            apiKey: options.apiKey,
            model: options.model,
          });
          structured = aiResult.structured;
          tokenUsage = aiResult.tokenUsage;
        } catch {
          // If AI provider failed, fallback to deterministic generator
          structured = this.generateDeterministicFallback(context);
        }
      }

      // Validate & Shorten length if necessary (Section 24)
      let finalResponse = structured.response.trim();
      if (finalResponse.length > context.maxResponseLength) {
        this.metrics.regenerations++;
        finalResponse = this.safelyShortenResponse(finalResponse, context.maxResponseLength);
      }

      // Generate Unique Response ID
      const responseId = `resp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const now = new Date();

      // Database Persistence (Section 32)
      try {
        const numLeadId = Number(leadId);
        await prisma.conversationResponse.create({
          data: {
            id: responseId,
            tenantId,
            conversationId,
            leadId: !isNaN(numLeadId) && numLeadId > 0 ? numLeadId : null,
            decisionId,
            inboundMessageId: input.inboundMessageId || null,
            response: finalResponse,
            intent: structured.intent || nextAction,
            cta: structured.cta || null,
            requiresHuman: structured.requiresHuman || context.requiresHuman,
            status: ConversationResponseStatus.GENERATED,
            promptVersion: PROMPT_VERSION,
            responseVersion: RESPONSE_VERSION,
            language: String(context.tenantLanguage),
            tone: String(context.tenantTone),
            inputTokens: tokenUsage.inputTokens,
            outputTokens: tokenUsage.outputTokens,
            totalTokens: tokenUsage.totalTokens,
            estimatedCostUsd: tokenUsage.estimatedCostUsd,
            metadata: {
              ...(input.metadata || {}),
              answeringPoints: structured.answeringPoints || [],
            } as Prisma.InputJsonValue,
            createdAt: now,
          },
        });
      } catch (err: unknown) {
        logger.warn('CONVERSATION_RESPONSE_DB_WRITE_WARN', `Could not persist ConversationResponse to DB: ${err}`);
      }

      // Update Metrics (Section 35)
      this.metrics.responsesGenerated++;
      this.metrics.totalTokens += tokenUsage.totalTokens;
      this.metrics.estimatedCostUsd += tokenUsage.estimatedCostUsd;
      const prevTotalLen = this.metrics.averageResponseLength * (this.metrics.responsesGenerated - 1);
      this.metrics.averageResponseLength = Math.round((prevTotalLen + finalResponse.length) / this.metrics.responsesGenerated);

      // Package P5.10.3 Handoff Payload (Section 33)
      const handoffPayload: P5102ResponseHandoffPayload = {
        conversationId,
        leadId,
        decisionId,
        responseId,
        response: finalResponse,
        status: ConversationResponseStatus.GENERATED,
        responseRequired: true,
        intent: structured.intent || nextAction,
        cta: structured.cta || undefined,
        requiresHuman: structured.requiresHuman || context.requiresHuman,
        promptVersion: PROMPT_VERSION,
        responseVersion: RESPONSE_VERSION,
        language: String(context.tenantLanguage),
        tone: String(context.tenantTone),
        tokenUsage,
        metadata: input.metadata,
        createdAt: now.toISOString(),
      };

      this.responseCache.set(idempotencyKey, handoffPayload);
      return handoffPayload;
    } finally {
      releaseLock();
    }
  }

  /**
   * Convenience handoff consumer directly accepting P5.10.1 ConversationDecision.
   */
  public async generateResponseForDecision(
    decision: {
      tenantId: string;
      conversationId: string;
      leadId: string | number;
      decisionId: string;
      inboundMessageId?: string | null;
      state: ConversationState;
      nextAction: NextAction;
      automationAllowed: boolean;
      requiresHuman?: boolean;
      reason?: string;
      suggestedFollowUpDate?: string | null;
      metadata?: Record<string, unknown>;
    },
    inboundText?: string | null,
    options?: {
      brandConfigOverride?: Partial<ResponseTenantBrandConfig>;
      forceDeterministicOnly?: boolean;
      apiKey?: string;
      model?: string;
    }
  ): Promise<P5102ResponseHandoffPayload> {
    return this.generateResponse(
      {
        tenantId: decision.tenantId,
        conversationId: decision.conversationId,
        leadId: decision.leadId,
        decisionId: decision.decisionId,
        inboundMessageId: decision.inboundMessageId,
        inboundText: inboundText || null,
        state: decision.state,
        nextAction: decision.nextAction,
        automationAllowed: decision.automationAllowed,
        requiresHuman: decision.requiresHuman,
        reason: decision.reason,
        suggestedFollowUpDate: decision.suggestedFollowUpDate,
        metadata: decision.metadata,
        brandConfigOverride: options?.brandConfigOverride,
      },
      options
    );
  }

  /**
   * P5.10.3 Integration: Generates response and passes through automated validation.
   * If REGENERATE is returned, it retries up to 3 times before returning.
   */
  public async generateAndValidateResponse(
    input: P5102GenerationInput,
    options?: {
      brandConfigOverride?: Partial<ResponseTenantBrandConfig>;
      forceDeterministicOnly?: boolean;
      apiKey?: string;
      model?: string;
      hasConfirmedBooking?: boolean;
    }
  ): Promise<{
    payload: P5102ResponseHandoffPayload;
    validation: P5103ValidationResult;
    attempts: number;
  }> {
    let currentInput = { ...input };
    let payload = await this.generateResponse(currentInput, options);
    let attempt = 1;

    let validation = await conversationValidationService.validateP5102Payload(
      payload,
      {
        tenantId: currentInput.tenantId,
        inboundText: currentInput.inboundText,
        classification: (currentInput.metadata?.classification as string) || null,
        automationEnabled: currentInput.automationAllowed,
        humanTakeover: !currentInput.automationAllowed,
        attemptNumber: attempt,
        brandConfig: options?.brandConfigOverride || currentInput.brandConfigOverride,
        hasConfirmedBooking: options?.hasConfirmedBooking,
      }
    );

    while (validation.status === ValidationStatus.REGENERATE && attempt < 3) {
      attempt++;
      this.metrics.regenerations++;

      currentInput = {
        ...currentInput,
        metadata: {
          ...(currentInput.metadata || {}),
          regenerationAttempt: attempt,
          validationIssues: validation.issues.map((i) => i.reason),
        },
      };

      const cacheKey = `${currentInput.tenantId}:${currentInput.conversationId}:${currentInput.inboundMessageId || 'direct'}:${currentInput.decisionId}`;
      this.responseCache.delete(cacheKey);

      payload = await this.generateResponse(currentInput, options);
      validation = await conversationValidationService.validateP5102Payload(
        payload,
        {
          tenantId: currentInput.tenantId,
          inboundText: currentInput.inboundText,
          classification: (currentInput.metadata?.classification as string) || null,
          automationEnabled: currentInput.automationAllowed,
          humanTakeover: !currentInput.automationAllowed,
          attemptNumber: attempt,
          brandConfig: options?.brandConfigOverride || currentInput.brandConfigOverride,
          hasConfirmedBooking: options?.hasConfirmedBooking,
        }
      );
    }

    return {
      payload,
      validation,
      attempts: attempt,
    };
  }


  // ─────────────────────────────────────────────────────────────
  // 8. METRICS ACCESSORS
  // ─────────────────────────────────────────────────────────────

  public getMetrics(): ConversationResponseMetrics {
    return { ...this.metrics };
  }

  public resetMetrics(): void {
    this.metrics = {
      totalRequests: 0,
      responsesGenerated: 0,
      noResponseCases: 0,
      regenerations: 0,
      failures: 0,
      humanHandoffs: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      averageResponseLength: 0,
    };
    this.responseCache.clear();
  }
}

export const conversationResponseService = ConversationResponseService.getInstance();
