import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/business/[id]
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const businessId = parseInt(id, 10);
  if (isNaN(businessId)) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }

  const business = await (prisma as any).business.findFirst({
    where: { id: businessId, userId: session.id },
    include: {
      reviews: {
        select: {
          id: true,
          reviewerName: true,
          rating: true,
          reviewText: true,
          reviewDate: true,
          source: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
    },
  });

  if (!business) {
    return NextResponse.json(
      { error: 'Business not found or access denied' },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, data: business });
}
