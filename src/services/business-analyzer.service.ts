import { prisma } from '@/lib/prisma';
import { analyzeMultiPage, MultiPageAnalysisResult } from './multi-page-analyzer.service';
import { analyzeReviews } from './review-analysis.service';
import { computeBusinessScore, BAScoringResult } from './scoring-engine.service';

export interface FullAnalysisResult extends BAScoringResult {
  businessId: number;
  seoScore: number;
  loadTime: number;
  websiteStatus: string;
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
}

export async function runFullAnalysis(
  businessId: number,
  force = false
): Promise<FullAnalysisResult | null> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      status: true,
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
        },
      });
      if (existing) {
        return {
          businessId,
          businessScore: existing.businessScore ?? 0,
          seoScore: existing.seoScore ?? 0,
          loadTime: existing.loadTime ?? 0,
          websiteStatus: existing.websiteStatus ?? 'INACTIVE',
          opportunity: existing.opportunity ?? '',
          priority: (existing.priority as any) ?? 'LOW',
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
  const primaryStatus = homePage?.seoScore > 0 ? 'ACTIVE' : 'INACTIVE';

  const scoring = computeBusinessScore({
    rating: business.rating,
    reviewCount: business.reviewCount,
    category: business.category,
    websiteAnalysis: {
      websiteStatus: primaryStatus,
      seoScore: websiteAnalysis.avgSEOScore,
      loadTime: homePage?.loadTime || 0,
    },
    reviewAnalysis,
  });

  // Prepare data update object
  const dataToUpdate: any = {
    websiteStatus: primaryStatus,
    seoScore: websiteAnalysis.avgSEOScore,
    loadTime: homePage?.loadTime || 0,
    sentimentScore: reviewAnalysis.sentimentScore,
    positiveReviews: reviewAnalysis.positiveReviews,
    negativeReviews: reviewAnalysis.negativeReviews,
    businessScore: scoring.businessScore,
    opportunity: scoring.opportunity,
    priority: scoring.priority,
    message: scoring.message,
    isHotLead: scoring.isHotLead,
    leadReason: scoring.leadReason,
    websiteScreenshot: homePage?.screenshotPath,
    screenshotDesktop: homePage?.screenshotPath, // Fallback or primary
    language: websiteAnalysis.language,
    techStack: websiteAnalysis.techStack,
    lastAnalyzedAt: new Date(),
  };

  // ✅ Auto-upgrade status to LEAD if it's a hot lead and currently just POTENTIAL
  if (scoring.isHotLead && business.status === 'POTENTIAL') {
    dataToUpdate.status = 'LEAD';
    dataToUpdate.leadStatus = 'NEW';
    dataToUpdate.leadConvertedAt = new Date();
    console.log(`[Analysis] Business #${businessId} is a hot lead! Upgraded status to LEAD.`);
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
    sentimentScore: reviewAnalysis.sentimentScore,
    positiveReviews: reviewAnalysis.positiveReviews,
    negativeReviews: reviewAnalysis.negativeReviews,
    totalPagesAnalyzed: websiteAnalysis.totalPagesAnalyzed,
    websiteScreenshot: homePage?.screenshotPath,
    language: websiteAnalysis.language,
    techStack: websiteAnalysis.techStack,
  };
}
