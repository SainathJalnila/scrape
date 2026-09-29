import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { executeWhatsAppCampaign } from '@/services/campaign-execution.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/campaigns/execute
 * Controlled WhatsApp Campaign Execution Endpoint (Step 18 & 19)
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Empty body is acceptable for full campaign execution
    }

    const { campaignId, campaignName, businessIds, limit, testMode } = body;

    const result = await executeWhatsAppCampaign({
      campaignId,
      campaignName,
      businessIds,
      limit,
      testMode,
    });

    const statusCode = result.success ? 200 : result.status === 'FAILED' ? 400 : 207;

    return NextResponse.json(result, { status: statusCode });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        status: 'FAILED',
        error: msg,
      },
      { status: 500 }
    );
  }
}
