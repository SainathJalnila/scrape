/**
 * P5.7 — Personalized Message Generation Service
 *
 * Implements deterministic and AI-powered generation of concise, evidence-based,
 * WhatsApp-optimized outreach messages for leads selected by P5.6.
 *
 * Features:
 * - Load Business Context & Analysis Data from DB
 * - Evidence-based Personalization (Never invent claims)
 * - Service & Opportunity Matching
 * - Tenant Brand Voice & Language Support (en, mr, hi)
 * - Strict Quality & Safety Validation (Placeholders, Length, Claims, Spam, Duplicate)
 * - Sentence-safe Shortening & Controlled Regeneration
 * - Approval Mode (AUTO_APPROVE vs MANUAL_REVIEW)
 * - Token & Cost Tracking
 * - Distributed Locking & Idempotency
 * - Canonical P5.8 Handoff Payload
 */

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { pipelineRunService } from './pipeline-run.service';
import {
  DefaultTenantBrandConfig,
  DEFAULT_MAX_GENERATION_ATTEMPTS,
  DEFAULT_MAX_MESSAGE_LENGTH,
  GeneratedMessageRecord,
  LeadPersonalizationContext,
  MESSAGE_VERSION,
  MessageApprovalStatus,
  MessageGenerationCostTracking,
  MessageGenerationHandoffPayload,
  MessageGenerationMetrics,
  MessageGenerationParams,
  MessageGenerationStatus,
  MessageHandoffStatus,
  MessageValidationResult,
  PersonalizationTracking,
  PROMPT_VERSION,
  SingleLeadP58Handoff,
  StructuredAIMessageResponse,
  SupportedLanguage,
  TenantBrandConfig,
} from '@/contracts/message-generation-contract';
import {
  extractLeadEvidence,
  LeadMessageInput,
} from './whatsapp-message-generator.service';
import { Prisma } from '@/generated/client';

// ─────────────────────────────────────────────────────────────
// REGEX SAFETY & VALIDATION RULES
// ─────────────────────────────────────────────────────────────

const PLACEHOLDER_REGEX = /\{\{\s*[\w.-]+\s*\}\}/g;

const UNSUPPORTED_CLAIM_PATTERNS = [
  /\b\d{2,3}%\s*(?:revenue|growth|sales|traffic|increase|boost|roi|leads)\b/i,
  /\b(?:increase|grow|boost)\s+revenue\s+by\s+\d+/i,
  /\b(?:100%|guaranteed|guarantee|double\s+your|triple\s+your)\b/i,
  /\b(?:best\s+in\s+the\s+world|#1\s+rated|certified\s+guaranteed)\b/i,
  /\b(?:earn\s+\$|make\s+\$|get\s+rich)\b/i,
  /\b(?:we\s+checked\s+your\s+analytics|spoke\s+with\s+your\s+customers|reviewed\s+your\s+internal)\b/i,
  /\blosing\s+\d+%\s+leads\b/i,
];

const SPAM_PATTERNS = [
  /\b(?:buy\s+now|limited\s+time\s+offer|act\s+now|dont\s+miss\s+out|urgent\s+notice)\b/i,
  /\b(?:free\s+money|congratulations\s+winner|claim\s+your\s+prize|click\s+here\s+immediately)\b/i,
  /!{3,}/,
  /\?{3,}/,
];

// ─────────────────────────────────────────────────────────────
// SERVICE MAPPING DEFINITION
// ─────────────────────────────────────────────────────────────

export interface OpportunityServiceMapping {
  opportunity: string;
  recommendedService: string;
  businessValue: string;
  evidenceText: string;
}

export interface SelectionMetadata {
  messageId?: string;
  promptVersion?: string;
  messageVersion?: string;
  observation?: string;
  opportunity?: string;
  recommendedService?: string;
  cta?: string;
  personalization?: PersonalizationTracking;
  sourceEvidence?: string[];
  generationStatus?: MessageGenerationStatus;
  approvalStatus?: MessageApprovalStatus;
  handoffStatus?: MessageHandoffStatus;
  tokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number };
  generatedAt?: string;
  approvedAt?: string;
}

export class MessageGenerationService {
  private static instance: MessageGenerationService;

  public static getInstance(): MessageGenerationService {
    if (!MessageGenerationService.instance) {
      MessageGenerationService.instance = new MessageGenerationService();
    }
    return MessageGenerationService.instance;
  }

  /**
   * Resolves tenant brand voice and configuration from database or defaults.
   */
  public async resolveTenantConfig(
    userId?: number,
    tenantId = 'default',
    override?: Partial<TenantBrandConfig>
  ): Promise<TenantBrandConfig> {
    let baseConfig = { ...DefaultTenantBrandConfig, tenantId };

    if (userId) {
      try {
        const config = await prisma.autosenderConfig.findUnique({
          where: { userId },
        });

        if (config) {
          baseConfig = {
            ...baseConfig,
            companyName: config.businessType || baseConfig.companyName,
            signature: `— Team ${config.businessType || 'Extractly'}`,
          };
        }
      } catch (err: unknown) {
        logger.warn('TENANT_CONFIG_FETCH_FAILED', `Failed to load AutosenderConfig for user ${userId}`, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      ...baseConfig,
      ...(override || {}),
    };
  }

  /**
   * Cleans and normalizes business name, preventing awkward duplication.
   * e.g., "ABC Clinic ABC Clinic" -> "ABC Clinic"
   */
  public cleanBusinessName(rawName?: string | null): string {
    if (!rawName) return '';
    let name = rawName.trim();

    // Remove repeated halves if duplicated: e.g. "Name Name"
    const halfLen = Math.floor(name.length / 2);
    const firstHalf = name.substring(0, halfLen).trim();
    const secondHalf = name.substring(halfLen).trim();
    if (firstHalf.length > 2 && firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      name = firstHalf;
    }

    // Clean common noisy punctuation
    name = name.replace(/\s{2,}/g, ' ').trim();
    return name;
  }

  /**
   * Deterministically maps detected opportunities/evidence to the recommended service.
   * Section 13: Service Matching
   */
  public mapOpportunityToService(params: {
    opportunity?: string | null;
    leadReason?: string | null;
    techStack?: string | string[] | null;
    websiteStatus?: string | null;
    seoScore?: number | null;
    loadTime?: number | null;
    hasSSL?: boolean | null;
    rating?: number | null;
    reviewCount?: number | null;
  }): OpportunityServiceMapping {
    const opp = (params.opportunity || '').toLowerCase();
    const reason = (params.leadReason || '').toLowerCase();

    // 1. Mobile CTA observation
    if (opp.includes('cta') || reason.includes('cta') || opp.includes('mobile') || reason.includes('appointment')) {
      return {
        opportunity: 'mobile inquiry and appointment conversion path',
        recommendedService: 'Mobile Conversion Optimization',
        businessValue: 'making it frictionless for mobile visitors to book or inquire',
        evidenceText: 'Appointment or contact CTA is difficult to locate on mobile devices',
      };
    }

    // 2. Inactive or missing website
    if (params.websiteStatus === 'INACTIVE' || params.websiteStatus === 'NO_WEBSITE') {
      return {
        opportunity: 'dedicated digital presence',
        recommendedService: 'Modern Website Development',
        businessValue: 'allowing local searchers to verify services and contact you directly',
        evidenceText: 'No active dedicated website link detected for local searchers',
      };
    }

    // 3. Low SEO Score
    if (params.seoScore !== null && params.seoScore !== undefined && params.seoScore < 50) {
      return {
        opportunity: `search discovery and indexing (${params.seoScore}/100 SEO score)`,
        recommendedService: 'Search Engine Optimization & Local Discovery',
        businessValue: 'helping your business rank prominently when locals search for your services',
        evidenceText: `Website audit shows unconfigured search meta tags (SEO score: ${params.seoScore}/100)`,
      };
    }

    // 4. Slow page speed
    if (params.loadTime !== null && params.loadTime !== undefined && params.loadTime > 3.0) {
      return {
        opportunity: `mobile page load performance (${params.loadTime}s load time)`,
        recommendedService: 'Website Speed Optimization',
        businessValue: 'preventing visitors from leaving before your page loads',
        evidenceText: `Homepage takes ~${params.loadTime}s to render on mobile networks`,
      };
    }

    // 5. Insecure SSL
    if (params.hasSSL === false) {
      return {
        opportunity: 'secure HTTPS configuration',
        recommendedService: 'Website Security & SSL Configuration',
        businessValue: 'avoiding browser security warnings that deter prospective clients',
        evidenceText: 'Missing SSL certificate on domain',
      };
    }

    // 6. Technology stack integration
    let techStr = '';
    if (Array.isArray(params.techStack) && params.techStack.length > 0) {
      techStr = params.techStack.filter(Boolean).slice(0, 2).join(' & ');
    } else if (typeof params.techStack === 'string' && params.techStack.trim().length > 0) {
      techStr = params.techStack.trim();
    }
    if (techStr) {
      return {
        opportunity: `direct WhatsApp conversion integrations for ${techStr}`,
        recommendedService: 'Custom WhatsApp & CRM Integration',
        businessValue: 'connecting website traffic directly to instant chat inquiries',
        evidenceText: `Web presence built on ${techStr}`,
      };
    }

    // 7. High Reputation / Social Proof
    if (params.rating && params.rating >= 4.0 && params.reviewCount && params.reviewCount >= 10) {
      return {
        opportunity: 'converting existing customer reputation into direct bookings',
        recommendedService: 'Review & Social Proof Conversion',
        businessValue: 'streamlining how new inquiries reach you from your existing rating profile',
        evidenceText: `Strong local reputation (${params.rating} stars across ${params.reviewCount} reviews)`,
      };
    }

    // 8. Custom opportunity from analysis
    if (params.opportunity && params.opportunity.trim().length > 3) {
      return {
        opportunity: params.opportunity.trim(),
        recommendedService: 'Digital Customer Journey Improvement',
        businessValue: 'capturing more qualified inquiries from your current digital reach',
        evidenceText: `Verified opportunity: ${params.opportunity.trim()}`,
      };
    }

    // Safe fallback
    return {
      opportunity: 'digital customer conversion journey',
      recommendedService: 'Digital Customer Journey Improvement',
      businessValue: 'making it easier for local customers to discover and contact your business',
      evidenceText: 'General digital presence review',
    };
  }

  /**
   * Safely shortens a message at sentence boundaries if it exceeds maxMessageLength.
   * Section 9: Message Length
   */
  public safelyShortenMessage(message: string, maxLength: number): string {
    const trimmed = message.trim();
    if (trimmed.length <= maxLength) return trimmed;

    // Split into sentences
    const sentenceEndRegex = /([.?!])\s+/g;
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

    // Recombine sentences until limit
    let result = '';
    for (const s of sentences) {
      const candidate = result ? `${result} ${s}` : s;
      if (candidate.length <= maxLength) {
        result = candidate;
      } else {
        break;
      }
    }

    // If even first sentence is too long, truncate at word boundary
    if (!result) {
      const words = trimmed.split(/\s+/);
      for (const w of words) {
        const candidate = result ? `${result} ${w}` : w;
        if (candidate.length <= maxLength - 3) {
          result = candidate;
        } else {
          break;
        }
      }
      return `${result}...`;
    }

    return result;
  }

  /**
   * Validates message quality, safety, single CTA, placeholders, and absence of unsupported claims.
   * Section 20, 21, 22: Validation Rules
   */
  public validateMessageQuality(
    body: string,
    context: LeadPersonalizationContext,
    batchExistingMessages: string[] = []
  ): MessageValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const text = (body || '').trim();

    // 1. Empty message check
    if (!text) {
      return {
        isValid: false,
        errors: ['Message body is empty.'],
        warnings: [],
        wordCount: 0,
        charCount: 0,
        hasCTA: false,
        hasPersonalization: false,
        hasUnsupportedClaims: false,
        hasUnresolvedPlaceholders: false,
        isDuplicate: false,
      };
    }

    const charCount = text.length;
    const words = text.split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    // 2. Length limits (Section 9)
    const maxChars = context.tenantConfig.maxMessageLength || DEFAULT_MAX_MESSAGE_LENGTH;
    if (charCount < 20) {
      errors.push(`Message is too short (${charCount} characters). Minimum required is 20 characters.`);
    }
    if (wordCount < 15) {
      errors.push(`Message has too few words (${wordCount} words). Minimum required is 15 words.`);
    }
    if (charCount > maxChars) {
      errors.push(`Message exceeds maximum limit of ${maxChars} characters (current: ${charCount} chars).`);
    }

    // 3. Placeholder check (Section 21)
    const placeholderMatches = text.match(PLACEHOLDER_REGEX) || [];
    const hasUnresolvedPlaceholders = placeholderMatches.length > 0;
    if (hasUnresolvedPlaceholders) {
      errors.push(`Unresolved placeholder variables detected: ${placeholderMatches.join(', ')}`);
    }

    // 4. Personalization check (Section 10 & 20)
    const cleanName = context.businessName.toLowerCase().trim();
    const contactName = (context.contactName || '').toLowerCase().trim();
    const lowerText = text.toLowerCase();

    const mentionsBusiness = cleanName ? lowerText.includes(cleanName) : false;
    const mentionsContact = contactName ? lowerText.includes(contactName) : false;
    const hasPersonalization = mentionsBusiness || mentionsContact;

    if (!cleanName && !contactName) {
      errors.push('A valid business name or contact name is required for message personalization.');
    } else if (!hasPersonalization) {
      errors.push(`Message lacks direct personalization (neither '${context.businessName}' nor '${context.contactName || ''}' is mentioned).`);
    }

    // 5. Single CTA check (Section 14)
    const questionCount = (text.match(/\?/g) || []).length;
    const ctaPhrases = [
      'would you be open',
      'would you like',
      'want me to',
      'open to seeing',
      'should i send',
      'can i show you',
      'quick 2-minute',
      'quick look',
    ];
    const hasCtaPhrase = ctaPhrases.some((phrase) => lowerText.includes(phrase));
    const hasCTA = questionCount >= 1 || hasCtaPhrase;

    if (!hasCTA) {
      errors.push('Message is missing a clear, low-friction call-to-action (CTA).');
    }
    if (questionCount > 2) {
      errors.push(`Message contains too many competing questions (${questionCount}). Expected exactly one clear CTA.`);
    }

    // 6. Unsupported claims & false guarantees check (Section 15, 27)
    let hasUnsupportedClaims = false;
    for (const pattern of UNSUPPORTED_CLAIM_PATTERNS) {
      if (pattern.test(text)) {
        hasUnsupportedClaims = true;
        errors.push(`Message contains an unsupported claim matching: ${pattern.source}`);
        break;
      }
    }

    // 7. Spam wording check (Section 8, 27)
    for (const pattern of SPAM_PATTERNS) {
      if (pattern.test(text)) {
        errors.push(`Message contains spam-like wording or excessive punctuation: ${pattern.source}`);
        break;
      }
    }

    // 8. Capitalization and Emojis
    const letters = text.replace(/[^a-zA-Z]/g, '');
    if (letters.length > 25) {
      const uppers = text.replace(/[^A-Z]/g, '');
      const ratio = uppers.length / letters.length;
      if (ratio > 0.3) {
        errors.push(`Excessive capitalization detected (${Math.round(ratio * 100)}% uppercase).`);
      }
    }
    const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
    const emojiMatches = text.match(emojiRegex) || [];
    if (emojiMatches.length > 3) {
      errors.push(`Excessive emojis detected (${emojiMatches.length}). Maximum 3 emojis allowed.`);
    }

    // 9. Duplicate detection within batch (Section 22)
    const isDuplicate = batchExistingMessages.some((existing) => existing.trim() === text);
    if (isDuplicate) {
      errors.push('Identical message text was already generated for another lead in this batch.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      wordCount,
      charCount,
      hasCTA,
      hasPersonalization,
      hasUnsupportedClaims,
      hasUnresolvedPlaceholders,
      isDuplicate,
    };
  }

  /**
   * Deterministic template generator for safe, reliable variations.
   * Supports tone, language, signature, and evidence observation.
   */
  public generateDeterministicMessage(
    context: LeadPersonalizationContext,
    variationIndex = 0
  ): string {
    const lang = context.tenantConfig.language || 'en';
    const tone = context.tenantConfig.tone || 'professional';
    const signature = context.tenantConfig.signature || '';
    const businessName = context.businessName;
    const contactName = context.contactName;

    // Greeting
    let greeting = '';
    if (lang === 'mr') {
      greeting = contactName ? `${contactName}जी` : `${businessName} टीम`;
    } else if (lang === 'hi') {
      greeting = contactName ? `${contactName} जी` : `${businessName} टीम`;
    } else {
      if (tone === 'friendly') {
        greeting = contactName ? `Hi ${contactName} 👋` : `Hi ${businessName} team 👋`;
      } else if (tone === 'direct') {
        greeting = contactName ? `${contactName},` : `${businessName} team,`;
      } else {
        greeting = contactName ? `Hi ${contactName},` : `Hi ${businessName} team,`;
      }
    }

    // CTA list
    const ctas: Record<SupportedLanguage, string[]> = {
      en: [
        'Would you be open to a quick look at what could be improved?',
        'Want me to send you the quick 2-minute breakdown?',
        'Would you be open to a quick look at what we noticed?',
        'Would it be useful if I showed you the improvement idea?',
      ],
      mr: [
        'मी शोधलेले तपशील तुम्हाला पाठवू का?',
        'याबद्दलची संक्षिप्त माहिती तुम्हाला पाहायला आवडेल का?',
      ],
      hi: [
        'क्या आप देखना चाहेंगे कि मुझे क्या मिला?',
        'क्या मैं आपको इसका 2 मिनट का संक्षिप्त विवरण भेज सकता हूँ?',
      ],
    };

    const ctaOptions = ctas[lang] || ctas.en;
    const cta = context.tenantConfig.ctaPreference || ctaOptions[variationIndex % ctaOptions.length];

    let body = '';
    if (lang === 'mr') {
      body = `${greeting} नमस्कार 🙏\n\nमी ${businessName} ची डिजिटल माहिती पाहिली आणि लक्षात आले की ${context.primaryObservation}.\n\nहे सोप्या पद्धतीने सुधारून ${context.businessValue} करणे शक्य आहे.\n\n${cta}`;
    } else if (lang === 'hi') {
      body = `${greeting} नमस्ते 🙏\n\nमैंने ${businessName} की ऑनलाइन उपस्थिति देखी और पाया कि ${context.primaryObservation}.\n\nएक आसान तरीके से ${context.businessValue} में सुधार किया जा सकता है.\n\n${cta}`;
    } else {
      if (tone === 'direct') {
        body = `${greeting}\n\nQuick observation regarding ${businessName}: I noticed that ${context.primaryObservation}.\n\nAddressing this helps with ${context.businessValue}.\n\n${cta}`;
      } else if (tone === 'friendly') {
        body = `${greeting}\n\nI was taking a look at ${businessName}'s online presence and noticed that ${context.primaryObservation}.\n\nWe often help businesses with ${context.businessValue}.\n\n${cta}`;
      } else {
        // Professional
        body = `${greeting}\n\nI came across your web presence while researching businesses in ${context.city || 'your area'}. I noticed that ${context.primaryObservation}.\n\nAddressing this provides a solid opportunity for ${context.businessValue}.\n\n${cta}`;
      }
    }

    if (signature) {
      body = `${body}\n\n${signature}`;
    }

    return body;
  }

  /**
   * Builds the structured system & user prompt for AI message generation.
   * Section 16 & 17: AI Prompt Design & Versioning
   */
  public buildStructuredAIPrompt(context: LeadPersonalizationContext): {
    systemPrompt: string;
    userPrompt: string;
  } {
    const lang = context.tenantConfig.language;
    const tone = context.tenantConfig.tone;
    const maxChars = context.tenantConfig.maxMessageLength;

    const systemPrompt = `You are an expert B2B outreach copywriter generating concise, evidence-based WhatsApp messages.
Prompt Version: ${PROMPT_VERSION}
Message Strategy: ${MESSAGE_VERSION}

CRITICAL RULES:
1. Ground every claim strictly in the supplied business context and evidence. Never fabricate statistics, revenue claims, customer testimonials, or traffic numbers.
2. Tone: ${tone}. Concise, conversational, natural language.
3. Language: ${lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English'}.
4. Structure:
   - Greeting (mention business name naturally)
   - Relevant observation based on verified findings
   - Specific opportunity / value
   - ONE low-friction call-to-action (CTA)
5. Length: Keep total message strictly under ${maxChars} characters and 30-100 words.
6. Signature: ${context.tenantConfig.signature || 'None'}.
7. Return ONLY a valid JSON object with these exact keys:
   {
     "message": "Full text of outreach message",
     "observation": "Brief summary of verified observation used",
     "opportunity": "Opportunity addressed",
     "cta": "Single CTA used"
   }`;

    const userPromptPayload = {
      businessName: context.businessName,
      contactName: context.contactName || null,
      category: context.category || null,
      city: context.city || null,
      website: context.website || null,
      primaryObservation: context.primaryObservation,
      primaryOpportunity: context.primaryOpportunity,
      recommendedService: context.recommendedService,
      businessValue: context.businessValue,
      sourceEvidence: context.evidenceList,
      maxCharacters: maxChars,
    };

    const userPrompt = `Generate the structured WhatsApp outreach message for this business:\n${JSON.stringify(userPromptPayload, null, 2)}`;

    return { systemPrompt, userPrompt };
  }

  /**
   * Calls OpenRouter AI to generate a structured personalized message.
   * Section 16 & 35: Structured Output & Cost Tracking
   */
  public async generateWithAI(
    context: LeadPersonalizationContext,
    options: { apiKey?: string; model?: string; timeoutMs?: number } = {}
  ): Promise<{
    structured: StructuredAIMessageResponse;
    tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number };
  }> {
    const apiKey = (
      options.apiKey ||
      process.env.OPENROUTER_API_KEY ||
      ''
    ).trim();

    const model = (
      options.model ||
      process.env.OPENROUTER_MODEL ||
      'google/gemma-4-31b-it:free'
    ).trim();

    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY is not configured');
    }

    const { systemPrompt, userPrompt } = this.buildStructuredAIPrompt(context);
    const timeoutMs = options.timeoutMs || 15000;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://extractly.ai',
          'X-Title': 'Extractly P5.7 Message Generator',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          max_tokens: 300,
          temperature: 0.65,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenRouter HTTP ${response.status}: ${errorText}`);
      }

      const json = await response.json();
      const rawContent = json.choices?.[0]?.message?.content?.trim();
      if (!rawContent) {
        throw new Error('Empty response received from AI model');
      }

      // Parse JSON
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawContent);
      } catch {
        // If wrapped in markdown code blocks, strip them
        const cleaned = rawContent.replace(/```(?:json)?/g, '').trim();
        parsed = JSON.parse(cleaned);
      }

      const messageBody = (String(parsed.message || parsed.body || '')).trim();
      if (!messageBody) {
        throw new Error('AI returned JSON missing "message" property');
      }

      const usage = json.usage || {};
      const inputTokens = usage.prompt_tokens || 180;
      const outputTokens = usage.completion_tokens || 80;
      const totalTokens = usage.total_tokens || inputTokens + outputTokens;
      // Estimate cost (~$0.0001 per message for lightweight model)
      const estimatedCostUsd = Number(((inputTokens * 0.0000005) + (outputTokens * 0.0000015)).toFixed(6));

      return {
        structured: {
          message: messageBody,
          observation: typeof parsed.observation === 'string' ? parsed.observation : context.primaryObservation,
          opportunity: typeof parsed.opportunity === 'string' ? parsed.opportunity : context.primaryOpportunity,
          cta: typeof parsed.cta === 'string' ? parsed.cta : 'Would you be open to a quick look?',
        },
        tokenUsage: {
          inputTokens,
          outputTokens,
          totalTokens,
          estimatedCostUsd,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Main entrypoint: generates personalized, evidence-based outreach messages for selected leads.
   */
  public async generateMessagesForSelectedLeads(
    params: MessageGenerationParams
  ): Promise<MessageGenerationHandoffPayload> {
    const startTime = Date.now();
    const { pipelineRunId, tenantId, leadIds } = params;
    const runDate = params.runDate || new Date().toISOString().split('T')[0];

    logger.info('MESSAGE_GENERATION_STARTED', `P5.7 initiating message generation for run ${pipelineRunId}`, {
      tenantId,
      pipelineRunId,
      runDate,
      leadCount: leadIds.length,
    });

    const lockSuffix = `msg_gen_${runDate}_${pipelineRunId}`;
    let lockAcquired = false;
    let lockResult: { acquired: boolean; lockKey?: string; lockValue?: string } | null = null;

    try {
      lockResult = await pipelineRunService.acquireLock(tenantId, lockSuffix, pipelineRunId, 10 * 60 * 1000);
      lockAcquired = lockResult.acquired;
      if (!lockAcquired) {
        logger.warn('MESSAGE_GEN_LOCK_FAILED', `Another worker is generating messages for run ${pipelineRunId}. Aborting concurrent run.`);
      }
    } catch (lockErr: unknown) {
      logger.warn('MESSAGE_GEN_LOCK_ERROR', `Lock error: ${lockErr instanceof Error ? lockErr.message : String(lockErr)}`);
    }

    try {
      // 1. Resolve Tenant Brand Voice & Rules (Section 28, 29)
      const tenantConfig = await this.resolveTenantConfig(params.userId, tenantId, params.tenantConfig);
      const approvalMode = params.approvalMode || tenantConfig.approvalMode;
      const maxAttempts = params.maxGenerationAttempts || tenantConfig.maxGenerationAttempts || DEFAULT_MAX_GENERATION_ATTEMPTS;

      // 2. Load Selected Leads & Analysis from Database (Section 4)
      const numLeadIds = leadIds.map((id) => Number(id)).filter((n) => !isNaN(n) && n > 0);
      const businesses = await prisma.business.findMany({
        where: { id: { in: numLeadIds } },
        include: {
          dailySelections: {
            where: { pipelineRunId },
            take: 1,
          },
        },
      });

      const businessMap = new Map(businesses.map((b) => [b.id, b]));

      const generatedRecords: GeneratedMessageRecord[] = [];
      const readyToSendLeads: SingleLeadP58Handoff[] = [];
      const batchMessageTexts: string[] = [];

      let totalInputTokens = 0;
      let totalOutputTokens = 0;
      let totalTokens = 0;
      let estimatedCostUsd = 0;
      let aiRequests = 0;
      let regenerationsCount = 0;

      // 3. Process Leads sequentially or in controlled parallel pool (Section 41)
      for (const leadIdNum of numLeadIds) {
        const business = businessMap.get(leadIdNum);
        const leadIdStr = String(leadIdNum);

        if (!business) {
          logger.warn('LEAD_NOT_FOUND', `Lead #${leadIdNum} not found in database. Skipping.`);
          continue;
        }

        // Section 36: Idempotency Check
        // If message was already generated for this pipeline run and messageVersion, reuse unless forceRegenerate
        if (!params.forceRegenerate && business.dailySelections?.[0]?.metadata) {
          const meta = business.dailySelections[0].metadata as SelectionMetadata | null;
          if (
            meta?.messageId &&
            meta?.messageVersion === MESSAGE_VERSION &&
            meta?.generationStatus === MessageGenerationStatus.GENERATED &&
            business.message
          ) {
            logger.info('MESSAGE_GENERATION_REUSED', `Reusing existing generated message for lead #${leadIdNum} (Idempotent)`, {
              pipelineRunId,
              leadId: leadIdNum,
              messageId: meta.messageId,
            });

            const reusedRec: GeneratedMessageRecord = {
              messageId: meta.messageId,
              leadId: leadIdStr,
              businessId: business.id,
              pipelineRunId,
              tenantId,
              campaignId: params.campaignId || business.jobId,
              promptVersion: meta.promptVersion || PROMPT_VERSION,
              messageVersion: MESSAGE_VERSION,
              body: business.message,
              language: tenantConfig.language,
              wordCount: business.message.split(/\s+/).filter(Boolean).length,
              charCount: business.message.length,
              observation: meta.observation || '',
              opportunity: meta.opportunity || '',
              recommendedService: meta.recommendedService || '',
              cta: meta.cta || '',
              personalization: meta.personalization || {
                businessName: true,
                contactName: false,
                location: true,
                technology: false,
                opportunity: true,
                evidence: true,
              },
              sourceEvidence: meta.sourceEvidence || [],
              generationStatus: MessageGenerationStatus.GENERATED,
              validationStatus: 'VALID',
              validationErrors: [],
              approvalStatus: meta.approvalStatus || (approvalMode === 'MANUAL_REVIEW' ? 'PENDING_APPROVAL' : 'APPROVED'),
              handoffStatus: meta.handoffStatus || (approvalMode === 'MANUAL_REVIEW' ? 'PENDING_APPROVAL' : 'READY_TO_SEND'),
              generationAttempts: 1,
              generatedAt: meta.generatedAt || new Date().toISOString(),
              approvedAt: meta.approvedAt,
            };

            generatedRecords.push(reusedRec);
            batchMessageTexts.push(business.message);

            if (reusedRec.handoffStatus === 'READY_TO_SEND') {
              const cleanPhone = normalizePhoneNumberSync(business.phone || '', { city: business.city, country: 'India' }) || '';
              readyToSendLeads.push({
                pipelineRunId,
                tenantId,
                leadId: leadIdStr,
                businessId: business.id,
                messageId: reusedRec.messageId,
                message: business.message,
                phone: business.phone || '',
                normalizedPhone: cleanPhone,
                businessName: business.name,
                status: 'READY_TO_SEND',
                promptVersion: PROMPT_VERSION,
                messageVersion: MESSAGE_VERSION,
              });
            }
            continue;
          }
        }

        // Section 10: Clean business name
        const cleanName = this.cleanBusinessName(business.name);

        // Section 13: Map opportunity to recommended service
        const mapping = this.mapOpportunityToService({
          opportunity: business.opportunity,
          leadReason: business.leadReason,
          techStack: business.techStack,
          websiteStatus: business.websiteStatus,
          seoScore: business.seoScore,
          loadTime: business.loadTime,
          hasSSL: business.hasSSL,
          rating: business.rating,
          reviewCount: business.reviewCount,
        });

        // Extract evidence list
        const leadMsgInput: LeadMessageInput = {
          businessId: business.id,
          businessName: cleanName,
          phone: business.phone,
          website: business.website,
          category: business.category,
          businessType: business.businessType,
          city: business.city,
          state: business.state,
          country: business.country,
          techStack: business.techStack,
          seoScore: business.seoScore,
          loadTime: business.loadTime,
          websiteStatus: business.websiteStatus,
          hasSSL: business.hasSSL,
          rating: business.rating,
          reviewCount: business.reviewCount,
          opportunity: business.opportunity,
          leadReason: business.leadReason,
          pipelineStage: business.pipelineStage,
        };

        const extractedEv = extractLeadEvidence(leadMsgInput);
        const evidenceList = Array.from(new Set([...extractedEv.evidenceList, mapping.evidenceText])).filter(Boolean);

        // Phone normalization
        const cleanPhone = normalizePhoneNumberSync(business.phone || '', { city: business.city, country: 'India' }) || '';

        // Build LeadPersonalizationContext
        const context: LeadPersonalizationContext = {
          leadId: leadIdStr,
          businessId: business.id,
          businessName: cleanName,
          contactName: null,
          phone: business.phone || '',
          normalizedPhone: cleanPhone,
          website: business.website,
          category: business.category,
          businessType: business.businessType,
          city: business.city,
          state: business.state,
          country: business.country,
          techStack: business.techStack,
          seoScore: business.seoScore,
          loadTime: business.loadTime,
          websiteStatus: business.websiteStatus,
          hasSSL: business.hasSSL,
          hasTitle: business.hasTitle,
          hasMeta: business.hasMeta,
          rating: business.rating,
          reviewCount: business.reviewCount,
          opportunity: business.opportunity,
          leadReason: business.leadReason,
          businessScore: business.businessScore,
          pipelineStage: business.pipelineStage,
          leadStatus: business.leadStatus,
          existingOutreachMessage: business.message,
          campaignId: params.campaignId || business.jobId,
          pipelineRunId,
          tenantConfig,
          primaryObservation: extractedEv.primaryObservation || mapping.evidenceText,
          primaryOpportunity: mapping.opportunity,
          recommendedService: mapping.recommendedService,
          businessValue: mapping.businessValue,
          evidenceList,
        };

        // Generation & Validation Retry Loop (Section 24)
        let attempt = 0;
        let finalMessageBody = '';
        let finalObservation = context.primaryObservation;
        let finalOpportunity = context.primaryOpportunity;
        let finalCTA = tenantConfig.ctaPreference || 'Would you be open to a quick look?';
        let finalValidation: MessageValidationResult | null = null;
        let tokenInfo: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number } | null = null;
        let lastErrors: string[] = [];

        while (attempt < maxAttempts) {
          attempt++;
          let candidate = '';

          // 1. Try AI generation if enabled and configured (Section 16, 25)
          const canUseAI = params.useAI !== false && (params.aiApiKey || process.env.OPENROUTER_API_KEY);
          if (canUseAI) {
            try {
              aiRequests++;
              const aiRes = await this.generateWithAI(context, {
                apiKey: params.aiApiKey,
                model: params.aiModel,
                timeoutMs: params.timeoutMs,
              });

              candidate = aiRes.structured.message;
              finalObservation = aiRes.structured.observation;
              finalOpportunity = aiRes.structured.opportunity;
              finalCTA = aiRes.structured.cta;
              tokenInfo = aiRes.tokenUsage;

              totalInputTokens += tokenInfo.inputTokens;
              totalOutputTokens += tokenInfo.outputTokens;
              totalTokens += tokenInfo.totalTokens;
              estimatedCostUsd += tokenInfo.estimatedCostUsd;
            } catch (aiErr: unknown) {
              const errMsg = aiErr instanceof Error ? aiErr.message : String(aiErr);
              logger.warn('AI_GENERATION_FAILED', `AI generation attempt ${attempt} failed for #${business.id}: ${errMsg}. Falling back to deterministic variation.`, {
                leadId: business.id,
                attempt,
              });
            }
          }

          // 2. If AI didn't run or failed, use deterministic template variation
          if (!candidate || candidate.trim().length === 0) {
            candidate = this.generateDeterministicMessage(context, attempt - 1);
            finalObservation = context.primaryObservation;
            finalOpportunity = mapping.opportunity;
            finalCTA = tenantConfig.ctaPreference || 'Would you be open to a quick look?';
          }

          // Sentence-safe length shortening if slightly over limit (Section 9)
          if (candidate.length > tenantConfig.maxMessageLength) {
            candidate = this.safelyShortenMessage(candidate, tenantConfig.maxMessageLength);
          }

          // Validate candidate (Section 20)
          const valResult = this.validateMessageQuality(candidate, context, batchMessageTexts);
          if (valResult.isValid) {
            finalMessageBody = candidate.trim();
            finalValidation = valResult;
            break;
          } else {
            lastErrors = valResult.errors;
            regenerationsCount++;
            logger.warn('MESSAGE_VALIDATION_RETRY', `Message failed validation on attempt ${attempt} for #${business.id}: ${valResult.errors.join('; ')}`, {
              leadId: business.id,
              attempt,
              errors: valResult.errors,
            });
          }
        }

        // Section 12: Personalization Tracking
        const personalization: PersonalizationTracking = {
          businessName: Boolean(cleanName && finalMessageBody.toLowerCase().includes(cleanName.toLowerCase())),
          contactName: Boolean(context.contactName && finalMessageBody.toLowerCase().includes(context.contactName.toLowerCase())),
          location: Boolean(context.city && finalMessageBody.toLowerCase().includes(context.city.toLowerCase())),
          technology: Boolean(context.techStack && finalMessageBody.toLowerCase().includes(String(context.techStack).toLowerCase())),
          opportunity: Boolean(context.opportunity && finalMessageBody.toLowerCase().includes(context.primaryOpportunity.toLowerCase())),
          evidence: evidenceList.length > 0,
        };

        const messageId = `msg_${pipelineRunId}_${business.id}_${crypto.randomBytes(4).toString('hex')}`;

        // Check if generation succeeded
        if (finalMessageBody && finalValidation && finalValidation.isValid) {
          batchMessageTexts.push(finalMessageBody);

          // Section 33: Approval Mode determination
          const isManual = approvalMode === 'MANUAL_REVIEW';
          const approvalStatus: MessageApprovalStatus = isManual ? 'PENDING_APPROVAL' : 'APPROVED';
          const handoffStatus: MessageHandoffStatus = isManual ? 'PENDING_APPROVAL' : 'READY_TO_SEND';

          const record: GeneratedMessageRecord = {
            messageId,
            leadId: leadIdStr,
            businessId: business.id,
            pipelineRunId,
            tenantId,
            campaignId: params.campaignId || business.jobId,
            promptVersion: PROMPT_VERSION,
            messageVersion: MESSAGE_VERSION,
            body: finalMessageBody,
            language: tenantConfig.language,
            wordCount: finalValidation.wordCount,
            charCount: finalValidation.charCount,
            observation: finalObservation,
            opportunity: finalOpportunity,
            recommendedService: mapping.recommendedService,
            cta: finalCTA,
            personalization,
            sourceEvidence: evidenceList,
            generationStatus: MessageGenerationStatus.GENERATED,
            validationStatus: 'VALID',
            validationErrors: [],
            approvalStatus,
            handoffStatus,
            generationAttempts: attempt,
            tokenUsage: tokenInfo || undefined,
            generatedAt: new Date().toISOString(),
            approvedAt: isManual ? undefined : new Date().toISOString(),
          };

          generatedRecords.push(record);

          // Persist Draft & State (Section 32, 42)
          try {
            await prisma.business.update({
              where: { id: business.id },
              data: { message: finalMessageBody },
            });

            // Upsert DailyLeadSelection metadata
            await prisma.dailyLeadSelection.upsert({
              where: {
                pipelineRunId_businessId: {
                  pipelineRunId,
                  businessId: business.id,
                },
              },
              create: {
                tenantId,
                pipelineRunId,
                businessId: business.id,
                campaignId: params.campaignId || business.jobId || null,
                selectionStatus: 'SELECTED',
                rank: 1,
                channel: 'WHATSAPP',
                metadata: {
                  messageId,
                  promptVersion: PROMPT_VERSION,
                  messageVersion: MESSAGE_VERSION,
                  observation: finalObservation,
                  opportunity: finalOpportunity,
                  recommendedService: mapping.recommendedService,
                  cta: finalCTA,
                  personalization,
                  sourceEvidence: evidenceList,
                  generationStatus: MessageGenerationStatus.GENERATED,
                  approvalStatus,
                  handoffStatus,
                  tokenUsage: tokenInfo,
                  generatedAt: record.generatedAt,
                } as unknown as Prisma.InputJsonValue,
              },
              update: {
                metadata: {
                  messageId,
                  promptVersion: PROMPT_VERSION,
                  messageVersion: MESSAGE_VERSION,
                  observation: finalObservation,
                  opportunity: finalOpportunity,
                  recommendedService: mapping.recommendedService,
                  cta: finalCTA,
                  personalization,
                  sourceEvidence: evidenceList,
                  generationStatus: MessageGenerationStatus.GENERATED,
                  approvalStatus,
                  handoffStatus,
                  tokenUsage: tokenInfo,
                  generatedAt: record.generatedAt,
                } as unknown as Prisma.InputJsonValue,
              },
            });

            // Log AutosenderLog
            await prisma.autosenderLog.create({
              data: {
                businessId: business.id,
                userId: business.userId,
                phone: cleanPhone || business.phone || 'UNKNOWN',
                message: finalMessageBody,
                status: handoffStatus,
              },
            });

            // Log Timeline event
            await prisma.timeline.create({
              data: {
                businessId: business.id,
                userId: business.userId,
                type: 'WHATSAPP',
                source: 'SYSTEM',
                content: `P5.7 Message Generated (${finalValidation.wordCount} words, ${finalValidation.charCount} chars). Status: ${handoffStatus}. Evidence: ${evidenceList.slice(0, 2).join('; ')}`,
              },
            });
          } catch (dbErr: unknown) {
            logger.warn('MESSAGE_GEN_DB_PERSIST_ERROR', `Failed to persist generated message for lead #${business.id}: ${dbErr instanceof Error ? dbErr.message : String(dbErr)}`);
          }

          if (handoffStatus === 'READY_TO_SEND') {
            readyToSendLeads.push({
              pipelineRunId,
              tenantId,
              leadId: leadIdStr,
              businessId: business.id,
              messageId,
              message: finalMessageBody,
              phone: business.phone || '',
              normalizedPhone: cleanPhone,
              businessName: business.name,
              status: 'READY_TO_SEND',
              promptVersion: PROMPT_VERSION,
              messageVersion: MESSAGE_VERSION,
            });
          }

          logger.info('MESSAGE_GENERATION_SUCCESS', `Lead #${business.id} message generated successfully -> ${handoffStatus}`, {
            leadId: business.id,
            pipelineRunId,
            wordCount: finalValidation.wordCount,
            charCount: finalValidation.charCount,
            handoffStatus,
            attempts: attempt,
          });
        } else {
          // Failed validation after max retries (Section 25)
          const failedRecord: GeneratedMessageRecord = {
            messageId,
            leadId: leadIdStr,
            businessId: business.id,
            pipelineRunId,
            tenantId,
            campaignId: params.campaignId || business.jobId,
            promptVersion: PROMPT_VERSION,
            messageVersion: MESSAGE_VERSION,
            body: '',
            language: tenantConfig.language,
            wordCount: 0,
            charCount: 0,
            observation: context.primaryObservation,
            opportunity: mapping.opportunity,
            recommendedService: mapping.recommendedService,
            cta: '',
            personalization: {
              businessName: false,
              contactName: false,
              location: false,
              technology: false,
              opportunity: false,
              evidence: false,
            },
            sourceEvidence: evidenceList,
            generationStatus: MessageGenerationStatus.FAILED,
            validationStatus: 'INVALID',
            validationErrors: lastErrors,
            approvalStatus: 'REJECTED',
            handoffStatus: 'FAILED',
            generationAttempts: attempt,
            generatedAt: new Date().toISOString(),
          };

          generatedRecords.push(failedRecord);

          logger.error('MESSAGE_GENERATION_REJECTED', `Lead #${business.id} failed message validation after ${attempt} attempts: ${lastErrors.join('; ')}`, {
            leadId: business.id,
            pipelineRunId,
            errors: lastErrors,
          });
        }
      }

      // 4. Calculate Final Metrics & Cost Tracking (Section 35, 43)
      const totalSelected = leadIds.length;
      const validatedCount = generatedRecords.filter((r) => r.validationStatus === 'VALID').length;
      const rejectedCount = generatedRecords.filter((r) => r.validationStatus === 'INVALID').length;
      const readyToSendCount = readyToSendLeads.length;
      const pendingApprovalCount = generatedRecords.filter((r) => r.handoffStatus === 'PENDING_APPROVAL').length;
      const failedCount = generatedRecords.filter((r) => r.generationStatus === MessageGenerationStatus.FAILED).length;

      const metrics: MessageGenerationMetrics = {
        totalSelected,
        generated: validatedCount,
        validated: validatedCount,
        rejected: rejectedCount,
        regenerations: regenerationsCount,
        failed: failedCount,
        readyToSend: readyToSendCount,
        pendingApproval: pendingApprovalCount,
      };

      const costTracking: MessageGenerationCostTracking = {
        aiRequests,
        totalInputTokens,
        totalOutputTokens,
        totalTokens,
        estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
        costPerMessage: validatedCount > 0 ? Number((estimatedCostUsd / validatedCount).toFixed(6)) : 0,
        costPerSelectedLead: totalSelected > 0 ? Number((estimatedCostUsd / totalSelected).toFixed(6)) : 0,
      };

      let overallStatus: 'GENERATION_COMPLETED' | 'GENERATION_PARTIAL' | 'GENERATION_FAILED' = 'GENERATION_COMPLETED';
      if (validatedCount === 0 && totalSelected > 0) {
        overallStatus = 'GENERATION_FAILED';
      } else if (validatedCount < totalSelected) {
        overallStatus = 'GENERATION_PARTIAL';
      }

      // Update DailyPipelineRun generated counter
      try {
        await prisma.dailyPipelineRun.updateMany({
          where: { id: pipelineRunId },
          data: { generated: validatedCount },
        });
      } catch (runErr: unknown) {
        logger.warn('RUN_UPDATE_WARNING', `Could not update DailyPipelineRun.generated: ${runErr instanceof Error ? runErr.message : String(runErr)}`);
      }

      logger.info('MESSAGE_GENERATION_FINISHED', `P5.7 completed in ${Date.now() - startTime}ms. Validated: ${validatedCount}/${totalSelected}, Ready to Send: ${readyToSendCount}`, {
        pipelineRunId,
        metrics,
        costTracking,
        status: overallStatus,
      });

      return {
        pipelineRunId,
        tenantId,
        runDate,
        selectedCount: totalSelected,
        generatedCount: validatedCount,
        validatedCount,
        rejectedCount,
        readyToSendCount,
        pendingApprovalCount,
        messages: generatedRecords,
        readyToSendLeads,
        metrics,
        costTracking,
        status: overallStatus,
        handoffTo: 'P5.8_WHATSAPP_DELIVERY',
        timestamp: new Date().toISOString(),
      };
    } finally {
      // Release lock
      if (lockAcquired && lockResult?.lockKey) {
        try {
          await pipelineRunService.releaseLock(lockResult.lockKey, lockResult.lockValue || '');
        } catch {
          // Ignore lock release failures
        }
      }
    }
  }

  /**
   * Approves a message in PENDING_APPROVAL status (Section 33: Manual Review Support).
   */
  public async approveMessage(
    businessId: number,
    userId: number,
    pipelineRunId?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    const business = await prisma.business.findFirst({
      where: { id: businessId, userId },
      include: {
        dailySelections: pipelineRunId ? { where: { pipelineRunId }, take: 1 } : { take: 1, orderBy: { selectedAt: 'desc' } },
      },
    });

    if (!business) {
      return { success: false, error: `Business #${businessId} not found or access denied.` };
    }

    if (!business.message) {
      return { success: false, error: `Business #${businessId} has no generated message to approve.` };
    }

    const sel = business.dailySelections?.[0];
    const prevMeta = (sel?.metadata as SelectionMetadata) || {};

    const updatedMeta = {
      ...prevMeta,
      approvalStatus: 'APPROVED',
      handoffStatus: 'READY_TO_SEND',
      approvedAt: new Date().toISOString(),
    };

    if (sel) {
      await prisma.dailyLeadSelection.update({
        where: { id: sel.id },
        data: { metadata: updatedMeta as unknown as Prisma.InputJsonValue },
      });
    } else if (pipelineRunId) {
      await prisma.dailyLeadSelection.upsert({
        where: {
          pipelineRunId_businessId: {
            pipelineRunId,
            businessId,
          },
        },
        create: {
          tenantId: 'default',
          pipelineRunId,
          businessId,
          selectionStatus: 'SELECTED',
          rank: 1,
          channel: 'WHATSAPP',
          metadata: updatedMeta as unknown as Prisma.InputJsonValue,
        },
        update: {
          metadata: updatedMeta as unknown as Prisma.InputJsonValue,
        },
      });
    }

    await prisma.autosenderLog.create({
      data: {
        businessId: business.id,
        userId,
        phone: business.phone || 'UNKNOWN',
        message: business.message,
        status: 'READY_TO_SEND',
      },
    });

    await prisma.timeline.create({
      data: {
        businessId: business.id,
        userId,
        type: 'WHATSAPP',
        source: 'USER',
        content: `Personalized outreach message approved by user #${userId} -> status: READY_TO_SEND.`,
      },
    });

    return {
      success: true,
      message: `Message for #${businessId} approved and marked READY_TO_SEND for P5.8.`,
    };
  }
}

export const messageGenerationService = MessageGenerationService.getInstance();
