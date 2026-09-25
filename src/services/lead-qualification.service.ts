import { prisma } from '@/lib/prisma';
import { generateAIMessage, BusinessContext } from './autosender.service';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';

export type PipelineStage = 'BUSINESS' | 'ENRICHED' | 'QUALIFIED' | 'OUTREACH_READY';

export interface CampaignCriteria {
  minRating?: number | null;
  maxRating?: number | null;
  minReviews?: number | null;
  onlyWithWebsite?: boolean;
  onlyHotLeads?: boolean;
  businessType?: string | null;
  location?: string | null;
}

export interface QualificationEvidence {
  hasContact: boolean;
  contactChannels: ('phone' | 'email')[];
  phoneFormatted?: string | null;
  email?: string | null;
  digitalPresenceStatus: string;
  websiteOpportunity?: string;
  seoScore?: number | null;
  reputationStatus: string;
  rating?: number | null;
  reviewCount?: number | null;
  techFindings?: string[];
  categoryMatch?: string | null;
  primaryOpportunity: string;
  identifiedIssues: string[];
}

export interface QualificationResult {
  isQualified: boolean;
  suggestedStage: PipelineStage;
  score: number;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  isHotLead: boolean;
  opportunity: string;
  leadReason: string;
  reasons: string[];
  evidence: QualificationEvidence;
  explanation: string;
}

export interface OutreachReadinessChecks {
  hasIdentity: boolean;
  hasContact: boolean;
  isQualified: boolean;
  hasOpportunity: boolean;
  hasPersonalizedMessage: boolean;
  hasAccountAssociation: boolean;
}

export interface OutreachReadinessResult {
  isReady: boolean;
  stage: PipelineStage;
  checks: OutreachReadinessChecks;
  missingRequirements: string[];
  summary: string;
}

// ─────────────────────────────────────────────────────────────
// 1. STATE TRANSITION RULES (Step 8)
// ─────────────────────────────────────────────────────────────
export const ALLOWED_STAGE_TRANSITIONS: Record<PipelineStage, PipelineStage[]> = {
  BUSINESS: ['ENRICHED'],
  ENRICHED: ['QUALIFIED', 'BUSINESS'],
  QUALIFIED: ['OUTREACH_READY', 'ENRICHED'],
  OUTREACH_READY: ['QUALIFIED', 'ENRICHED'],
};

export function canTransitionPipeline(
  currentStage: PipelineStage,
  targetStage: PipelineStage
): { allowed: boolean; reason?: string } {
  if (currentStage === targetStage) {
    return { allowed: true };
  }

  const allowedNext = ALLOWED_STAGE_TRANSITIONS[currentStage] || [];
  if (!allowedNext.includes(targetStage)) {
    return {
      allowed: false,
      reason: `Invalid state transition: Cannot move directly from '${currentStage}' to '${targetStage}'. Allowed targets are: [${allowedNext.join(', ')}]`,
    };
  }

  return { allowed: true };
}

// ─────────────────────────────────────────────────────────────
// 2. QUALIFICATION ENGINE (Step 4)
// ─────────────────────────────────────────────────────────────
export function qualifyLead(
  business: {
    id?: number;
    name: string;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
    websiteStatus?: string | null;
    seoScore?: number | null;
    loadTime?: number | null;
    rating?: number | null;
    reviewCount?: number | null;
    category?: string | null;
    techStack?: string | null;
    businessScore?: number | null;
    opportunity?: string | null;
    priority?: string | null;
    isHotLead?: boolean | null;
    lastAnalyzedAt?: Date | string | null;
    pipelineStage?: string | null;
    websiteIssues?: string[] | null;
  },
  criteria?: CampaignCriteria
): QualificationResult {
  const issues: string[] = [];
  const reasons: string[] = [];
  let score = business.businessScore ?? 0;

  // Integrate concrete website analysis issues if provided
  if (business.websiteIssues && business.websiteIssues.length > 0) {
    for (const wIssue of business.websiteIssues) {
      if (!issues.includes(wIssue)) {
        issues.push(wIssue);
      }
    }
  }

  // 1. Contact Validation
  const hasPhone = !!(business.phone && business.phone.trim().length >= 7);
  const hasEmail = !!(business.email && business.email.includes('@'));
  const hasContact = hasPhone || hasEmail;
  const contactChannels: ('phone' | 'email')[] = [];
  if (hasPhone) contactChannels.push('phone');
  if (hasEmail) contactChannels.push('email');

  let normalizedPhone: string | null = null;
  if (hasPhone) {
    try {
      normalizedPhone = normalizePhoneNumberSync(business.phone!);
    } catch {
      normalizedPhone = business.phone ?? null;
    }
  }

  // 2. Technical and Digital Presence Evidence
  const hasNoWebsite = !business.website || business.websiteStatus === 'INACTIVE' || business.websiteStatus === 'ERROR';
  let digitalPresenceStatus = 'Active Website';
  let websiteOpportunity = 'Optimized';

  if (hasNoWebsite) {
    digitalPresenceStatus = 'No active website';
    websiteOpportunity = 'Needs high-converting web presence';
    issues.push('Missing/Inactive Website');
    reasons.push('Lacks active digital website footprint');
    if (!business.businessScore) score += 30;
  } else if ((business.seoScore ?? 100) < 50) {
    digitalPresenceStatus = `Low SEO (${business.seoScore ?? 0}/100)`;
    websiteOpportunity = 'SEO and technical optimization required';
    issues.push(`Sub-50 SEO Score (${business.seoScore ?? 0})`);
    reasons.push(`Technical SEO deficit (Score: ${business.seoScore}/100)`);
    if (!business.businessScore) score += 20;
  }

  // 3. Reputation & Social Proof
  let reputationStatus = 'Healthy';
  const rating = business.rating ?? null;
  const reviewCount = business.reviewCount ?? null;

  if (rating !== null && rating < 3.8) {
    reputationStatus = `Low Rating (${rating}★)`;
    issues.push(`Low Rating (${rating})`);
    reasons.push(`Customer rating of ${rating} indicates immediate reputation management opportunity`);
    if (!business.businessScore) score += 30;
  }

  if (reviewCount !== null && reviewCount < 50) {
    issues.push(`Low Reviews (${reviewCount})`);
    reasons.push(`Under 50 reviews (${reviewCount}) limits organic conversion proof`);
    if (!business.businessScore) score += 20;
  }

  // 4. Category Potential
  const highValueCategories = ['clinic', 'salon', 'gym', 'restaurant', 'real estate', 'cafe', 'dental', 'beauty', 'spa', 'fitness'];
  const categoryMatch = highValueCategories.find(c => business.category?.toLowerCase().includes(c));
  if (categoryMatch) {
    reasons.push(`High conversion yield vertical: '${business.category}'`);
    if (!business.businessScore) score += 20;
  }

  // 5. Tech Stack Insights
  const techFindings: string[] = [];
  if (business.techStack) {
    try {
      const parsed = JSON.parse(business.techStack);
      if (Array.isArray(parsed)) {
        parsed.slice(0, 3).forEach((t: unknown) => {
          if (typeof t === 'string') techFindings.push(t);
          else if (typeof t === 'object' && t !== null && 'name' in t) {
            techFindings.push(String((t as { name: unknown }).name));
          }
        });
      }
    } catch {
      techFindings.push(business.techStack.substring(0, 40));
    }
  }

  // 6. Campaign Criteria Filtering (if provided)
  let meetsCampaign = true;
  if (criteria) {
    if (criteria.minRating !== null && criteria.minRating !== undefined && rating !== null && rating < criteria.minRating) {
      meetsCampaign = false;
      issues.push(`Rating below campaign min of ${criteria.minRating}`);
    }
    if (criteria.maxRating !== null && criteria.maxRating !== undefined && rating !== null && rating > criteria.maxRating) {
      meetsCampaign = false;
      issues.push(`Rating exceeds campaign max of ${criteria.maxRating}`);
    }
    if (criteria.minReviews !== null && criteria.minReviews !== undefined && reviewCount !== null && reviewCount < criteria.minReviews) {
      meetsCampaign = false;
      issues.push(`Reviews below campaign min of ${criteria.minReviews}`);
    }
    if (criteria.onlyWithWebsite && hasNoWebsite) {
      meetsCampaign = false;
      issues.push(`Campaign requires active website`);
    }
    if (criteria.onlyHotLeads && !business.isHotLead && score < 70) {
      meetsCampaign = false;
      issues.push(`Campaign restricted to hot leads`);
    }
  }

  // Final Qualification Logic
  // A lead is qualified if:
  // 1. It has contact information (can be reached)
  // 2. Has at least one actionable opportunity (hasNoWebsite, low SEO, low rating/reviews, category match, or score >= 40)
  // 3. Meets active campaign criteria
  // 4. Has been enriched (or has analysis data)
  const hasOpportunity = issues.length > 0 || (business.opportunity && business.opportunity.length > 0);
  const isEnriched = !!(business.lastAnalyzedAt || business.websiteStatus || business.seoScore !== null || business.businessScore !== null);
  
  const isQualified = Boolean(meetsCampaign && hasContact && (score >= 40 || hasOpportunity));

  // Determine priority
  let priority: 'HIGH' | 'MEDIUM' | 'LOW' = (business.priority as 'HIGH' | 'MEDIUM' | 'LOW') || 'LOW';
  if (score >= 70 || business.isHotLead || (issues.length >= 2 && hasContact)) {
    priority = 'HIGH';
  } else if (score >= 40 || issues.length >= 1) {
    priority = 'MEDIUM';
  }

  const isHotLead = priority === 'HIGH' && hasContact;

  const primaryOpportunity = business.opportunity || (issues.length > 0 ? issues.slice(0, 2).join(' & ') : 'General Growth Optimization');
  const leadReason = reasons.length > 0 ? reasons.join(' + ') : 'General B2B Outreach Target';

  const explanation = isQualified
    ? `Qualified: Meets targeting criteria with ${issues.length} identified opportunities (${primaryOpportunity}), verified contact channel (${contactChannels.join(', ')}), and score ${score}/100.`
    : `Not Qualified: ${!hasContact ? 'Missing valid phone/email contact' : !meetsCampaign ? 'Fails campaign criteria' : 'Insufficient business opportunity evidence'}.`;

  const suggestedStage: PipelineStage = isQualified ? 'QUALIFIED' : isEnriched ? 'ENRICHED' : 'BUSINESS';

  return {
    isQualified,
    suggestedStage,
    score: Math.min(100, Math.max(0, score)),
    priority,
    isHotLead,
    opportunity: primaryOpportunity,
    leadReason,
    reasons,
    evidence: {
      hasContact,
      contactChannels,
      phoneFormatted: normalizedPhone,
      email: business.email || null,
      digitalPresenceStatus,
      websiteOpportunity,
      seoScore: business.seoScore ?? null,
      reputationStatus,
      rating,
      reviewCount,
      techFindings,
      categoryMatch: categoryMatch || null,
      primaryOpportunity,
      identifiedIssues: issues,
    },
    explanation,
  };
}

// ─────────────────────────────────────────────────────────────
// 3. OUTREACH READINESS CHECK (Step 5)
// ─────────────────────────────────────────────────────────────
export function checkOutreachReadiness(business: {
  id?: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  opportunity?: string | null;
  message?: string | null;
  pipelineStage?: string | null;
  leadStatus?: string | null;
  userId?: number;
  isHotLead?: boolean | null;
  businessScore?: number | null;
}): OutreachReadinessResult {
  const missingRequirements: string[] = [];

  // Check 1: Business Identity
  const hasIdentity = !!(business.id && business.name && business.name.trim().length > 0);
  if (!hasIdentity) missingRequirements.push('Valid business identity with name');

  // Check 2: Reachable Contact
  const hasPhone = !!(business.phone && business.phone.trim().length >= 7);
  const hasEmail = !!(business.email && business.email.includes('@'));
  const hasContact = hasPhone || hasEmail;
  if (!hasContact) missingRequirements.push('Direct contact number or email');

  // Check 3: Qualification Passed
  // Lead must have been qualified (either pipelineStage === 'QUALIFIED' or passes qualification check)
  const isFormallyQualified = business.pipelineStage === 'QUALIFIED' || business.pipelineStage === 'OUTREACH_READY' || business.leadStatus === 'QUALIFIED';
  const hasScore = (business.businessScore ?? 0) >= 30 || business.isHotLead === true;
  const isQualified = isFormallyQualified || hasScore;
  if (!isQualified) missingRequirements.push('Passed lead qualification criteria');

  // Check 4: Concrete Opportunity Reason
  const hasOpportunity = !!(business.opportunity && business.opportunity.trim().length > 3);
  if (!hasOpportunity) missingRequirements.push('Documented opportunity/pain-point reason');

  // Check 5: Personalized Message
  const hasPersonalizedMessage = !!(business.message && business.message.trim().length >= 20);
  if (!hasPersonalizedMessage) missingRequirements.push('Personalized outreach message');

  // Check 6: Account/Campaign Association
  const hasAccountAssociation = !!business.userId;
  if (!hasAccountAssociation) missingRequirements.push('Assigned account/user association');

  const checks: OutreachReadinessChecks = {
    hasIdentity,
    hasContact,
    isQualified,
    hasOpportunity,
    hasPersonalizedMessage,
    hasAccountAssociation,
  };

  const isReady = hasIdentity && hasContact && isQualified && hasOpportunity && hasPersonalizedMessage && hasAccountAssociation;

  const stage: PipelineStage = isReady
    ? 'OUTREACH_READY'
    : isQualified
    ? 'QUALIFIED'
    : business.pipelineStage === 'ENRICHED'
    ? 'ENRICHED'
    : 'BUSINESS';

  const summary = isReady
    ? 'Outreach-Ready: Lead is qualified with verified contact, business evidence, and personalized pitch prepared for future outreach.'
    : `Not Ready for Outreach: Missing ${missingRequirements.join(', ')}.`;

  return {
    isReady,
    stage,
    checks,
    missingRequirements,
    summary,
  };
}

// ─────────────────────────────────────────────────────────────
// 4. PERSONALIZED MESSAGE GENERATION (Step 6)
// ─────────────────────────────────────────────────────────────
export async function generatePersonalizedOutreachMessage(
  business: {
    name: string;
    city?: string | null;
    category?: string | null;
    website?: string | null;
    rating?: number | null;
    reviewCount?: number | null;
    seoScore?: number | null;
    opportunity?: string | null;
    techStack?: string | null;
    demoUrl?: string | null;
    businessType?: string | null;
  },
  options: { useAI?: boolean; template?: string | null } = { useAI: false }
): Promise<string> {
  const name = business.name || 'Business Owner';
  const city = business.city ? ` in ${business.city}` : '';
  const opportunity = business.opportunity || 'digital performance improvement';
  const hasWebsite = !!business.website && !business.website.toLowerCase().includes('inactive');

  // If AI requested and API key is present
  if (options.useAI && process.env.OPENROUTER_API_KEY) {
    try {
      const context: BusinessContext = {
        name: business.name,
        category: business.category,
        city: business.city,
        website: business.website,
        rating: business.rating,
        reviewCount: business.reviewCount,
        seoScore: business.seoScore,
        opportunity: business.opportunity,
        demoUrl: business.demoUrl,
        businessType: business.businessType || business.category,
      };
      const aiMessage = await generateAIMessage(context, options.template);
      if (aiMessage && aiMessage.trim().length > 20) {
        return aiMessage.trim();
      }
    } catch (e) {
      console.warn('[LeadQualification] AI message generation failed, falling back to evidence-based template:', e);
    }
  }

  // Deterministic, evidence-based fallback
  if (!hasWebsite) {
    return `Hi ${name}! We noticed your local business${city} has a strong reputation with ${business.reviewCount || 'many'} customer reviews, but lacks an active, dedicated website. We help ${business.category || 'local businesses'} launch high-converting digital storefronts in just 48 hours. Would you be open to seeing a quick 3-minute concept demo?`;
  }

  const seoMention = business.seoScore && business.seoScore < 50
    ? ` Our technical audit flagged an SEO score of ${business.seoScore}/100 with immediate fixable gaps.`
    : '';

  return `Hi ${name}! We completed a technical analysis of your online presence${city} and identified a specific opportunity for ${opportunity}.${seoMention} With targeted optimizations, we can help you capture more inbound inquiries directly from search. Would you be open to reviewing the audit brief this week?`;
}

// ─────────────────────────────────────────────────────────────
// 5. DATABASE TRANSITION & PROMOTION SERVICE (Step 8 & 10)
// ─────────────────────────────────────────────────────────────
export async function processAndPromoteLead(
  businessId: number,
  userId: number,
  options: {
    targetStage?: PipelineStage;
    campaignCriteria?: CampaignCriteria;
    generateMessageIfMissing?: boolean;
    useAIForMessage?: boolean;
    force?: boolean;
  } = {}
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    throw new Error(`Business with ID ${businessId} not found.`);
  }

  if (business.userId !== userId) {
    throw new Error(`Unauthorized: Business does not belong to user #${userId}`);
  }

  // 1. Run Qualification
  const qualification = qualifyLead(business, options.campaignCriteria);

  // 2. Ensure message exists if lead is qualified or target is OUTREACH_READY
  let message = business.message;
  if (
    (!message || message.trim().length < 20 || options.generateMessageIfMissing) &&
    (qualification.isQualified || options.targetStage === 'OUTREACH_READY')
  ) {
    message = await generatePersonalizedOutreachMessage(
      {
        ...business,
        opportunity: qualification.opportunity,
      },
      { useAI: options.useAIForMessage }
    );
  }

  // 3. Check Outreach Readiness with the current or updated data
  const readiness = checkOutreachReadiness({
    ...business,
    opportunity: qualification.opportunity,
    message,
    pipelineStage: qualification.suggestedStage,
    businessScore: qualification.score,
    isHotLead: qualification.isHotLead,
  });

  // 4. Determine final stage based on rules
  let finalStage: PipelineStage = business.pipelineStage as PipelineStage;

  if (options.targetStage) {
    // If specific target stage requested, validate allowed transition
    const transitionCheck = canTransitionPipeline(business.pipelineStage as PipelineStage, options.targetStage);
    if (!options.force && !transitionCheck.allowed) {
      throw new Error(transitionCheck.reason);
    }

    if (options.targetStage === 'OUTREACH_READY' && !readiness.isReady) {
      throw new Error(`Cannot transition to OUTREACH_READY: Missing requirements: ${readiness.missingRequirements.join(', ')}`);
    }

    if (options.targetStage === 'QUALIFIED' && !qualification.isQualified && !options.force) {
      throw new Error(`Cannot transition to QUALIFIED: ${qualification.explanation}`);
    }

    finalStage = options.targetStage;
  } else {
    // Automatic progressive determination
    if (readiness.isReady) {
      finalStage = 'OUTREACH_READY';
    } else if (qualification.isQualified) {
      finalStage = 'QUALIFIED';
    } else if (business.lastAnalyzedAt) {
      finalStage = 'ENRICHED';
    } else {
      finalStage = 'BUSINESS';
    }
  }

  // 5. Prepare database update
  const dataToUpdate: Record<string, unknown> = {
    pipelineStage: finalStage,
    opportunity: qualification.opportunity,
    leadReason: qualification.leadReason,
    businessScore: qualification.score,
    priority: qualification.priority,
    isHotLead: qualification.isHotLead,
    message: message || business.message,
  };

  if (finalStage === 'QUALIFIED' || finalStage === 'OUTREACH_READY') {
    dataToUpdate.status = 'LEAD';
    if (!business.leadConvertedAt) {
      dataToUpdate.leadConvertedAt = new Date();
    }
    dataToUpdate.leadStatus = finalStage === 'OUTREACH_READY' ? 'OUTREACH_READY' : 'QUALIFIED';
  }

  // Execute in transaction with audit timeline
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.business.update({
      where: { id: businessId },
      data: dataToUpdate,
    });

    if (finalStage !== business.pipelineStage) {
      await tx.timeline.create({
        data: {
          businessId,
          userId,
          type: 'LEAD_CONVERSION',
          source: 'SYSTEM',
          content: `Pipeline Stage transitioned: ${business.pipelineStage} ➔ ${finalStage}. ${qualification.explanation}`,
        },
      });
    }

    return res;
  });

  return {
    business: updated,
    qualification,
    readiness,
    previousStage: business.pipelineStage,
    currentStage: finalStage,
  };
}
