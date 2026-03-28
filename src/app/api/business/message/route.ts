import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { computeBusinessScore } from '@/services/scoring-engine.service';
import { analyzeWebsite } from '@/services/playwright-analyzer.service';
import { analyzeReviews } from '@/services/review-analysis.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/business/message
// Body: { businessId: number }
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { businessId?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { businessId } = body;
  if (!businessId || typeof businessId !== 'number') {
    return NextResponse.json(
      { error: 'businessId (number) is required' },
      { status: 400 }
    );
  }

  const business = await (prisma as any).business.findFirst({
    where: { id: businessId, userId: session.id },
    select: {
      id: true,
      website: true,
      rating: true,
      reviewCount: true,
      category: true,
      websiteStatus: true,
      hasSSL: true,
      hasTitle: true,
      hasMeta: true,
      seoScore: true,
      loadTime: true,
      language: true,
      techStack: true,
      sentimentScore: true,
      positiveReviews: true,
      negativeReviews: true,
    },
  });

  if (!business) {
    return NextResponse.json(
      { error: 'Business not found or access denied' },
      { status: 404 }
    );
  }

  let websiteAnalysis;
  let reviewAnalysis;

  if (business.websiteStatus) {
    websiteAnalysis = {
      websiteStatus: business.websiteStatus as 'ACTIVE' | 'INACTIVE',
      hasSSL: business.hasSSL ?? false,
      hasTitle: business.hasTitle ?? false,
      hasMeta: business.hasMeta ?? false,
      seoScore: business.seoScore ?? 0,
      loadTime: business.loadTime ?? 0,
    };
    reviewAnalysis = {
      sentimentScore: business.sentimentScore ?? 50,
      positiveReviews: business.positiveReviews ?? 0,
      negativeReviews: business.negativeReviews ?? 0,
    };
  } else {
    [websiteAnalysis, reviewAnalysis] = await Promise.all([
      analyzeWebsite(business.website ?? ''),
      analyzeReviews(businessId),
    ]);
  }

  const scoring = computeBusinessScore({
    rating: business.rating,
    reviewCount: business.reviewCount,
    category: business.category,
    websiteAnalysis,
    reviewAnalysis,
  });

  await (prisma as any).business.update({
    where: { id: businessId },
    data: { message: scoring.message },
  });

  return NextResponse.json({ success: true, message: scoring.message });
}
