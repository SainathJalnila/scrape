import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { Prisma } from '@/generated/client';
import { OpportunitySearchProfileSchema } from '@/contracts/opportunity-contract';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = Number(session.id);

    const profile = await prisma.opportunitySearchProfile.findFirst({
      where: { id, userId },
    });

    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'Opportunity search profile not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: profile });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve profile';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = Number(session.id);

    const existing = await prisma.opportunitySearchProfile.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Opportunity search profile not found or access denied' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parseResult = OpportunitySearchProfileSchema.partial().safeParse(body);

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

    const updates = parseResult.data;

    const updated = await prisma.opportunitySearchProfile.update({
      where: { id },
      data: {
        ...(updates.name && { name: updates.name }),
        ...(updates.category && { category: updates.category }),
        ...(updates.keywords && { keywords: updates.keywords }),
        ...(updates.negativeKeywords !== undefined && { negativeKeywords: updates.negativeKeywords }),
        ...(updates.location !== undefined && { location: updates.location }),
        ...(updates.publicationWindow && { publicationWindow: updates.publicationWindow }),
        ...(updates.activeIntentRules !== undefined && {
          activeIntentRules: (updates.activeIntentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        }),
        ...(updates.emailPolicy && { emailPolicy: updates.emailPolicy }),
        ...(updates.resultLimit !== undefined && { resultLimit: updates.resultLimit }),
        ...(updates.isEnabled !== undefined && { isEnabled: updates.isEnabled }),
        ...(updates.sources && { sources: updates.sources }),
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = Number(session.id);

    const existing = await prisma.opportunitySearchProfile.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Opportunity search profile not found or access denied' },
        { status: 404 }
      );
    }

    await prisma.opportunitySearchProfile.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Opportunity search profile deleted successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete profile';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
