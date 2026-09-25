export interface BAScoringInput {
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
  websiteAnalysis: {
    websiteStatus: string;
    seoScore: number;
    loadTime: number;
    hasSSL?: boolean;
    hasTitle?: boolean;
    hasMeta?: boolean;
  };
  reviewAnalysis: {
    sentimentScore: number;
    positiveReviews: number;
    negativeReviews: number;
  };
}

export interface BAScoringResult {
  businessScore: number;
  opportunity: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  isHotLead: boolean;
  leadReason: string;
  message: string;
}

export function computeBusinessScore(input: BAScoringInput): BAScoringResult {
  const { rating = 0, reviewCount = 0, category = '', websiteAnalysis, reviewAnalysis: _reviewAnalysis } = input;
  let score = 0;
  const opportunities: string[] = [];
  const reasons: string[] = [];

  // 1. DIGITAL PRESENCE
  const hasNoWebsite = websiteAnalysis.websiteStatus !== 'ACTIVE';
  if (hasNoWebsite) {
    score += 30;
    opportunities.push("Need Website");
    reasons.push("No online presence detected");
  }

  // 2. REPUTATION
  if (rating !== null && rating < 3.5) {
    score += 30;
    opportunities.push("Reputation Improvement");
    reasons.push(`Low rating (${rating}) highlights service gaps`);
  }

  // 3. LOW REVIEWS
  if (reviewCount !== null && reviewCount < 50) {
    score += 20;
    opportunities.push("Review Growth");
    reasons.push("Limited social proof (under 50 reviews)");
  }

  // 4. SEO
  if (websiteAnalysis.seoScore < 50 && !hasNoWebsite) {
    score += 20;
    opportunities.push("SEO Needed");
    reasons.push(`Weak SEO configuration (Score: ${websiteAnalysis.seoScore})`);
  }

  // 5. ACTIVITY check
  const isActive = reviewCount !== null && reviewCount > 5;

  // 6. HIGH VALUE CATEGORY
  const highValueCategories = ["clinic", "salon", "gym", "restaurant", "real estate", "cafe", "dental", "beauty"];
  const isHighValue = highValueCategories.some(c => category?.toLowerCase().includes(c));
  if (isHighValue) {
    score += 20;
    reasons.push(`${category} is a high-yield conversion category`);
  }

  // --- FINAL DECISION ---
  let priority: BAScoringResult['priority'] = 'LOW';
  let isHotLead = false;

  const needsHelp = (hasNoWebsite || websiteAnalysis.seoScore < 50);
  const lowProof = ((rating || 0) < 4 || (reviewCount || 0) < 50);

  if (needsHelp && lowProof && isActive) {
    priority = 'HIGH';
    isHotLead = true;
  } else if ((rating || 0) < 4.2) {
    priority = 'MEDIUM';
  }

  const leadReason = reasons.length > 0 ? reasons.join(' + ') : 'General lead improvements';
  const opportunity = opportunities.length > 0 ? opportunities.slice(0, 2).join(' & ') : "General Optimization";

  // Generate Message
  const message = generateOutreachMessage({
    name: "Business Owner", // Placeholder, usually handled per lead
    opportunity,
    score: Math.min(100, score),
    hasWebsite: !hasNoWebsite
  });

  return {
    businessScore: Math.min(100, score),
    opportunity,
    priority,
    isHotLead,
    leadReason,
    message
  };
}

function generateOutreachMessage({ name: _name, opportunity, score, hasWebsite }: { name: string, opportunity: string, score: number, hasWebsite: boolean }): string {
  if (!hasWebsite) {
    return `Hi! We noticed your local business has a strong offline presence but lacks a dedicated website. In today's landscape, a professional site can dramatically increase your visibility. We'd love to help you launch a conversion-optimized hub in just days. Would you be open to a 10-minute strategy call?`;
  }

  return `Hi! We've completed a technical audit of your website and identified a significant opportunity for ${opportunity}. Your current digital performance score is ${score}/100, and with a few targeted optimizations, we can help you capture more leads from your existing traffic. Are you exploring SEO or reputation management improvements this quarter?`;
}
