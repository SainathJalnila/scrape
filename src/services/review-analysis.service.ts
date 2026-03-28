import { prisma } from '@/lib/prisma';

export interface ReviewAnalysisResult {
  sentimentScore: number;
  positiveReviews: number;
  negativeReviews: number;
}

const POSITIVE_THRESHOLD = 4.0;
const NEGATIVE_THRESHOLD = 3.0;

export async function analyzeReviews(businessId: number): Promise<ReviewAnalysisResult> {
  const reviews = await prisma.businessReview.findMany({
    where: { businessId },
    select: { rating: true, reviewText: true },
  });

  if (reviews.length === 0) {
    return { sentimentScore: 50, positiveReviews: 0, negativeReviews: 0 };
  }

  let positiveReviews = 0;
  let negativeReviews = 0;

  for (const review of reviews) {
    const rating = review.rating ?? 0;
    if (rating >= POSITIVE_THRESHOLD) {
      positiveReviews++;
    } else if (rating < NEGATIVE_THRESHOLD) {
      negativeReviews++;
    }
  }

  const total = reviews.length;
  // Sentiment score: ratio of positive reviews (0–100)
  const sentimentScore = Math.round((positiveReviews / total) * 100);

  return { sentimentScore, positiveReviews, negativeReviews };
}
