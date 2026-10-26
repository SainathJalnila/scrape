import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { Prisma } from '@/generated/client';
import { OpportunitySearchProfileSchema } from '@/contracts/opportunity-contract';
import { createDefaultOpportunityProfile } from '@/services/opportunities/default-profile';

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const tenantId = 'default';

    let profiles = await prisma.opportunitySearchProfile.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    // If user has no search profiles, seed a default disabled template
    if (profiles.length === 0) {
      const template = createDefaultOpportunityProfile(userId, tenantId);
      const seeded = await prisma.opportunitySearchProfile.create({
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
      profiles = [seeded];
    }

    return NextResponse.json({ success: true, data: profiles });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve opportunity profiles';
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

    const body = await request.json();
    const parseResult = OpportunitySearchProfileSchema.safeParse({
      ...body,
      userId,
      tenantId,
    });

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          issues: parseResult.error.format(),
        },
        { status: 400 }
      );
    }

    const validated = parseResult.data;

    const created = await prisma.opportunitySearchProfile.create({
      data: {
        userId,
        tenantId,
        name: validated.name,
        category: validated.category,
        keywords: validated.keywords,
        negativeKeywords: validated.negativeKeywords || [],
        location: validated.location || null,
        publicationWindow: validated.publicationWindow,
        activeIntentRules: (validated.activeIntentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        emailPolicy: validated.emailPolicy,
        resultLimit: validated.resultLimit,
        isEnabled: validated.isEnabled,
        sources: validated.sources,
      },
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create opportunity profile';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
