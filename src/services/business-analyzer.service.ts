import { prisma } from '@/lib/prisma';
import { analyzeMultiPage } from './multi-page-analyzer.service';
import { analyzeReviews } from './review-analysis.service';
import { computeBusinessScore, BAScoringResult } from './scoring-engine.service';
import { qualifyLead, checkOutreachReadiness } from './lead-qualification.service';
import { logger } from '@/lib/logger';

export interface FullAnalysisResult extends BAScoringResult {
  businessId: number;
  seoScore: number;
  loadTime: number;
  websiteStatus: string;
  hasSSL?: boolean | null;
  hasTitle?: boolean | null;
  hasMeta?: boolean | null;
  h1Count?: number | null;
  sentimentScore: number;
  positiveReviews: number;
  negativeReviews: number;
  websiteScreenshot?: string | null;
  screenshotDesktop?: string | null;
  screenshotTablet?: string | null;
  screenshotMobile?: string | null;
  language?: string | null;
  techStack?: string | null;
  totalPagesAnalyzed: number;
  pipelineStage?: string;
}

export async function runFullAnalysis(
  businessId: number,
  force = false
): Promise<FullAnalysisResult | null> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      userId: true,
      name: true,
      phone: true,
      email: true,
      status: true,
      pipelineStage: true,
      website: true,
      rating: true,
      reviewCount: true,
      category: true,
      lastAnalyzedAt: true,
      websiteScreenshot: true,
      screenshotDesktop: true,
      screenshotTablet: true,
      screenshotMobile: true,
    },
  });

  if (!business) return null;

  // Skip if already analyzed within last 24 hours (unless force)
  if (!force && business.lastAnalyzedAt) {
    const hoursSince = (Date.now() - business.lastAnalyzedAt.getTime()) / 1000 / 3600;
    if (hoursSince < 24) {
      const existing = await prisma.business.findUnique({
        where: { id: businessId },
        select: {
          businessScore: true,
          seoScore: true,
          loadTime: true,
          websiteStatus: true,
          hasSSL: true,
          hasTitle: true,
          hasMeta: true,
          h1Count: true,
          opportunity: true,
          priority: true,
          message: true,
          sentimentScore: true,
          positiveReviews: true,
          negativeReviews: true,
          isHotLead: true,
          leadReason: true,
          status: true,
          leadStatus: true,
          websiteScreenshot: true,
          screenshotDesktop: true,
          screenshotTablet: true,
          screenshotMobile: true,
          language: true,
          techStack: true,
        },
      });
      if (existing) {
        return {
          businessId,
          businessScore: existing.businessScore ?? 0,
          seoScore: existing.seoScore ?? 0,
          loadTime: existing.loadTime ?? 0,
          websiteStatus: existing.websiteStatus ?? 'INACTIVE',
          hasSSL: existing.hasSSL,
          hasTitle: existing.hasTitle,
          hasMeta: existing.hasMeta,
          h1Count: existing.h1Count,
          opportunity: existing.opportunity ?? '',
          priority: (existing.priority as 'LOW' | 'MEDIUM' | 'HIGH') ?? 'LOW',
          message: existing.message ?? '',
          sentimentScore: existing.sentimentScore ?? 50,
          positiveReviews: existing.positiveReviews ?? 0,
          negativeReviews: existing.negativeReviews ?? 0,
          isHotLead: existing.isHotLead ?? false,
          leadReason: existing.leadReason ?? '',
          websiteScreenshot: existing.websiteScreenshot,
          screenshotDesktop: existing.screenshotDesktop,
          screenshotTablet: existing.screenshotTablet,
          screenshotMobile: existing.screenshotMobile,
          language: existing.language,
          techStack: existing.techStack,
          totalPagesAnalyzed: 1, // Placeholder for cached results
        };
      }
    }
  }

  // --- HYBRID MULTI-PAGE ANALYSIS ---
  const [websiteAnalysis, reviewAnalysis] = await Promise.all([
    analyzeMultiPage(business.website ?? '', businessId),
    analyzeReviews(businessId),
  ]);

  const homePage = websiteAnalysis.pages[0];
  const primaryStatus = websiteAnalysis.primaryStatus;

  const scoring = computeBusinessScore({
    rating: business.rating,
    reviewCount: business.reviewCount,
    category: business.category,
    websiteAnalysis: {
      websiteStatus: primaryStatus,
      seoScore: websiteAnalysis.avgSEOScore,
      loadTime: homePage?.loadTime || 0,
      hasSSL: websiteAnalysis.hasSSL,
      hasTitle: websiteAnalysis.hasTitle,
      hasMeta: websiteAnalysis.hasMeta,
    },
    reviewAnalysis,
  });

  // Prepare data update object
  const dataToUpdate: Record<string, unknown> = {
    websiteStatus: primaryStatus,
    seoScore: websiteAnalysis.avgSEOScore,
    loadTime: homePage?.loadTime || 0,
    hasSSL: websiteAnalysis.hasSSL,
    hasTitle: websiteAnalysis.hasTitle,
    hasMeta: websiteAnalysis.hasMeta,
    h1Count: websiteAnalysis.h1Count,
    sentimentScore: reviewAnalysis.sentimentScore,
    positiveReviews: reviewAnalysis.positiveReviews,
    negativeReviews: reviewAnalysis.negativeReviews,
    businessScore: scoring.businessScore,
    opportunity: scoring.opportunity,
    priority: scoring.priority,
    message: scoring.message,
    isHotLead: scoring.isHotLead,
    leadReason: scoring.leadReason,
    websiteScreenshot: homePage?.screenshotPath || websiteAnalysis.screenshotDesktop,
    screenshotDesktop: websiteAnalysis.screenshotDesktop || homePage?.screenshotPath,
    screenshotTablet: websiteAnalysis.screenshotTablet,
    screenshotMobile: websiteAnalysis.screenshotMobile,
    language: websiteAnalysis.language,
    techStack: websiteAnalysis.techStack,
    lastAnalyzedAt: new Date(),
  };

  // ✅ Run formal qualification and outreach readiness determination
  const qualification = qualifyLead({
    id: business.id,
    name: business.name,
    phone: business.phone,
    email: business.email,
    website: business.website,
    websiteStatus: primaryStatus,
    seoScore: websiteAnalysis.avgSEOScore,
    loadTime: homePage?.loadTime || 0,
    rating: business.rating,
    reviewCount: business.reviewCount,
    category: business.category,
    techStack: websiteAnalysis.techStack,
    businessScore: scoring.businessScore,
    opportunity: scoring.opportunity,
    priority: scoring.priority,
    isHotLead: scoring.isHotLead,
    lastAnalyzedAt: new Date(),
    pipelineStage: 'ENRICHED',
    websiteIssues: websiteAnalysis.evidence.map((e) => e.issue),
  });

  const readiness = checkOutreachReadiness({
    id: business.id,
    name: business.name,
    phone: business.phone,
    email: business.email,
    opportunity: scoring.opportunity,
    message: scoring.message,
    pipelineStage: qualification.suggestedStage,
    userId: business.userId,
    isHotLead: scoring.isHotLead,
    businessScore: scoring.businessScore,
  });

  let determinedStage: 'BUSINESS' | 'ENRICHED' | 'QUALIFIED' | 'OUTREACH_READY' = 'ENRICHED';
  if (readiness.isReady) {
    determinedStage = 'OUTREACH_READY';
  } else if (qualification.isQualified) {
    determinedStage = 'QUALIFIED';
  }

  dataToUpdate.pipelineStage = determinedStage;
  dataToUpdate.leadReason = qualification.leadReason;

  // Log Tech Detection Event
  if (websiteAnalysis.techStack) {
    logger.info('TECH_DETECTION_COMPLETED', `Technology stack identified for Business #${businessId} (${business.name})`, {
      businessId,
      userId: business.userId,
      techStack: websiteAnalysis.techStack,
    });
  }

  // Log Qualification Event
  if (qualification.isQualified) {
    logger.info('LEAD_QUALIFIED', `Business #${businessId} (${business.name}) qualified with score ${scoring.businessScore}`, {
      businessId,
      userId: business.userId,
      score: scoring.businessScore,
      priority: scoring.priority,
      opportunity: scoring.opportunity,
    });
  } else {
    logger.info('LEAD_REJECTED', `Business #${businessId} (${business.name}) did not meet qualification threshold`, {
      businessId,
      userId: business.userId,
      score: scoring.businessScore,
      reason: qualification.leadReason,
    });
  }

  // Log Pitch Synthesis Event
  if (scoring.message) {
    logger.info('MESSAGE_GENERATED', `Personalized outreach pitch synthesized for Business #${businessId}`, {
      businessId,
      userId: business.userId,
      opportunity: scoring.opportunity,
    });
  }

  // Log Outreach Ready Event
  if (determinedStage === 'OUTREACH_READY') {
    logger.info('OUTREACH_READY', `Business #${businessId} (${business.name}) is fully Outreach Ready`, {
      businessId,
      userId: business.userId,
      priority: scoring.priority,
      score: scoring.businessScore,
    });
  }

  // Auto-upgrade status to LEAD if qualified or outreach-ready
  if ((determinedStage === 'QUALIFIED' || determinedStage === 'OUTREACH_READY' || scoring.isHotLead) && business.status === 'POTENTIAL') {
    dataToUpdate.status = 'LEAD';
    dataToUpdate.leadStatus = determinedStage === 'OUTREACH_READY' ? 'OUTREACH_READY' : 'QUALIFIED';
    dataToUpdate.leadConvertedAt = new Date();
  }

  // Persist to DB
  await prisma.business.update({
    where: { id: businessId },
    data: dataToUpdate,
  });


  return {
    ...scoring,
    businessId,
    seoScore: websiteAnalysis.avgSEOScore,
    loadTime: homePage?.loadTime || 0,
    websiteStatus: primaryStatus,
    hasSSL: websiteAnalysis.hasSSL,
    hasTitle: websiteAnalysis.hasTitle,
    hasMeta: websiteAnalysis.hasMeta,
    h1Count: websiteAnalysis.h1Count,
    sentimentScore: reviewAnalysis.sentimentScore,
    positiveReviews: reviewAnalysis.positiveReviews,
    negativeReviews: reviewAnalysis.negativeReviews,
    totalPagesAnalyzed: websiteAnalysis.totalPagesAnalyzed,
    websiteScreenshot: homePage?.screenshotPath || websiteAnalysis.screenshotDesktop,
    screenshotDesktop: websiteAnalysis.screenshotDesktop || homePage?.screenshotPath,
    screenshotTablet: websiteAnalysis.screenshotTablet,
    screenshotMobile: websiteAnalysis.screenshotMobile,
    language: websiteAnalysis.language,
    techStack: websiteAnalysis.techStack,
    pipelineStage: determinedStage,
  };
}
