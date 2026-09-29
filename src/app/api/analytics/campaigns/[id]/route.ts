import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { revenueAnalyticsService } from '@/services/revenue-analytics.service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const configuredApiKey = (process.env.SANDESH_API_KEY || '').trim();

    const isApiKeyAuthed = configuredApiKey && token === configuredApiKey;
    if (!session?.id && !isApiKeyAuthed) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const explicitTenantId = searchParams.get('tenantId') || request.headers.get('x-tenant-id') || undefined;
    const userId = session?.id ? Number(session.id) : undefined;
    const tenantId = explicitTenantId || (!userId ? process.env.SANDESH_TENANT_ID : undefined);

    const campaign = await revenueAnalyticsService.getCampaignById(id, {
      tenantId,
      userId,
    });

    if (!campaign) {
      return NextResponse.json(
        { success: false, error: `Campaign '${id}' not found` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      campaign,
    });
  } catch (error: any) {
    console.error('[API /api/analytics/campaigns/:id] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve campaign', details: error?.message },
      { status: 500 }
    );
  }
}
