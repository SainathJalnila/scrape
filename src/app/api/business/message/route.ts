import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  generatePersonalizedWhatsAppMessage,
  extractLeadEvidence,
  validateMessageQuality,
  LeadMessageInput,
} from '@/services/whatsapp-message-generator.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/business/message?businessId=123
 *
 * Human Review Support (Step 16):
 * Exposes full reviewable data before P4.4 sends:
 * - Business
 * - Contact
 * - Qualification score
 * - Why qualified
 * - Website finding
 * - Generated message
 * - Source evidence
 * - Message status (READY_TO_SEND)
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
    const business = await prisma.business.findFirst({
      where: { id: businessId, userId: session.id },
      include: {
        autoLogs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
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
    const message = (business.message || '').trim();
    let messageStatus = 'PENDING';

    if (business.autoLogs.length > 0) {
      messageStatus = business.autoLogs[0].status;
    } else if (message.length >= 20) {
      const q = validateMessageQuality(message, leadInput);
      messageStatus = q.isValid ? 'READY_TO_SEND' : 'GENERATING_MESSAGE';
    }

    const words = message ? message.split(/\s+/).filter(Boolean).length : 0;

    return NextResponse.json({
      success: true,
      data: {
        business: {
          id: business.id,
          name: business.name,
          phone: business.phone,
          website: business.website,
          category: business.category || business.businessType,
          city: business.city,
        },
        contact: {
          name: business.name,
          phone: business.phone,
        },
        qualificationScore: business.businessScore ?? 75,
        whyQualified: business.leadReason || 'High priority qualified lead based on performance audit',
        websiteFinding: evidence.primaryObservation,
        generatedMessage: message || null,
        wordCount: words,
        sourceEvidence: evidence.evidenceList,
        messageStatus,
        pipelineStage: business.pipelineStage,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

/**
 * POST /api/business/message
 *
 * P4.3 Message Generation API (Step 9 Output Schema):
 * Generates or regenerates an evidence-backed, validated WhatsApp message
 * in READY_TO_SEND status.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: {
      businessId?: number;
      contactName?: string | null;
      forceRegenerate?: boolean;
      language?: string;
      useAI?: boolean;
      campaignId?: string;
    };

    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { businessId, contactName, forceRegenerate, language, useAI, campaignId } = body;
    if (!businessId || typeof businessId !== 'number') {
      return NextResponse.json({ error: 'businessId (number) is required' }, { status: 400 });
    }

    const business = await prisma.business.findFirst({
      where: { id: businessId, userId: session.id },
    });

    if (!business) {
      return NextResponse.json({ error: 'Business not found or access denied' }, { status: 404 });
    }

    const leadInput: LeadMessageInput = {
      businessId: business.id,
      businessName: business.name,
      contactName: contactName || null,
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
      campaignId: campaignId || business.jobId || 'extractly_default_campaign',
      language: language || business.language || 'en',
      existingMessage: business.message,
      forceRegenerate: Boolean(forceRegenerate),
    };

    const result = await generatePersonalizedWhatsAppMessage(leadInput, {
      useAI: useAI !== false,
      skipDbPersist: false,
    });

    if (result.status === 'READY_TO_SEND') {
      return NextResponse.json(
        {
          success: true,
          data: result,
          message: 'Personalized WhatsApp message generated successfully',
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: result.error,
        data: result,
      },
      { status: 422 }
    );
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Internal error during message generation';
    console.error('[API] Message generation failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: errorMsg,
        },
      },
      { status: 500 }
    );
  }
}
