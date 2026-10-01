/**
 * GET  /api/autosender/logs — fetch autosender & daily pipeline logs (paginated)
 * Query params: page, limit, status, businessId, search, date
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_LOGS_VIEW);
    if (permError) return permError;

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get('userId');
    const targetUserId = requestedUserId ? parseInt(requestedUserId, 10) : session!.id;

    const wsError = assertWorkspaceAccess(session, targetUserId);
    if (wsError) return wsError;

    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
    const status = searchParams.get('status');
    const businessId = searchParams.get('businessId');
    const search = searchParams.get('search')?.trim();
    const date = searchParams.get('date');

    const where: any = { userId: targetUserId };
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (businessId) {
      where.businessId = parseInt(businessId, 10);
    }
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      where.createdAt = { gte: startDate, lte: endDate };
    }
    if (search) {
      where.OR = [
        { phone: { contains: search } },
        { message: { contains: search } },
        { business: { name: { contains: search } } },
        { business: { city: { contains: search } } },
      ];
    }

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
      where: { userId: targetUserId },
      _count: { status: true },
    });

    const statusCounts: Record<string, number> = {
      SENT: 0,
      FAILED: 0,
      SKIPPED: 0,
    };
    for (const s of stats) {
      statusCounts[s.status] = s._count.status;
    }

    return NextResponse.json({
      success: true,
      logs,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
      stats: statusCounts,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
