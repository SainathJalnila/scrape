import { WebsiteAnalysisResult } from './playwright-analyzer.service';
import { ReviewAnalysisResult } from './review-analysis.service';

export interface ScoringInput {
  rating?: number | null;
  reviewCount?: number | null;
  websiteAnalysis: WebsiteAnalysisResult;
  reviewAnalysis: ReviewAnalysisResult;
}

export interface ScoringOutput {
  businessScore: number;
  opportunity: string;
  priority: string;
  message: string;
}

// ------------------------------------------------------------------
// Business Score Engine  (0–100)
// Weights: rating 40% | website quality 30% | SEO 30%
// ------------------------------------------------------------------
export function computeBusinessScore(input: ScoringInput): ScoringOutput {
  const { rating, websiteAnalysis, reviewAnalysis } = input;

  // 1. Rating score (0–100)
  const rawRating = rating ?? 0;
  const ratingScore = Math.min(100, (rawRating / 5) * 100);

  // 2. Website quality score (0–100)
  let websiteScore = 0;
  if (websiteAnalysis.websiteStatus === 'ACTIVE') {
    websiteScore = 60; // base for having a working site
    if (websiteAnalysis.hasSSL) websiteScore += 10;
    if (websiteAnalysis.hasTitle) websiteScore += 10;
    if (websiteAnalysis.hasMeta) websiteScore += 10;
    if (websiteAnalysis.h1Present) websiteScore += 10;
  }
  websiteScore = Math.min(100, websiteScore);

  // 3. SEO score (already 0–100)
  const seoScore = websiteAnalysis.seoScore ?? 0;

  // Weighted total
  const businessScore = Math.round(
    ratingScore * 0.4 + websiteScore * 0.3 + seoScore * 0.3
  );

  // ------------------------------------------------------------------
  // Opportunity Detection
  // ------------------------------------------------------------------
  const opportunities: string[] = [];

  if (websiteAnalysis.websiteStatus === 'INACTIVE') {
    opportunities.push('Need Website');
  }
  if (rawRating > 0 && rawRating < 3.5) {
    opportunities.push('Reputation Improvement');
  }
  if (seoScore < 50 && websiteAnalysis.websiteStatus === 'ACTIVE') {
    opportunities.push('SEO Needed');
  }

  const opportunity =
    opportunities.length > 0 ? opportunities.join(', ') : 'Optimise & Grow';

  // ------------------------------------------------------------------
  // Priority Engine
  // ------------------------------------------------------------------
  let priority = 'LOW';
  if (websiteAnalysis.websiteStatus === 'INACTIVE' || rawRating < 3.5) {
    priority = 'HIGH';
  } else if (rawRating < 4.2) {
    priority = 'MEDIUM';
  }

  // ------------------------------------------------------------------
  // Message Generator
  // ------------------------------------------------------------------
  const message = generateOutreachMessage({
    businessScore,
    opportunity,
    rating: rawRating,
    seoScore,
    websiteStatus: websiteAnalysis.websiteStatus,
    sentimentScore: reviewAnalysis.sentimentScore,
  });

  return { businessScore, opportunity, priority, message };
}

// ------------------------------------------------------------------
// Dynamic Outreach Message
// ------------------------------------------------------------------
interface MessageInput {
  businessScore: number;
  opportunity: string;
  rating: number;
  seoScore: number;
  websiteStatus: 'ACTIVE' | 'INACTIVE';
  sentimentScore: number;
}

function generateOutreachMessage(input: MessageInput): string {
  const { opportunity, rating, seoScore, websiteStatus } = input;

  if (websiteStatus === 'INACTIVE') {
    return (
      `Hi there! We noticed your business doesn't have an online presence yet. ` +
      `In today\u2019s digital world, a professional website can dramatically increase your visibility and attract new customers. ` +
      `We\u2019d love to help you get online quickly and affordably. ` +
      `Would you be open to a quick 15-minute call to explore the possibilities?`
    );
  }

  if (rating > 0 && rating < 3.5) {
    return (
      `Hi! We\u2019ve been looking at your business and noticed your online reviews could use some attention \u2014 ` +
      `your current rating is ${rating.toFixed(1)}/5. ` +
      `A strong reputation is one of the most powerful growth tools available today. ` +
      `Our reputation management service helps businesses like yours recover, respond, and rebuild trust online. ` +
      `Can we set up a short demo?`
    );
  }

  if (seoScore < 50) {
    return (
      `Hello! We analysed your website and found several SEO improvement opportunities ` +
      `(your current SEO health score is ${seoScore}/100). ` +
      `With targeted SEO optimisations, you could significantly increase your organic traffic and leads. ` +
      `We offer a free SEO audit with no strings attached. Interested?`
    );
  }

  if (opportunity.includes('Optimise')) {
    return (
      `Hi! Your business is doing well online. ` +
      `We specialise in helping high-performing businesses like yours scale further through advanced digital marketing, ` +
      `conversion optimisation, and lead generation strategies. ` +
      `Would you like to see what\u2019s possible with a brief strategy call?`
    );
  }

  return (
    `Hello! We came across your business and were impressed. ` +
    `We help businesses achieve even greater results through targeted digital strategies. ` +
    `Let\u2019s connect to explore how we can add value for you!`
  );
}
