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
    const numericLeadId = parseInt(id, 10);
    if (isNaN(numericLeadId) || numericLeadId <= 0) {
      return NextResponse.json(
        { success: false, error: `Invalid leadId '${id}'` },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const explicitTenantId = searchParams.get('tenantId') || request.headers.get('x-tenant-id') || undefined;
    const userId = session?.id ? Number(session.id) : undefined;
    const tenantId = explicitTenantId || (!userId ? process.env.SANDESH_TENANT_ID : undefined);

    const attribution = await revenueAnalyticsService.getLeadAttribution(numericLeadId, tenantId);

    if (!attribution) {
      return NextResponse.json(
        { success: false, error: `Attribution trail for lead #${numericLeadId} not found` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      attribution,
    });
  } catch (error: any) {
    console.error('[API /api/analytics/attribution/:id] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve lead attribution trail', details: error?.message },
      { status: 500 }
    );
  }
}
