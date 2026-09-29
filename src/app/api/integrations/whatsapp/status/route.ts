import { NextRequest, NextResponse } from 'next/server';
import { whatsappExecutionService } from '@/services/whatsapp-execution.service';
import { WhatsAppStatusEventSchema } from '@/contracts/whatsapp-execution-contract';

/**
 * POST /api/integrations/whatsapp/status
 *
 * P5.10.6: Ingests WhatsApp message status events (sent, delivered, read, failed).
 * Maps provider ticks:
 * - Single tick (✓) -> SENT
 * - Double tick (✓✓) -> DELIVERED
 * - Blue tick (✓✓ blue) -> READ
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

    const tenantHeader = request.headers.get('x-tenant-id') || '';
    const tenantId = rawBody.tenantId || tenantHeader || process.env.SANDESH_TENANT_ID || 'default';

    const parse = WhatsAppStatusEventSchema.safeParse({
      ...rawBody,
      tenantId,
    });

    if (!parse.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed for status event',
          details: parse.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const result = await whatsappExecutionService.handleStatusEvent(parse.data);

    return NextResponse.json({
      success: result.success,
      status: result.status,
      executionLogId: result.executionLogId,
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[API] /api/integrations/whatsapp/status error:', err);
    return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
  }
}
