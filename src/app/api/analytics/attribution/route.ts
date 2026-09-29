import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { revenueAnalyticsService } from '@/services/revenue-analytics.service';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const configuredApiKey = (process.env.SANDESH_API_KEY || '').trim();

    const isApiKeyAuthed = configuredApiKey && token === configuredApiKey;
    if (!session?.id && !isApiKeyAuthed) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const explicitTenantId = searchParams.get('tenantId') || request.headers.get('x-tenant-id') || undefined;
    const userId = session?.id ? Number(session.id) : undefined;
    const tenantId = explicitTenantId || (!userId ? process.env.SANDESH_TENANT_ID : undefined);
    const rawLeadId = searchParams.get('leadId');

    if (rawLeadId) {
      const numericId = parseInt(rawLeadId, 10);
      if (isNaN(numericId) || numericId <= 0) {
        return NextResponse.json({ success: false, error: 'Invalid leadId' }, { status: 400 });
      }

      const attribution = await revenueAnalyticsService.getLeadAttribution(numericId, tenantId);
      if (!attribution) {
        return NextResponse.json({ success: false, error: `Lead #${numericId} not found` }, { status: 404 });
      }

      return NextResponse.json({ success: true, attribution });
    }

    // List recent converted or opportunity leads for attribution exploration
    const leads = await prisma.business.findMany({
      where: {
        ...(session?.id ? { userId: Number(session.id) } : {}),
        OR: [
          { status: 'CUSTOMER' },
          { leadStatus: { in: ['WON', 'NEGOTIATION', 'PROPOSAL', 'REPLIED'] } },
          { lifecycleStatus: { in: ['CUSTOMER', 'OPPORTUNITY', 'INTERESTED', 'REPLIED'] } },
        ],
      },
      select: {
        id: true,
        name: true,
        phone: true,
        city: true,
        category: true,
        status: true,
        leadStatus: true,
        lifecycleStatus: true,
        leadValue: true,
        leadConvertedAt: true,
        createdAt: true,
        jobId: true,
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      count: leads.length,
      leads,
    });
  } catch (error: any) {
    console.error('[API /api/analytics/attribution] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to query lead attributions', details: error?.message },
      { status: 500 }
    );
  }
}
