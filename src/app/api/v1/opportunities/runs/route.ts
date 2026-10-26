import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { Prisma } from '@/generated/client';
import { opportunityOrchestratorService } from '@/services/opportunities/opportunity-orchestrator.service';
import { createDefaultOpportunityProfile } from '@/services/opportunities/default-profile';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get('profileId');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const skip = (page - 1) * limit;

    const where: Prisma.OpportunitySearchRunWhereInput = { userId };
    if (profileId) {
      where.profileId = profileId;
    }

    const [runs, total] = await Promise.all([
      prisma.opportunitySearchRun.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip,
        take: limit,
        include: {
          profile: {
            select: {
              id: true,
              name: true,
              category: true,
            },
          },
        },
      }),
      prisma.opportunitySearchRun.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: runs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve opportunity runs';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const tenantId = 'default';

    const body = await request.json().catch(() => ({}));
    let targetProfileId = body.profileId;

    if (!targetProfileId && !body.profile) {
      // Find the most recently active or created profile for this user
      const existingProfile = await prisma.opportunitySearchProfile.findFirst({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      });

      if (existingProfile) {
        targetProfileId = existingProfile.id;
      } else {
        // Create default profile for the user
        const template = createDefaultOpportunityProfile(userId, tenantId);
        const created = await prisma.opportunitySearchProfile.create({
          data: {
            userId,
            tenantId,
            name: template.name,
            category: template.category,
            keywords: template.keywords,
            negativeKeywords: template.negativeKeywords || [],
            location: template.location || null,
            publicationWindow: template.publicationWindow,
            activeIntentRules: (template.activeIntentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            emailPolicy: template.emailPolicy,
            resultLimit: template.resultLimit,
            isEnabled: template.isEnabled,
            sources: template.sources,
          },
        });
        targetProfileId = created.id;
      }
    }

    const payload = targetProfileId || body.profile;
    const result = await opportunityOrchestratorService.executeAndPersistProfileRun(
      payload,
      userId,
      tenantId
    );

    return NextResponse.json(
      {
        success: true,
        message: 'Opportunity search run executed and persisted successfully',
        data: {
          run: result.run,
          metrics: result.run.metrics,
          recordsProcessed: result.records.length,
          persistedRunId: result.persistedRunId,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to execute opportunity discovery run';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
