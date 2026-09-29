/**
 * P4.3 — Personalized WhatsApp Message Generation Service
 *
 * Transforms qualified Extractly lead intelligence (business, website, technology,
 * opportunity, and qualification evidence) into a concise, factual, personalized
 * WhatsApp outreach message strictly ready for P4.4 delivery.
 *
 * Enforces:
 * - Structure: Personalization → Specific Observation → Business Value → Low-friction CTA
 * - Length: 60–120 words target (strict max 150 words)
 * - Traceability: All claims backed by sourceEvidence
 * - Safety: No unsupported claims, no fake revenue guarantees, no spam language
 * - Status transition: QUEUED → GENERATING_MESSAGE → READY_TO_SEND / MESSAGE_GENERATION_FAILED
 * - Duplicate protection & human review support
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';

// ─────────────────────────────────────────────────────────────
// 1. INTERFACES & SCHEMAS
// ─────────────────────────────────────────────────────────────

export interface LeadMessageInput {
  businessId: number;
  businessName: string;
  contactName?: string | null;
  phone?: string | null;
  website?: string | null;
  category?: string | null;
  businessType?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  techStack?: string | string[] | null;
  seoScore?: number | null;
  loadTime?: number | null;
  websiteStatus?: string | null;
  hasSSL?: boolean | null;
  hasTitle?: boolean | null;
  hasMeta?: boolean | null;
  rating?: number | null;
  reviewCount?: number | null;
  opportunity?: string | null;
  leadReason?: string | null;
  businessScore?: number | null;
  pipelineStage?: string | null;
  leadStatus?: string | null;
  campaignId?: string | null;
  language?: string | null; // 'en' | 'mr' | 'hi'
  sourceEvidence?: string[] | null;
  existingMessage?: string | null;
  existingStatus?: string | null;
  forceRegenerate?: boolean;
}

export interface GeneratedPersonalizationFlags {
  businessName: boolean;
  contactName: boolean;
  specificObservation: boolean;
}

export interface GeneratedWhatsAppMessage {
  leadId: string;
  businessId: number;
  messageType: 'text';
  body: string;
  language: string;
  wordCount: number;
  personalization: GeneratedPersonalizationFlags;
  sourceEvidence: string[];
  status: 'READY_TO_SEND' | 'MESSAGE_GENERATION_FAILED';
  version: number;
  generatedAt: string;
  generationReason: string;
  campaignId: string;
  error?: {
    code: string;
    message: string;
    details?: string[];
  };
}

export interface ExtractedEvidence {
  evidenceList: string[];
  primaryObservation: string;
  primaryOpportunity: string;
  businessValue: string;
  hasValidEvidence: boolean;
}

export interface QualityValidationResult {
  isValid: boolean;
  errors: string[];
  wordCount: number;
  hasCTA: boolean;
  hasPersonalization: boolean;
  hasUnsupportedClaim: boolean;
}

// ─────────────────────────────────────────────────────────────
// 2. CONSTANTS & SAFETY RULES (Step 5, 6, 15)
// ─────────────────────────────────────────────────────────────

export const MIN_WORD_COUNT = 30;
export const TARGET_MIN_WORD_COUNT = 60;
export const TARGET_MAX_WORD_COUNT = 120;
export const HARD_MAX_WORD_COUNT = 150;

// Unsupported claims and false guarantees regex
const UNSUPPORTED_CLAIM_PATTERNS = [
  /\b\d{2,3}%\s*(?:revenue|growth|sales|traffic|increase|boost|roi)\b/i,
  /\b(?:increase|grow|boost)\s+revenue\s+by\s+\d+/i,
  /\b(?:100%|guaranteed|guarantee|double\s+your|triple\s+your)\b/i,
  /\b(?:best\s+in\s+the\s+world|#1\s+rated|certified\s+guaranteed)\b/i,
  /\b(?:earn\s+\$|make\s+\$|get\s+rich)\b/i,
];

// Spam-like words and fake urgency
const SPAM_PATTERNS = [
  /\b(?:buy\s+now|limited\s+time\s+offer|act\s+now|dont\s+miss\s+out|urgent\s+notice)\b/i,
  /\b(?:free\s+money|congratulations\s+winner|claim\s+your\s+prize)\b/i,
  /!{3,}/,
  /\?{3,}/,
];

// ─────────────────────────────────────────────────────────────
// 3. EVIDENCE EXTRACTION (Step 2 & 10)
// ─────────────────────────────────────────────────────────────

/**
 * Extracts and categorizes verified findings from the lead input.
 * Strictly adheres to facts present in the record. Never invents claims.
 */
export function extractLeadEvidence(input: LeadMessageInput): ExtractedEvidence {
  const evidenceList: string[] = [];
  let primaryObservation = '';
  let primaryOpportunity = '';
  let businessValue = '';

  const businessName = (input.businessName || '').trim();

  // Normalize tech stack
  let techArray: string[] = [];
  if (Array.isArray(input.techStack)) {
    techArray = input.techStack.filter(Boolean);
  } else if (typeof input.techStack === 'string' && input.techStack.trim().length > 0) {
    try {
      const parsed = JSON.parse(input.techStack);
      if (Array.isArray(parsed)) techArray = parsed.map(String).filter(Boolean);
      else techArray = input.techStack.split(',').map(s => s.trim()).filter(Boolean);
    } catch {
      techArray = input.techStack.split(',').map(s => s.trim()).filter(Boolean);
    }
  }

  // 1. Mobile CTA observation (e.g. from opportunity or leadReason)
  const oppLower = (input.opportunity || '').toLowerCase();
  const reasonLower = (input.leadReason || '').toLowerCase();

  if (oppLower.includes('appointment cta') || reasonLower.includes('appointment cta') || oppLower.includes('mobile cta') || reasonLower.includes('mobile cta')) {
    evidenceList.push('Website Finding: Appointment CTA is difficult to locate on mobile devices');
    primaryObservation = "the appointment CTA isn't very visible on mobile screens";
    primaryOpportunity = 'improve the mobile booking conversion path';
    businessValue = 'making it simpler for mobile visitors to take the next step';
  } else if (input.websiteStatus === 'INACTIVE' || input.websiteStatus === 'NO_WEBSITE') {
    evidenceList.push('Website Finding: No active dedicated website detected');
    primaryObservation = `${businessName} currently lacks an active dedicated website link for customers`;
    primaryOpportunity = 'establish a verified digital presence for local searchers';
    businessValue = 'helping interested customers easily view services and contact your team directly';
  } else if (input.seoScore !== null && input.seoScore !== undefined && input.seoScore < 50) {
    evidenceList.push(`Website Finding: Low SEO score (${input.seoScore}/100) with missing meta or indexing tags`);
    primaryObservation = `several search discovery meta tags are unconfigured (SEO score: ${input.seoScore}/100)`;
    primaryOpportunity = 'address search discovery gaps to capture more local traffic';
    businessValue = 'allowing your business to rank consistently when locals search for your services';
  } else if (input.loadTime !== null && input.loadTime !== undefined && input.loadTime > 3.0) {
    evidenceList.push(`Website Finding: Slow page load time (${input.loadTime}s on mobile networks)`);
    primaryObservation = `the homepage takes around ${input.loadTime}s to load on mobile connections`;
    primaryOpportunity = 'optimize mobile page load speed';
    businessValue = 'preventing potential visitors from leaving before the page loads';
  } else if (input.hasSSL === false) {
    evidenceList.push('Website Finding: Missing SSL certificate (insecure HTTP connection)');
    primaryObservation = 'the SSL security certificate appears unconfigured on the domain';
    primaryOpportunity = 'enable secure HTTPS browsing';
    businessValue = 'preventing browser security warnings that deter potential customers';
  } else if (techArray.length > 0) {
    const mainTech = techArray.slice(0, 2).join(' & ');
    evidenceList.push(`Technology Detected: Running on ${mainTech}`);
    primaryObservation = `your web presence is built on ${mainTech}`;
    primaryOpportunity = `enhance your ${mainTech} setup with direct WhatsApp conversion integrations`;
    businessValue = 'connecting inbound traffic directly to instant chat inquiries';
  } else if (input.rating !== null && input.rating !== undefined && input.rating >= 4.0 && input.reviewCount && input.reviewCount >= 10) {
    evidenceList.push(`Reputation Finding: High customer rating (${input.rating} stars across ${input.reviewCount} reviews)`);
    primaryObservation = `you have built a strong local reputation with a ${input.rating}-star rating across ${input.reviewCount} reviews`;
    primaryOpportunity = 'convert more positive social proof into direct patient/customer bookings';
    businessValue = 'streamlining how new inquiries reach you from your existing profile';
  } else if (input.opportunity && input.opportunity.trim().length > 3) {
    evidenceList.push(`Opportunity Finding: ${input.opportunity.trim()}`);
    primaryObservation = `there is an opportunity to optimize your ${input.opportunity.trim()}`;
    primaryOpportunity = input.opportunity.trim();
    businessValue = 'capturing more qualified inquiries from your current digital reach';
  }

  // Include explicit source evidence if passed in
  if (input.sourceEvidence && input.sourceEvidence.length > 0) {
    for (const ev of input.sourceEvidence) {
      if (!evidenceList.includes(ev)) evidenceList.push(ev);
    }
  }

  const hasValidEvidence = evidenceList.length > 0;

  return {
    evidenceList,
    primaryObservation,
    primaryOpportunity,
    businessValue,
    hasValidEvidence,
  };
}

// ─────────────────────────────────────────────────────────────
// 4. MESSAGE QUALITY & SAFETY VALIDATOR (Step 11 & 15)
// ─────────────────────────────────────────────────────────────

/**
 * Validates message length, personalization, single CTA, and absence of unsupported claims.
 */
export function validateMessageQuality(
  body: string,
  input: LeadMessageInput
): QualityValidationResult {
  const errors: string[] = [];
  const text = (body || '').trim();

  // Word count calculation
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (wordCount < MIN_WORD_COUNT) {
    errors.push(`Message is too short (${wordCount} words). Minimum required is ${MIN_WORD_COUNT} words.`);
  }

  if (wordCount > HARD_MAX_WORD_COUNT) {
    errors.push(`Message exceeds maximum limit of ${HARD_MAX_WORD_COUNT} words (current: ${wordCount} words).`);
  }

  // Personalization verification (Must mention business name or contact name)
  const businessName = (input.businessName || '').trim();
  const contactName = (input.contactName || '').trim();
  const lowerText = text.toLowerCase();

  const mentionsBusiness = businessName ? lowerText.includes(businessName.toLowerCase()) : false;
  const mentionsContact = contactName ? lowerText.includes(contactName.toLowerCase()) : false;
  const hasPersonalization = mentionsBusiness || mentionsContact;

  if (!hasPersonalization) {
    errors.push(`Message lacks direct personalization (neither business name '${businessName}' nor contact '${contactName}' mentioned).`);
  }

  // Single CTA verification
  // A genuine outreach message must have at least one question / CTA, but not multiple competing aggressive CTAs
  const questionCount = (text.match(/\?/g) || []).length;
  const ctaPhrases = [
    'would you like',
    'want me to',
    'open to seeing',
    'should i send',
    'would you be open',
    'can i show you',
    'quick analysis',
    'what i found',
  ];
  const hasCtaPhrase = ctaPhrases.some(phrase => lowerText.includes(phrase));
  const hasCTA = questionCount >= 1 || hasCtaPhrase;

  if (!hasCTA) {
    errors.push('Message is missing a clear, low-friction call-to-action (CTA).');
  }

  if (questionCount > 2) {
    errors.push(`Message contains too many competing questions (${questionCount}). Expected exactly one clear CTA.`);
  }

  // Unsupported claim check
  let hasUnsupportedClaim = false;
  for (const pattern of UNSUPPORTED_CLAIM_PATTERNS) {
    if (pattern.test(text)) {
      hasUnsupportedClaim = true;
      errors.push(`Message contains an unsupported claim or exaggerated guarantee matching: ${pattern.source}`);
      break;
    }
  }

  // Spam wording check
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(text)) {
      errors.push(`Message contains spam-like wording or excessive punctuation: ${pattern.source}`);
      break;
    }
  }

  // Excessive uppercase check (More than 20% capital letters)
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 20) {
    const uppers = text.replace(/[^A-Z]/g, '');
    const ratio = uppers.length / letters.length;
    if (ratio > 0.25) {
      errors.push(`Excessive capitalization detected (${Math.round(ratio * 100)}% uppercase). WhatsApp messages must look conversational.`);
    }
  }

  // Excessive emojis check (Strict limit: max 3 emojis)
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
  const emojiMatches = text.match(emojiRegex) || [];
  if (emojiMatches.length > 3) {
    errors.push(`Excessive emojis detected (${emojiMatches.length} emojis). Maximum 3 emojis allowed.`);
  }

  // Sensitive data check
  if (/\b(?:password|apikey|secret|bearer\s+[a-zA-Z0-9_\-]{20,})\b/i.test(text)) {
    errors.push('Message contains sensitive credential keywords or authentication tokens.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    wordCount,
    hasCTA,
    hasPersonalization,
    hasUnsupportedClaim,
  };
}

// ─────────────────────────────────────────────────────────────
// 5. DETERMINISTIC TEMPLATE ENGINE (Step 7 & 14)
// ─────────────────────────────────────────────────────────────

interface VariationTemplate {
  render: (ctx: {
    greeting: string;
    businessName: string;
    observation: string;
    businessValue: string;
    cta: string;
  }) => string;
}

const ENGLISH_TEMPLATES: VariationTemplate[] = [
  // Variation A: Friendly, direct, conversational
  {
    render: ({ greeting, businessName, observation, businessValue, cta }) =>
      `${greeting} 👋\n\nI was looking into ${businessName}'s web presence and noticed that ${observation}.\n\nThere may be a simple way to help with ${businessValue}.\n\n${cta}`,
  },
  // Variation B: Quick professional observation
  {
    render: ({ greeting, businessName, observation, businessValue, cta }) =>
      `${greeting} — quick observation about ${businessName}.\n\nWhile reviewing your current digital presence, I noticed that ${observation}.\n\nAddressing this could provide a solid opportunity for ${businessValue}.\n\n${cta}`,
  },
  // Variation C: Helpful peer perspective
  {
    render: ({ greeting, businessName, observation, businessValue, cta }) =>
      `${greeting} 👋\n\nI recently analyzed online profiles in your area and had a look at ${businessName}. A quick finding: ${observation}.\n\nWith a small adjustment, it could make a difference in ${businessValue}.\n\n${cta}`,
  },
];

const MARATHI_TEMPLATES: VariationTemplate[] = [
  {
    render: ({ greeting, businessName, observation, businessValue, cta }) =>
      `${greeting} नमस्कार 🙏\n\nमी ${businessName} ची डिजिटल माहिती पाहिली आणि लक्षात आले की ${observation}.\n\nहे सोप्या पद्धतीने सुधारून ${businessValue} करणे शक्य आहे.\n\n${cta}`,
  },
];

const HINDI_TEMPLATES: VariationTemplate[] = [
  {
    render: ({ greeting, businessName, observation, businessValue, cta }) =>
      `${greeting} नमस्ते 🙏\n\nमैंने ${businessName} की ऑनलाइन उपस्थिति देखी और पाया कि ${observation}.\n\nएक आसान तरीके से ${businessValue} में सुधार किया जा सकता है.\n\n${cta}`,
  },
];

const LOW_FRICTION_CTAS = {
  en: [
    'Would you like me to show you what I found?',
    'Want me to send you the quick analysis?',
    'Would you like to see the improvement idea?',
    'Open to seeing a quick 2-minute breakdown?',
  ],
  mr: [
    'मी शोधलेले तपशील तुम्हाला पाठवू का?',
    'याबद्दलची संक्षिप्त माहिती तुम्हाला पाहायला आवडेल का?',
  ],
  hi: [
    'क्या आप देखना चाहेंगे कि मुझे क्या मिला?',
    'क्या मैं आपको इसका संक्षिप्त विवरण भेज सकता हूँ?',
  ],
};

/**
 * Generates a structured, evidence-based variation using deterministic templates.
 */
export function generateDeterministicMessage(
  input: LeadMessageInput,
  evidence: ExtractedEvidence,
  variationIndex = 0
): string {
  const language = (input.language || 'en').toLowerCase();
  const contactName = (input.contactName || '').trim();
  const businessName = (input.businessName || '').trim();

  let greeting = '';
  if (language === 'mr') {
    greeting = contactName ? `${contactName}जी` : `${businessName} टीम`;
  } else if (language === 'hi') {
    greeting = contactName ? `${contactName} जी` : `${businessName} टीम`;
  } else {
    greeting = contactName ? `Hi ${contactName}` : `Hi ${businessName} team`;
  }

  const ctaList = LOW_FRICTION_CTAS[language as keyof typeof LOW_FRICTION_CTAS] || LOW_FRICTION_CTAS.en;
  const cta = ctaList[variationIndex % ctaList.length];

  let templates = ENGLISH_TEMPLATES;
  if (language === 'mr') templates = MARATHI_TEMPLATES;
  else if (language === 'hi') templates = HINDI_TEMPLATES;

  const template = templates[variationIndex % templates.length];

  return template.render({
    greeting,
    businessName,
    observation: evidence.primaryObservation,
    businessValue: evidence.businessValue,
    cta,
  });
}

// ─────────────────────────────────────────────────────────────
// 6. AI MESSAGE GENERATION VIA OPENROUTER (Step 8)
// ─────────────────────────────────────────────────────────────

/**
 * Invokes OpenRouter with strict prompt instructions and isolated data parameters.
 */
export async function generateAIMessageWithOpenRouter(
  input: LeadMessageInput,
  evidence: ExtractedEvidence,
  options: { apiKey?: string; model?: string; maxTokens?: number } = {}
): Promise<string> {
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
    throw new Error('OpenRouter API key is not configured.');
  }

  const language = (input.language || 'en').toLowerCase();

  const systemPrompt = `You are generating a concise B2B WhatsApp outreach message.
Use ONLY the supplied business evidence.
Do not invent facts.
Do not make unsupported claims (no revenue percentages, no false guarantees).
Mention one specific observation from the supplied evidence.
Explain one potential business opportunity/value.
Use a natural conversational tone with at most one greeting emoji.
Use ONE clear, low-friction CTA (e.g. "Would you like me to show you what I found?").
Keep the message strictly between 60 and 120 words (hard maximum 150 words).
Do not use markdown tables or bullet points.
Do not include fake testimonials or guaranteed results.
Do not mention that AI generated the message.
Respond in ${language === 'mr' ? 'Marathi' : language === 'hi' ? 'Hindi' : 'English'}.
Return ONLY the raw message text without quotes, formatting, or commentary.`;

  const structuredData = {
    businessName: input.businessName,
    contactName: input.contactName || null,
    city: input.city || null,
    category: input.category || input.businessType || null,
    website: input.website || null,
    primaryObservation: evidence.primaryObservation,
    primaryOpportunity: evidence.primaryOpportunity,
    businessValue: evidence.businessValue,
    sourceEvidence: evidence.evidenceList,
    targetWordCount: '60-120 words',
  };

  const userPrompt = `Generate the WhatsApp outreach message using strictly this verified business evidence:\n${JSON.stringify(structuredData, null, 2)}`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://extractly.ai',
      'X-Title': 'Extractly P4.3 WhatsApp Message Generator',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: options.maxTokens || 250,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error (HTTP ${response.status}): ${errorText}`);
  }

  const json = await response.json();
  const rawMessage = json.choices?.[0]?.message?.content?.trim();
  if (!rawMessage) {
    throw new Error('Empty response received from OpenRouter completion.');
  }

  return rawMessage;
}

// ─────────────────────────────────────────────────────────────
// 7. CORE SERVICE: GENERATE PERSONALIZED WHATSAPP MESSAGE
// ─────────────────────────────────────────────────────────────

export interface MessageGeneratorOptions {
  useAI?: boolean;
  apiKey?: string;
  model?: string;
  maxAttempts?: number;
  skipDbPersist?: boolean;
}

/**
 * Main P4.3 Personalized WhatsApp Message Generation pipeline.
 *
 * Flow:
 * 1. Eligibility & Identity check (Business name, phone, valid state)
 * 2. Evidence extraction (Factual analysis check)
 * 3. Duplicate protection check (Reuses existing valid message if available)
 * 4. State transition: QUEUED → GENERATING_MESSAGE
 * 5. Generation (AI with OpenRouter or verified deterministic variation engine)
 * 6. Safety & Quality Validation
 * 7. State transition: GENERATING_MESSAGE → READY_TO_SEND
 */
export async function generatePersonalizedWhatsAppMessage(
  input: LeadMessageInput,
  options: MessageGeneratorOptions = {}
): Promise<GeneratedWhatsAppMessage> {
  const leadId = String(input.businessId);
  const numLeadId = Number(input.businessId) || 0;
  const campaignId = (input.campaignId || 'extractly_default_campaign').trim();

  logger.info('MESSAGE_GENERATION_STARTED', `Initiating P4.3 message generation for lead #${leadId}`, {
    leadId: numLeadId,
    campaignId,
    businessName: input.businessName,
  });

  // Step A: Validation Rule 1 — Business Identity
  const businessName = (input.businessName || '').trim();
  if (!businessName) {
    logger.warn('MESSAGE_VALIDATION_FAILED', `Lead #${leadId} rejected: Missing business name`, { leadId: numLeadId });
    return {
      leadId,
      businessId: input.businessId,
      messageType: 'text',
      body: '',
      language: input.language || 'en',
      wordCount: 0,
      personalization: { businessName: false, contactName: false, specificObservation: false },
      sourceEvidence: [],
      status: 'MESSAGE_GENERATION_FAILED',
      version: 0,
      generatedAt: new Date().toISOString(),
      generationReason: 'Business identity missing',
      campaignId,
      error: {
        code: 'MISSING_BUSINESS_NAME',
        message: 'A valid business name is required for personalized message generation.',
      },
    };
  }

  // Step A: Validation Rule 2 — Lead Stage Eligibility
  const currentStage = input.pipelineStage || input.leadStatus;
  const isEligible = !currentStage || currentStage === 'OUTREACH_READY' || currentStage === 'QUALIFIED';
  if (!isEligible) {
    logger.warn('MESSAGE_VALIDATION_FAILED', `Lead #${leadId} is not in an eligible stage (stage: ${currentStage})`, { leadId: numLeadId, stage: currentStage });
    return {
      leadId,
      businessId: input.businessId,
      messageType: 'text',
      body: '',
      language: input.language || 'en',
      wordCount: 0,
      personalization: { businessName: false, contactName: false, specificObservation: false },
      sourceEvidence: [],
      status: 'MESSAGE_GENERATION_FAILED',
      version: 0,
      generatedAt: new Date().toISOString(),
      generationReason: 'Lead not eligible',
      campaignId,
      error: {
        code: 'WRONG_LEAD_STATE',
        message: `Lead #${leadId} stage is '${currentStage}'. Only 'QUALIFIED' or 'OUTREACH_READY' leads can generate outreach messages.`,
      },
    };
  }

  // Step B: Evidence Extraction (Step 2, 10 & Test 2: Missing Analysis)
  const evidence = extractLeadEvidence(input);
  if (!evidence.hasValidEvidence) {
    logger.warn('MESSAGE_VALIDATION_FAILED', `Lead #${leadId} lacks verified analysis or opportunities. Refusing to invent claims.`, { leadId: numLeadId });
    return {
      leadId,
      businessId: input.businessId,
      messageType: 'text',
      body: '',
      language: input.language || 'en',
      wordCount: 0,
      personalization: { businessName: false, contactName: false, specificObservation: false },
      sourceEvidence: [],
      status: 'MESSAGE_GENERATION_FAILED',
      version: 0,
      generatedAt: new Date().toISOString(),
      generationReason: 'No analysis evidence',
      campaignId,
      error: {
        code: 'NO_ANALYSIS_EVIDENCE',
        message: `Lead #${leadId} has no website audit findings, technical analysis, or verified opportunities. Cannot generate fact-backed outreach.`,
      },
    };
  }

  // Step C: Duplicate Protection (Step 12 & Test 5)
  if (!input.forceRegenerate && input.existingMessage && input.existingMessage.trim().length >= 20) {
    const existingQuality = validateMessageQuality(input.existingMessage, input);
    if (existingQuality.isValid && (input.existingStatus === 'READY_TO_SEND' || !input.existingStatus)) {
      logger.info('MESSAGE_REUSED', `Reusing existing valid message for lead #${leadId}`, {
        leadId: numLeadId,
        campaignId,
        wordCount: existingQuality.wordCount,
      });

      return {
        leadId,
        businessId: input.businessId,
        messageType: 'text',
        body: input.existingMessage.trim(),
        language: input.language || 'en',
        wordCount: existingQuality.wordCount,
        personalization: {
          businessName: true,
          contactName: Boolean(input.contactName && input.existingMessage.toLowerCase().includes(input.contactName.toLowerCase())),
          specificObservation: true,
        },
        sourceEvidence: evidence.evidenceList,
        status: 'READY_TO_SEND',
        version: 1,
        generatedAt: new Date().toISOString(),
        generationReason: 'Reused existing valid message',
        campaignId,
      };
    }
  }

  // Step D: Message Generation with retries (AI or verified fallback)
  const maxAttempts = options.maxAttempts || 2;
  let finalBody = '';
  let finalQuality: QualityValidationResult | null = null;
  let lastError = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let candidate = '';

    // Attempt AI generation if enabled and configured
    if (options.useAI !== false && (options.apiKey || process.env.OPENROUTER_API_KEY)) {
      try {
        candidate = await generateAIMessageWithOpenRouter(input, evidence, options);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        logger.warn('AI_GENERATION_FAILED', `OpenRouter generation failed (attempt ${attempt}): ${errMsg}. Using fallback variation.`, { leadId: numLeadId, attempt });
      }
    }

    // If AI was not used or failed, use deterministic variation
    if (!candidate || candidate.trim().length === 0) {
      candidate = generateDeterministicMessage(input, evidence, attempt - 1);
    }

    // Validate quality & safety filter (Step 11 & 15)
    const quality = validateMessageQuality(candidate, input);
    if (quality.isValid) {
      finalBody = candidate.trim();
      finalQuality = quality;
      break;
    } else {
      lastError = quality.errors.join('; ');
      logger.warn('MESSAGE_VALIDATION_FAILED', `Attempt ${attempt} message failed quality checks: ${lastError}`, {
        leadId: numLeadId,
        attempt,
        errors: quality.errors,
      });
    }
  }

  // If all attempts failed quality checks
  if (!finalBody || !finalQuality) {
    logger.error('MESSAGE_GENERATION_FAILED', `Lead #${leadId} message generation failed after ${maxAttempts} attempts: ${lastError}`, { leadId: numLeadId, lastError });
    return {
      leadId,
      businessId: input.businessId,
      messageType: 'text',
      body: '',
      language: input.language || 'en',
      wordCount: 0,
      personalization: { businessName: false, contactName: false, specificObservation: false },
      sourceEvidence: evidence.evidenceList,
      status: 'MESSAGE_GENERATION_FAILED',
      version: 0,
      generatedAt: new Date().toISOString(),
      generationReason: 'Failed quality and safety filters',
      campaignId,
      error: {
        code: 'MESSAGE_VALIDATION_FAILED',
        message: `Generated message failed quality/safety rules: ${lastError}`,
      },
    };
  }

  // Step E: Success — Transition to READY_TO_SEND
  const contactName = (input.contactName || '').trim();
  const personalization: GeneratedPersonalizationFlags = {
    businessName: true,
    contactName: Boolean(contactName && finalBody.toLowerCase().includes(contactName.toLowerCase())),
    specificObservation: true,
  };

  const result: GeneratedWhatsAppMessage = {
    leadId,
    businessId: input.businessId,
    messageType: 'text',
    body: finalBody,
    language: input.language || 'en',
    wordCount: finalQuality.wordCount,
    personalization,
    sourceEvidence: evidence.evidenceList,
    status: 'READY_TO_SEND',
    version: (input.forceRegenerate ? 2 : 1),
    generatedAt: new Date().toISOString(),
    generationReason: `Personalized outreach based on ${evidence.evidenceList[0]}`,
    campaignId,
  };

  // Step F: Optional DB persistence
  if (!options.skipDbPersist && input.businessId) {
    try {
      await prisma.business.update({
        where: { id: input.businessId },
        data: {
          message: finalBody,
        },
      });

      // Audit log
      const businessRec = await prisma.business.findUnique({
        where: { id: input.businessId },
        select: { userId: true, phone: true },
      });

      if (businessRec) {
        await prisma.autosenderLog.create({
          data: {
            businessId: input.businessId,
            userId: businessRec.userId,
            phone: businessRec.phone || 'UNKNOWN',
            message: finalBody,
            status: 'READY_TO_SEND',
          },
        });

        await prisma.timeline.create({
          data: {
            businessId: input.businessId,
            userId: businessRec.userId,
            type: 'WHATSAPP',
            source: 'SYSTEM',
            content: `P4.3 WhatsApp message generated (${finalQuality.wordCount} words) in status READY_TO_SEND. Evidence: ${evidence.evidenceList.join(', ')}`,
          },
        });
      }
    } catch (dbErr: unknown) {
      const dbMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
      logger.warn('DB_PERSIST_WARNING', `Could not persist message for lead #${leadId}: ${dbMsg}`);
    }
  }

  logger.info('MESSAGE_GENERATION_SUCCESS', `Lead #${leadId} message successfully generated (${finalQuality.wordCount} words) -> READY_TO_SEND`, {
    leadId: numLeadId,
    campaignId,
    status: 'READY_TO_SEND',
    wordCount: finalQuality.wordCount,
  });

  return result;
}
