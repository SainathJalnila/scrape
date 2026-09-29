import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { handoffLeadToWhatsApp } from '@/services/lead-handoff.service';

/**
 * POST /api/integrations/whatsapp/handoff
 *
 * Initiates the P4.2 lead handoff from Extractly to WhatsApp AutoSender (Sandesh).
 * Strictly requires the lead to be OUTREACH_READY.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { businessId, tenantId, campaignId, whatsappConnectionId } = body;

    if (!businessId || isNaN(Number(businessId))) {
      return NextResponse.json(
        { error: 'Valid numeric businessId is required' },
        { status: 400 }
      );
    }

    const result = await handoffLeadToWhatsApp(Number(businessId), {
      tenantId,
      campaignId,
      whatsappConnectionId,
    });

    if (result.success) {
      return NextResponse.json(
        {
          success: true,
          data: result.data,
          message: result.message,
        },
        { status: result.data.status === 'ALREADY_QUEUED' ? 200 : 201 }
      );
    }

    // Determine appropriate error status code
    let statusCode = 400;
    if (result.error.code === 'LEAD_NOT_OUTREACH_READY') {
      statusCode = 422;
    } else if (result.error.code === 'TENANT_NOT_FOUND' || result.error.code === 'INVALID_LEAD') {
      statusCode = 404;
    } else if (result.error.code === 'AUTHENTICATION_FAILED') {
      statusCode = 401;
    } else if (result.error.code === 'DOWNSTREAM_ERROR') {
      statusCode = 502;
    }

    return NextResponse.json(
      {
        success: false,
        error: result.error,
      },
      { status: statusCode }
    );
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'An unexpected error occurred during lead handoff.';
    console.error('[API] Lead handoff unexpected failure:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: errorMsg,
        },
      },
      { status: 500 }
    );
  }
}
