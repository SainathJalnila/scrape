import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { runFullAnalysis } from '@/services/business-analyzer.service';
import {
  generatePersonalizedWhatsAppMessage,
  extractLeadEvidence,
  validateMessageQuality,
  LeadMessageInput,
} from '@/services/whatsapp-message-generator.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Helper to process a single business:
 * 1. AI check/analyze business website, tech stack, SEO & sentiment
 * 2. Generate personalized evidence-backed WhatsApp outreach message
 */
async function processBusinessAICheckAndMessage(
  businessId: number,
  userId: number,
  force = false,
  useAI = true
) {
  // 1. Run full technical & lead analysis
  await runFullAnalysis(businessId, force);

  // 2. Fetch freshly analyzed business record
  const business = await (prisma as any).business.findFirst({
    where: { id: businessId, userId },
  });

  if (!business) {
    throw new Error(`Business ${businessId} not found or access denied`);
  }

  // 3. Construct message generation input
  const leadInput: LeadMessageInput = {
    businessId: business.id,
    businessName: business.name,
    phone: business.phone,
    website: business.website,
    category: business.category,
    businessType: business.businessType,
    city: business.city,
    state: business.state,
    country: business.country,
    techStack: business.techStack,
    seoScore: business.seoScore,
    loadTime: business.loadTime,
    websiteStatus: business.websiteStatus,
    hasSSL: business.hasSSL,
    hasTitle: business.hasTitle,
    hasMeta: business.hasMeta,
    rating: business.rating,
    reviewCount: business.reviewCount,
    opportunity: business.opportunity,
    leadReason: business.leadReason,
    businessScore: business.businessScore,
    pipelineStage: business.pipelineStage,
    leadStatus: business.leadStatus,
    campaignId: business.jobId || 'extractly_table_ai_check',
    language: business.language || 'en',
    forceRegenerate: force,
  };

  // 4. Generate AI personalized message
  const genResult = await generatePersonalizedWhatsAppMessage(leadInput, {
    useAI,
    skipDbPersist: false,
  });

  const evidence = extractLeadEvidence(leadInput);
  const finalMessage = genResult.body || business.message || '';
  const wordCount = finalMessage ? finalMessage.split(/\s+/).filter(Boolean).length : 0;
  const quality = finalMessage ? validateMessageQuality(finalMessage, leadInput) : { isValid: false, errors: [] };

  return {
    businessId: business.id,
    name: business.name,
    phone: business.phone,
    website: business.website,
    city: business.city,
    category: business.category || business.businessType,
    businessScore: business.businessScore ?? 70,
    opportunity: business.opportunity || 'Digital Modernization',
    leadReason: business.leadReason || 'High potential prospect identified via automated audit',
    pipelineStage: business.pipelineStage,
    leadStatus: business.leadStatus,
    techStack: business.techStack,
    seoScore: business.seoScore,
    loadTime: business.loadTime,
    rating: business.rating,
    reviewCount: business.reviewCount,
    whatsappStatus: business.whatsappStatus,
    message: finalMessage,
    wordCount,
    charCount: finalMessage.length,
    evidence: evidence.evidenceList,
    primaryObservation: evidence.primaryObservation,
    status: genResult.status,
    isQualityValid: quality.isValid,
    qualityIssues: quality.errors,
    analyzedAt: business.lastAnalyzedAt || new Date(),
  };
}

/**
 * GET /api/business/ai-check-and-message?businessId=123
 * Returns the latest AI analysis findings, score, and generated outreach message.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const businessIdParam = searchParams.get('businessId');
    if (!businessIdParam || isNaN(Number(businessIdParam))) {
      return NextResponse.json({ error: 'Valid businessId query parameter is required' }, { status: 400 });
    }

    const businessId = Number(businessIdParam);
    const business = await (prisma as any).business.findFirst({
      where: { id: businessId, userId: session.id },
    });

    if (!business) {
      return NextResponse.json({ error: 'Business not found or access denied' }, { status: 404 });
    }

    const leadInput: LeadMessageInput = {
      businessId: business.id,
      businessName: business.name,
      phone: business.phone,
      website: business.website,
      category: business.category,
      businessType: business.businessType,
      city: business.city,
      state: business.state,
      country: business.country,
      techStack: business.techStack,
      seoScore: business.seoScore,
      loadTime: business.loadTime,
      websiteStatus: business.websiteStatus,
      hasSSL: business.hasSSL,
      hasTitle: business.hasTitle,
      hasMeta: business.hasMeta,
      rating: business.rating,
      reviewCount: business.reviewCount,
      opportunity: business.opportunity,
      leadReason: business.leadReason,
      businessScore: business.businessScore,
      pipelineStage: business.pipelineStage,
      leadStatus: business.leadStatus,
      language: business.language || 'en',
    };

    const evidence = extractLeadEvidence(leadInput);
    const finalMessage = business.message || '';
    const wordCount = finalMessage ? finalMessage.split(/\s+/).filter(Boolean).length : 0;
    const quality = finalMessage ? validateMessageQuality(finalMessage, leadInput) : { isValid: false, errors: [] };

    return NextResponse.json({
      success: true,
      data: {
        businessId: business.id,
        name: business.name,
        phone: business.phone,
        website: business.website,
        city: business.city,
        category: business.category || business.businessType,
        businessScore: business.businessScore ?? 70,
        opportunity: business.opportunity || 'Digital Modernization',
        leadReason: business.leadReason || 'High potential prospect identified via automated audit',
        pipelineStage: business.pipelineStage,
        leadStatus: business.leadStatus,
        techStack: business.techStack,
        seoScore: business.seoScore,
        loadTime: business.loadTime,
        rating: business.rating,
        reviewCount: business.reviewCount,
        whatsappStatus: business.whatsappStatus,
        message: finalMessage,
        wordCount,
        charCount: finalMessage.length,
        evidence: evidence.evidenceList,
        primaryObservation: evidence.primaryObservation,
        isQualityValid: quality.isValid,
        qualityIssues: quality.errors,
        analyzedAt: business.lastAnalyzedAt,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch AI check data' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/business/ai-check-and-message
 *
 * Runs AI check (full website & business audit) AND generates personalized
 * outreach message for a single businessId or an array of businessIds.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { businessId, businessIds, force = false, useAI = true } = body;

    // Single Business Check & Message Generation
    if (businessId && typeof businessId === 'number') {
      const data = await processBusinessAICheckAndMessage(businessId, session.id, Boolean(force), Boolean(useAI));
      return NextResponse.json({
        success: true,
        message: 'Business analyzed and personalized AI message generated successfully',
        data,
      });
    }

    // Bulk Business Check & Message Generation
    if (Array.isArray(businessIds) && businessIds.length > 0) {
      const ids: number[] = businessIds.map((id: any) => Number(id)).filter((id: number) => !isNaN(id));
      if (ids.length === 0) {
        return NextResponse.json({ error: 'No valid business IDs provided' }, { status: 400 });
      }

      const results: any[] = [];
      const errors: any[] = [];

      // Process in parallel batches of 3 to avoid overwhelming system resources
      const CHUNK_SIZE = 3;
      for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
        const chunk = ids.slice(i, i + CHUNK_SIZE);
        await Promise.all(
          chunk.map(async (id) => {
            try {
              const res = await processBusinessAICheckAndMessage(id, session.id, Boolean(force), Boolean(useAI));
              results.push(res);
            } catch (err: any) {
              errors.push({ businessId: id, error: err?.message || String(err) });
            }
          })
        );
      }

      return NextResponse.json({
        success: true,
        message: `Processed ${results.length} of ${ids.length} businesses`,
        data: {
          processedCount: results.length,
          totalRequested: ids.length,
          results,
          errors,
        },
      });
    }

    return NextResponse.json(
      { error: 'Either businessId (number) or businessIds (number[]) is required' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[ai-check-and-message] Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'AI check and message generation failed' },
      { status: 500 }
    );
  }
}
