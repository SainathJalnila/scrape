import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { Prisma } from '@/generated/client';
import {
  OpportunityStatusEnum,
  OpportunityCategory,
  OpportunityStatus,
} from '@/contracts/opportunity-contract';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10)));
    const skip = (page - 1) * limit;

    const category = searchParams.get('category') as OpportunityCategory | null;
    const status = searchParams.get('status') as OpportunityStatus | null;
    const source = searchParams.get('source');
    const hasDraft = searchParams.get('hasDraft');
    const hasQualifyingEmail = searchParams.get('hasQualifyingEmail');
    const profileId = searchParams.get('profileId');
    const runId = searchParams.get('runId');
    const search = searchParams.get('search')?.trim();
    const minIntentScore = searchParams.get('minIntentScore');

    const where: Prisma.OpportunityRecordWhereInput = { userId };

    if (category) {
      where.category = category;
    }

    if (status) {
      where.status = status;
    }

    if (source) {
      where.source = source;
    }

    if (hasDraft === 'true') {
      where.outreachDraft = { not: Prisma.AnyNull };
    } else if (hasDraft === 'false') {
      where.outreachDraft = { equals: Prisma.AnyNull };
    }

    if (hasQualifyingEmail !== null && hasQualifyingEmail !== undefined && hasQualifyingEmail !== '') {
      where.hasQualifyingEmail = hasQualifyingEmail === 'true';
    }

    if (profileId) {
      where.profileId = profileId;
    }

    if (runId) {
      where.runId = runId;
    }

    if (minIntentScore) {
      const parsedScore = parseFloat(minIntentScore);
      if (!isNaN(parsedScore)) {
        where.intentScore = { gte: parsedScore };
      }
    }

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { organizationName: { contains: search } },
        { authorName: { contains: search } },
        { primaryEmail: { contains: search } },
      ];
    }

    const [records, total] = await Promise.all([
      prisma.opportunityRecord.findMany({
        where,
        orderBy: { lastObservedAt: 'desc' },
        skip,
        take: limit,
        include: {
          profile: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.opportunityRecord.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: records,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve opportunity records';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const body = await request.json();
    const { id, status, outreachDraft } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Record ID is required' },
        { status: 400 }
      );
    }

    if (status && !Object.values(OpportunityStatusEnum).includes(status)) {
      return NextResponse.json(
        { success: false, error: `Invalid status: ${status}` },
        { status: 400 }
      );
    }

    const existing = await prisma.opportunityRecord.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Record not found or access denied' },
        { status: 404 }
      );
    }

    const updateData: Prisma.OpportunityRecordUpdateInput = {};
    if (status) {
      updateData.status = status;
    }
    if (outreachDraft !== undefined) {
      updateData.outreachDraft = outreachDraft ? (outreachDraft as Prisma.InputJsonValue) : Prisma.JsonNull;
    }

    const updated = await prisma.opportunityRecord.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update opportunity record';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
