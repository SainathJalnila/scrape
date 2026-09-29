import { NextRequest, NextResponse } from 'next/server';
import {
  leadLifecycleService,
  TransitionRequest,
} from '@/services/lead-lifecycle.service';
import { LifecycleEventEnvelopeSchema } from '@/contracts/lead-lifecycle-contract';
import { whatsappDeliveryService } from '@/services/whatsapp-delivery.service';

/**
 * POST /api/integrations/whatsapp/lifecycle
 *
 * P4.6: Canonical lifecycle event webhook endpoint receiving lifecycle transitions
 * from Sandesh and WhatsApp (QUEUED, SENDING, SENT, DELIVERED, READ, REPLIED).
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);

    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }

    // Authenticate tenant / service key
    const authHeader = request.headers.get('authorization') || '';
    const tenantHeader = request.headers.get('x-tenant-id') || '';
    const configuredApiKey = (process.env.SANDESH_API_KEY || '').trim();
    const configuredTenant = (process.env.SANDESH_TENANT_ID || '').trim();

    // Verify token or tenant header
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (configuredApiKey && token && token !== configuredApiKey) {
      // Non-matching bearer token
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Invalid API key' },
        { status: 401 }
      );
    }

    const tenantId =
      rawBody.tenantId ||
      tenantHeader ||
      configuredTenant;

    if (!tenantId) {
      return NextResponse.json(
        { success: false, error: 'tenantId is required' },
        { status: 400 }
      );
    }

    // Validate payload against canonical envelope schema
    const parseResult = LifecycleEventEnvelopeSchema.safeParse({
      ...rawBody,
      tenantId,
    });

    if (!parseResult.success) {
      const errorDetails = parseResult.error.issues.map(
        (i) => `${i.path.join('.')}: ${i.message}`
      );
      return NextResponse.json(
        {
          success: false,
          error: 'Payload failed canonical lifecycle schema validation',
          details: errorDetails,
        },
        { status: 400 }
      );
    }

    const payload = parseResult.data;

    const transitionResult = await leadLifecycleService.recordLifecycleTransition({
      ...payload,
      leadId: payload.leadId,
      tenantId: payload.tenantId,
      source: payload.source || 'WHATSAPP',
    } as TransitionRequest);

    if (!transitionResult.success) {
      const statusCode =
        transitionResult.error?.code === 'TENANT_MISMATCH'
          ? 403
          : transitionResult.error?.code === 'LEAD_NOT_FOUND'
          ? 404
          : transitionResult.error?.code === 'INVALID_TRANSITION'
          ? 422
          : 400;

      return NextResponse.json(
        {
          success: false,
          error: transitionResult.error?.message || 'Lifecycle transition failed',
          code: transitionResult.error?.code || 'TRANSITION_ERROR',
        },
        { status: statusCode }
      );
    }

    // P5.8: Record delivery event in WhatsApp Delivery Engine
    const eventTypeStr = (payload.eventType || '').toLowerCase();
    const eventType =
      eventTypeStr === 'message.delivered' || transitionResult.newStatus === 'DELIVERED'
        ? ('message.delivered' as const)
        : eventTypeStr === 'message.read' || transitionResult.newStatus === 'READ'
        ? ('message.read' as const)
        : eventTypeStr === 'message.failed' || transitionResult.newStatus === 'LOST'
        ? ('message.failed' as const)
        : ('message.sent' as const);

    await whatsappDeliveryService
      .handleDeliveryEvent({
        tenantId: payload.tenantId,
        leadId: payload.leadId,
        providerMessageId: payload.messageId || undefined,
        eventType,
        timestamp: payload.timestamp,
        failureReason: payload.reason || undefined,
      })
      .catch(() => null);

    // P5.10.6: Also notify WhatsApp Execution Engine of status updates
    const execStatus =
      eventType === 'message.delivered'
        ? ('DELIVERED' as const)
        : eventType === 'message.read'
        ? ('READ' as const)
        : eventType === 'message.failed'
        ? ('FAILED' as const)
        : ('SENT' as const);

    await (await import('@/services/whatsapp-execution.service')).whatsappExecutionService
      .handleStatusEvent({
        tenantId: payload.tenantId,
        providerMessageId: payload.messageId || undefined,
        status: execStatus,
        timestamp: payload.timestamp,
        errorMessage: payload.reason || undefined,
      })
      .catch(() => null);

    return NextResponse.json({
      success: true,
      message: `Lead #${transitionResult.leadId} transitioned to ${transitionResult.newStatus}`,
      data: transitionResult,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[API] /api/integrations/whatsapp/lifecycle error:', err);
    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 }
    );
  }
}

/**
 * GET /api/integrations/whatsapp/lifecycle?leadId=123
 *
 * Retrieves the full lifecycle audit history for a given lead.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const leadIdParam = searchParams.get('leadId');

    if (!leadIdParam) {
      return NextResponse.json(
        { success: false, error: 'leadId query parameter is required' },
        { status: 400 }
      );
    }

    const leadId = parseInt(leadIdParam, 10);
    if (isNaN(leadId) || leadId <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid leadId' },
        { status: 400 }
      );
    }

    const history = await leadLifecycleService.getLeadLifecycleHistory(leadId);

    return NextResponse.json({
      success: true,
      data: {
        leadId,
        historyCount: history.length,
        events: history,
      },
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
  }
}
