/**
 * GET  /api/autosender/logs — fetch autosender logs (paginated)
 * Query params: page, limit, status, businessId
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status');
    const businessId = searchParams.get('businessId');

    const where: any = { userId: session.id };
    if (status) where.status = status;
    if (businessId) where.businessId = parseInt(businessId);

    const [logs, total] = await Promise.all([
      (prisma as any).autosenderLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          business: {
            select: { id: true, name: true, phone: true, city: true, category: true, businessType: true },
          },
        },
      }),
      (prisma as any).autosenderLog.count({ where }),
    ]);

    // Summary stats
    const stats = await (prisma as any).autosenderLog.groupBy({
      by: ['status'],
      where: { userId: session.id },
      _count: { status: true },
    });

    const statusCounts: Record<string, number> = {};
    for (const s of stats) {
      statusCounts[s.status] = s._count.status;
    }

    return NextResponse.json({
      logs,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      stats: statusCounts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
