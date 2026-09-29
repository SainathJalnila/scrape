import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { revenueAnalyticsService } from '@/services/revenue-analytics.service';
import { AnalyticsFilterParams } from '@/contracts/analytics-contract';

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

    const filters: AnalyticsFilterParams = {
      tenantId,
      userId: session?.role === 'SUPERADMIN' && searchParams.get('userId') ? Number(searchParams.get('userId')) : userId,
      campaignId: searchParams.get('campaignId') || undefined,
      timeRange: (searchParams.get('timeRange') as any) || 'all',
      startDate: searchParams.get('startDate') || undefined,
      endDate: searchParams.get('endDate') || undefined,
      source: searchParams.get('source') || undefined,
      industry: searchParams.get('industry') || undefined,
      location: searchParams.get('location') || undefined,
      minScore: searchParams.get('minScore') ? Number(searchParams.get('minScore')) : undefined,
      maxScore: searchParams.get('maxScore') ? Number(searchParams.get('maxScore')) : undefined,
    };

    const overview = await revenueAnalyticsService.getOverviewMetrics(filters);

    return NextResponse.json({
      success: true,
      filters,
      ...overview,
    });
  } catch (error: any) {
    console.error('[API /api/analytics/overview] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to aggregate overview analytics', details: error?.message },
      { status: 500 }
    );
  }
}
