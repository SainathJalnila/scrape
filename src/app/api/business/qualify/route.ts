import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { decrypt, AUTH_COOKIE_NAME } from '@/lib/auth-utils';
import { processAndPromoteLead, qualifyLead, checkOutreachReadiness, PipelineStage } from '@/services/lead-qualification.service';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate user
    let session = await getSession();
    if (!session?.id) {
      const cookie = req.cookies.get(AUTH_COOKIE_NAME)?.value;
      if (cookie) {
        try {
          session = await decrypt(cookie);
        } catch {
          // Token invalid/expired
        }
      }
    }
    if (!session?.id) {
      const authHeader = req.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        try {
          session = await decrypt(authHeader.substring(7));
        } catch {
          // Token invalid/expired
        }
      }
    }

    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Parse request body
    const body = await req.json().catch(() => ({}));
    const {
      businessId,
      targetStage,
      generateMessage = true,
      useAI = false,
      campaignCriteria,
      dryRun = false,
    } = body;

    if (!businessId) {
      return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
    }

    const parsedId = Number(businessId);
    if (isNaN(parsedId) || parsedId <= 0) {
      return NextResponse.json({ error: 'Invalid businessId' }, { status: 400 });
    }

    // 3. Find business
    const business = await prisma.business.findUnique({
      where: { id: parsedId },
    });

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // Authorization
    const isAdmin = session.role === 'SUPERADMIN';
    if (business.userId !== session.id && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 4. Dry Run evaluation (without modifying database)
    if (dryRun) {
      const qualification = qualifyLead(business, campaignCriteria);
      const readiness = checkOutreachReadiness({
        ...business,
        opportunity: qualification.opportunity,
        pipelineStage: qualification.suggestedStage,
        businessScore: qualification.score,
        isHotLead: qualification.isHotLead,
      });

      return NextResponse.json({
        success: true,
        businessId: parsedId,
        currentStage: business.pipelineStage,
        qualification,
        readiness,
        isOutreachReady: readiness.isReady,
      });
    }

    // 5. Execute promotion / qualification
    const result = await processAndPromoteLead(parsedId, business.userId, {
      targetStage: targetStage as PipelineStage,
      campaignCriteria,
      generateMessageIfMissing: generateMessage,
      useAIForMessage: useAI,
    });

    return NextResponse.json({
      success: true,
      businessId: parsedId,
      previousStage: result.previousStage,
      currentStage: result.currentStage,
      business: result.business,
      qualification: result.qualification,
      readiness: result.readiness,
      isOutreachReady: result.readiness.isReady,
    });
  } catch (error: unknown) {
    const err = error as Error;
    console.error('[API] /api/business/qualify error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to qualify business' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId');

    if (!businessId) {
      return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
    }

    const parsedId = Number(businessId);
    const business = await prisma.business.findUnique({
      where: { id: parsedId },
    });

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    const qualification = qualifyLead(business);
    const readiness = checkOutreachReadiness({
      ...business,
      opportunity: qualification.opportunity,
      pipelineStage: business.pipelineStage,
      businessScore: qualification.score,
      isHotLead: qualification.isHotLead,
    });

    return NextResponse.json({
      success: true,
      businessId: parsedId,
      pipelineStage: business.pipelineStage,
      qualification,
      readiness,
      isOutreachReady: readiness.isReady,
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
