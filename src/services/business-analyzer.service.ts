import { prisma } from '@/lib/prisma';
import { analyzeWebsite } from './playwright-analyzer.service';
import { analyzeReviews } from './review-analysis.service';
import { computeBusinessScore } from './scoring-engine.service';

export interface FullAnalysisResult {
  businessId: number;
  businessScore: number;
  seoScore: number;
  loadTime: number;
  websiteStatus: string;
  opportunity: string;
  priority: string;
  message: string;
  sentimentScore: number;
  positiveReviews: number;
  negativeReviews: number;
}

export async function runFullAnalysis(
  businessId: number,
  force = false
): Promise<FullAnalysisResult | null> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      website: true,
      rating: true,
      reviewCount: true,
      lastAnalyzedAt: true,
    },
  });

  if (!business) return null;

  // Skip if already analyzed within last 24 hours (unless force)
  if (!force && business.lastAnalyzedAt) {
    const hoursSince =
      (Date.now() - business.lastAnalyzedAt.getTime()) / 1000 / 3600;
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
          priority: existing.priority ?? 'LOW',
          message: existing.message ?? '',
          sentimentScore: existing.sentimentScore ?? 50,
          positiveReviews: existing.positiveReviews ?? 0,
          negativeReviews: existing.negativeReviews ?? 0,
        };
      }
    }
  }

  // Run analyses in parallel
  const [websiteAnalysis, reviewAnalysis] = await Promise.all([
    analyzeWebsite(business.website ?? ''),
    analyzeReviews(businessId),
  ]);

  const scoring = computeBusinessScore({
    rating: business.rating,
    reviewCount: business.reviewCount,
    websiteAnalysis,
    reviewAnalysis,
  });

  // Persist to DB
  await prisma.business.update({
    where: { id: businessId },
    data: {
      websiteStatus: websiteAnalysis.websiteStatus,
      hasSSL: websiteAnalysis.hasSSL,
      hasTitle: websiteAnalysis.hasTitle,
      hasMeta: websiteAnalysis.hasMeta,
      seoScore: websiteAnalysis.seoScore,
      loadTime: websiteAnalysis.loadTime,
      sentimentScore: reviewAnalysis.sentimentScore,
      positiveReviews: reviewAnalysis.positiveReviews,
      negativeReviews: reviewAnalysis.negativeReviews,
      businessScore: scoring.businessScore,
      opportunity: scoring.opportunity,
      priority: scoring.priority,
      message: scoring.message,
      lastAnalyzedAt: new Date(),
    },
  });

  return {
    businessId,
    businessScore: scoring.businessScore,
    seoScore: websiteAnalysis.seoScore,
    loadTime: websiteAnalysis.loadTime,
    websiteStatus: websiteAnalysis.websiteStatus,
    opportunity: scoring.opportunity,
    priority: scoring.priority,
    message: scoring.message,
    sentimentScore: reviewAnalysis.sentimentScore,
    positiveReviews: reviewAnalysis.positiveReviews,
    negativeReviews: reviewAnalysis.negativeReviews,
  };
}
