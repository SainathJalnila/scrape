/**
 * Opportunity Intent Qualification Service
 *
 * Implements deterministic rules to distinguish genuine commercial project requests
 * from general discussion, tutorials, and developer self-promotion.
 *
 * Rules:
 * - Detects explicit purchasing/hiring intent verbs.
 * - Disqualifies tutorials, blog posts, and freelancer self-pitches.
 * - Rejects corporate headcount job posts if profile strictly seeks project briefs.
 * - Extracts budget ONLY if explicitly provided in source text or fields.
 * - Records all matched signals, trigger keywords, and rejection reasons.
 */

import {
  ActiveIntentRules,
  IntentEvidence,
  OpportunityCategory,
  OpportunityCategoryEnum,
} from '@/contracts/opportunity-contract';

export interface IntentEvaluationInput {
  title: string;
  sourceText: string;
  category: OpportunityCategory;
  profileCategory: OpportunityCategory;
  sourceProvidedBudget?: string | null;
  rules?: ActiveIntentRules;
}

// Positive project intent triggers and weights
const PROJECT_INTENT_TRIGGERS: Array<{ phrase: string | RegExp; label: string; weight: number }> = [
  { phrase: /\blooking for (?:a )?(?:senior )?(?:[a-z0-9/+-]+ )*developers?\b/i, label: 'looking for developer', weight: 0.35 },
  { phrase: /\bneeds? (?:an? )?(?:experienced )?(?:senior )?(?:[a-z0-9/+-]+ )*developers?\b/i, label: 'need a developer', weight: 0.35 },
  { phrase: /\bseeking (?:an? )?(?:experienced )?(?:senior )?(?:[a-z0-9/+-]+ )*developers?\b/i, label: 'seeking a developer', weight: 0.35 },
  { phrase: /\b(?:looking for|seeking|need) an? agency\b/i, label: 'seeking an agency', weight: 0.35 },
  { phrase: /\bhire (?:a )?(?:developer|freelancer|contractor|agency)\b/i, label: 'hire a developer', weight: 0.35 },
  { phrase: /\bbuild our website\b/i, label: 'build our website', weight: 0.3 },
  { phrase: /\bbuild (?:an? )?(?:cross-platform )?(?:mobile )?app\b/i, label: 'build an app', weight: 0.3 },
  { phrase: /\bbuild (?:our |an? )?(?:internal )?(?:crm|dashboard|platform|service|system|storefront)\b/i, label: 'build our platform', weight: 0.3 },
  { phrase: /\bcreate (?:our |an? )?(?:internal )?(?:crm|dashboard|platform|service|system|storefront)\b/i, label: 'create system', weight: 0.3 },
  { phrase: /\brebuild our\b/i, label: 'rebuild our', weight: 0.3 },
  { phrase: /\bredesign our website\b/i, label: 'redesign our website', weight: 0.3 },
  { phrase: /\be-?commerce redesign\b/i, label: 'e-commerce redesign', weight: 0.3 },
  { phrase: /\bpaid project\b/i, label: 'paid project', weight: 0.3 },
  { phrase: /\brequest for proposal\b/i, label: 'request for proposal', weight: 0.35 },
  { phrase: /\brfp\b/i, label: 'rfp', weight: 0.3 },
  { phrase: /\bcontract project\b/i, label: 'contract project', weight: 0.3 },
  { phrase: /\bfixed price\b/i, label: 'fixed price', weight: 0.2 },
  { phrase: /\bsend proposal\b/i, label: 'send proposal', weight: 0.25 },
  { phrase: /\bsend portfolio\b/i, label: 'send portfolio', weight: 0.2 },
  { phrase: /\bhourly rate\b/i, label: 'hourly rate', weight: 0.2 },
  { phrase: /\bbudget is\b/i, label: 'budget is', weight: 0.25 },
];

// Positive job vacancy triggers (Developer jobs: MERN, React, Node.js, TypeScript, Next.js, Full Stack)
const JOB_INTENT_TRIGGERS: Array<{ phrase: string | RegExp; label: string; weight: number }> = [
  { phrase: /\b(?:we(?:'re| are)? )?hiring\b/i, label: 'we are hiring', weight: 0.35 },
  { phrase: /\bjoin our (?:engineering |dev |core )?team\b/i, label: 'join our team', weight: 0.35 },
  { phrase: /\bopen (?:role|position|vacancy)s?\b/i, label: 'open role', weight: 0.35 },
  { phrase: /\bjob opening\b/i, label: 'job opening', weight: 0.35 },
  { phrase: /\b(?:react|next\.?js|node\.?js|mern|typescript|full[\s-]stack) developers?\b/i, label: 'developer role', weight: 0.4 },
  { phrase: /\bfrontend (?:developer|engineer)\b/i, label: 'frontend engineer', weight: 0.35 },
  { phrase: /\bbackend (?:developer|engineer)\b/i, label: 'backend engineer', weight: 0.35 },
  { phrase: /\bfull[\s-]stack (?:developer|engineer)\b/i, label: 'full-stack engineer', weight: 0.4 },
  { phrase: /\bsoftware engineer\b/i, label: 'software engineer', weight: 0.3 },
  { phrase: /\blooking for (?:a )?(?:senior |lead |staff )?developers?\b/i, label: 'looking for developer', weight: 0.35 },
  { phrase: /\bapply (?:at|to|via|here)\b/i, label: 'apply instructions', weight: 0.25 },
  { phrase: /\bsend (?:your )?(?:resume|cv|portfolio)\b/i, label: 'send resume', weight: 0.3 },
  { phrase: /\bcompetitive salary\b/i, label: 'competitive salary', weight: 0.25 },
  { phrase: /\bwho is hiring\b/i, label: 'who is hiring thread', weight: 0.35 },
  { phrase: /\bannual salary\b/i, label: 'annual salary', weight: 0.25 },
  { phrase: /\bbase \+\s*equity\b/i, label: 'base plus equity', weight: 0.25 },
];

// Negative triggers indicating discussion, tutorial, self-promotion, or career advice
const NEGATIVE_INTENT_TRIGGERS: Array<{ phrase: string | RegExp; label: string; reason: string }> = [
  { phrase: /\btutorial\b/i, label: 'tutorial', reason: 'Content identified as an educational tutorial.' },
  { phrase: /\bcase study\b/i, label: 'case study', reason: 'Content identified as a case study or discussion.' },
  { phrase: /\bwhy we switched\b/i, label: 'why we switched', reason: 'Content identified as an opinion blog post.' },
  { phrase: /\bin this article\b/i, label: 'in this article', reason: 'Content identified as an article.' },
  { phrase: /\bhire me\b/i, label: 'hire me', reason: 'Developer self-promotion / offering own services.' },
  { phrase: /\bavailable for hire\b/i, label: 'available for hire', reason: 'Developer advertising own availability.' },
  { phrase: /\bmy portfolio\b/i, label: 'my portfolio', reason: 'Individual portfolio showcase.' },
  { phrase: /\bopen for work\b/i, label: 'open for work', reason: 'Candidate job-seeking announcement.' },
  { phrase: /\bno hiring\b/i, label: 'no hiring', reason: 'Source explicitly states no active hiring or roles.' },
  { phrase: /\binterview tips\b/i, label: 'interview tips', reason: 'Generic career advice or interview preparation tips.' },
  { phrase: /\bresume tips\b/i, label: 'resume tips', reason: 'Generic career advice or resume tips.' },
  { phrase: /\bhow to pass\b/i, label: 'interview advice', reason: 'Generic interview preparation advice.' },
  { phrase: /\bsalary negotiation\b/i, label: 'salary negotiation', reason: 'Career discussion regarding salary negotiation.' },
  { phrase: /\bwhy i quit\b/i, label: 'personal story', reason: 'Personal essay regarding career transitions.' },
];

// Corporate job post signals (irrelevant when seeking commercial project requests)
const CORPORATE_JOB_SIGNALS = [
  /\b401\(?k\)?\b/i,
  /\bhealth insurance\b/i,
  /\bdental insurance\b/i,
  /\bvision insurance\b/i,
  /\bpaid time off\b/i,
  /\bpto\b/i,
  /\bannual salary\b/i,
  /\bfull-time employee\b/i,
  /\bw-?2\b/i,
];

// Budget extraction regex: looks for explicit currencies and digits
const BUDGET_REGEX =
  /(?:budget(?:\s+is|\s*:\s*)?|\$|€|£|₹|usd|inr|eur|gbp)\s*(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{2,7})(?:\s*(?:k|usd|inr|eur|gbp|fixed|hourly))?/i;

export class OpportunityIntentQualificationService {
  /**
   * Qualifies whether an opportunity text represents genuine project or hiring intent
   */
  public evaluateIntent(input: IntentEvaluationInput): IntentEvidence {
    const combinedText = `${input.title} ${input.sourceText}`.toLowerCase();
    const matchedTriggers: string[] = [];
    const matchedNegativeKeywords: string[] = [];
    let score = 0.2; // Base score
    let isQualified = true;
    let disqualificationReason: string | null = null;

    const isJobProfile =
      input.profileCategory === OpportunityCategoryEnum.JOB_POSTING ||
      input.profileCategory === OpportunityCategoryEnum.PUBLIC_HIRING_POST;
    const isJobRecord =
      input.category === OpportunityCategoryEnum.JOB_POSTING ||
      input.category === OpportunityCategoryEnum.PUBLIC_HIRING_POST;

    // 1. Check Profile Category Alignment
    if (input.profileCategory === OpportunityCategoryEnum.PROJECT_REQUEST && !input.category.includes('PROJECT')) {
      return {
        score: 0.0,
        matchedTriggers: [],
        matchedNegativeKeywords: ['CATEGORY_MISMATCH'],
        isQualified: false,
        disqualificationReason: `Profile accepts ${input.profileCategory}, but source record is ${input.category}.`,
      };
    }

    if (isJobProfile && !isJobRecord) {
      return {
        score: 0.0,
        matchedTriggers: [],
        matchedNegativeKeywords: ['CATEGORY_MISMATCH'],
        isQualified: false,
        disqualificationReason: `Profile accepts ${input.profileCategory}, but source record is ${input.category}.`,
      };
    }

    // 2. Check Corporate Job Indicators only if seeking commercial project briefs
    if (input.profileCategory === OpportunityCategoryEnum.PROJECT_REQUEST) {
      for (const signal of CORPORATE_JOB_SIGNALS) {
        const matches = signal instanceof RegExp ? signal.test(combinedText) : combinedText.includes(signal);
        if (matches) {
          const label = signal instanceof RegExp ? signal.source : signal;
          matchedNegativeKeywords.push(label);
          return {
            score: 0.1,
            matchedTriggers: [],
            matchedNegativeKeywords,
            isQualified: false,
            disqualificationReason: `Record contains corporate employment benefits ('${label}') rather than client project RFP.`,
          };
        }
      }
    }

    // 3. Check Explicit Negative Triggers
    for (const neg of NEGATIVE_INTENT_TRIGGERS) {
      const matches = neg.phrase instanceof RegExp ? neg.phrase.test(combinedText) : combinedText.includes(neg.phrase);
      if (matches) {
        matchedNegativeKeywords.push(neg.label);
        isQualified = false;
        disqualificationReason = neg.reason;
      }
    }

    // Also check custom negative keywords configured in profile rules
    if (input.rules?.negativeKeywords) {
      for (const kw of input.rules.negativeKeywords) {
        const lowerKw = kw.toLowerCase().trim();
        if (lowerKw && combinedText.includes(lowerKw)) {
          matchedNegativeKeywords.push(lowerKw);
          isQualified = false;
          disqualificationReason = `Record matched profile negative keyword '${kw}'.`;
        }
      }
    }

    // If negative signals disqualified the item, return immediately
    if (!isQualified) {
      return {
        score: 0.1,
        matchedTriggers,
        matchedNegativeKeywords,
        isQualified: false,
        disqualificationReason,
      };
    }

    // 4. Score Positive Intent Triggers based on Category
    const activeTriggers = isJobProfile ? JOB_INTENT_TRIGGERS : PROJECT_INTENT_TRIGGERS;
    for (const trig of activeTriggers) {
      const matches = trig.phrase instanceof RegExp ? trig.phrase.test(combinedText) : combinedText.includes(trig.phrase);
      if (matches) {
        matchedTriggers.push(trig.label);
        score += trig.weight;
      }
    }

    // Check required trigger keywords from profile rules if specified
    if (input.rules?.requiredTriggerKeywords && input.rules.requiredTriggerKeywords.length > 0) {
      const hasRequired = input.rules.requiredTriggerKeywords.some((req) =>
        combinedText.includes(req.toLowerCase().trim())
      );
      if (!hasRequired) {
        return {
          score: 0.3,
          matchedTriggers,
          matchedNegativeKeywords,
          isQualified: false,
          disqualificationReason: `Source text does not contain any required trigger keywords: ${input.rules.requiredTriggerKeywords.join(', ')}.`,
        };
      }
    }

    // Clamp score between 0.0 and 1.0
    score = Math.min(1.0, Math.max(0.0, Number(score.toFixed(2))));

    // 5. Evaluate Against Minimum Confidence Threshold
    const minThreshold = input.rules?.minConfidenceScore ?? 0.6;
    if (score < minThreshold) {
      return {
        score,
        matchedTriggers,
        matchedNegativeKeywords,
        isQualified: false,
        disqualificationReason: `Intent score ${score} is below configured minimum threshold of ${minThreshold}.`,
      };
    }

    // 6. Detect Explicit Budget (Zero-Guessing Rule)
    let detectedBudget: { raw: string; currency?: string; amount?: number } | undefined = undefined;

    if (input.sourceProvidedBudget && input.sourceProvidedBudget.trim()) {
      detectedBudget = { raw: input.sourceProvidedBudget.trim() };
    } else {
      const budgetMatch = combinedText.match(BUDGET_REGEX);
      if (budgetMatch) {
        detectedBudget = { raw: budgetMatch[0].trim() };
      }
    }

    // If minimum budget floor is required by profile
    if (input.rules?.minBudgetUsd && detectedBudget) {
      // Numerical check if parseable
      const digitsOnly = detectedBudget.raw.replace(/[^\d.]/g, '');
      const parsedAmount = parseFloat(digitsOnly);
      if (!isNaN(parsedAmount) && parsedAmount < input.rules.minBudgetUsd) {
        return {
          score,
          matchedTriggers,
          matchedNegativeKeywords,
          detectedBudget,
          isQualified: false,
          disqualificationReason: `Budget of ${detectedBudget.raw} is below configured minimum floor of $${input.rules.minBudgetUsd}.`,
        };
      }
    }

    return {
      score,
      matchedTriggers,
      matchedNegativeKeywords,
      detectedBudget,
      isQualified: true,
      disqualificationReason: null,
    };
  }
}

export const opportunityIntentQualificationService =
  new OpportunityIntentQualificationService();
