import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';
import { whatsappAvailabilityService } from '@/services/whatsapp-availability.service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.WHATSAPP_AVAILABILITY_VIEW);
    if (permError) return permError;

    const { id } = await context.params;
    const leadId = parseInt(id, 10);
    if (isNaN(leadId)) {
      return NextResponse.json({ success: false, error: 'Invalid lead ID' }, { status: 400 });
    }

    const business = await prisma.business.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        userId: true,
        name: true,
        phone: true,
        whatsappStatus: true,
        whatsappCheckedAt: true,
        whatsappCheckError: true,
        whatsappJid: true,
      },
    });

    if (!business) {
      return NextResponse.json({ success: false, error: 'Lead not found' }, { status: 404 });
    }

    const wsError = assertWorkspaceAccess(session, business.userId);
    if (wsError) return wsError;

    return NextResponse.json({
      success: true,
      status: business.whatsappStatus || 'UNKNOWN',
      checkedAt: business.whatsappCheckedAt,
      error: business.whatsappCheckError,
      phone: business.phone,
      jid: business.whatsappJid,
      data: {
        leadId: business.id,
        phone: business.phone,
        status: business.whatsappStatus || 'UNKNOWN',
        checkedAt: business.whatsappCheckedAt,
        error: business.whatsappCheckError,
        jid: business.whatsappJid,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch WhatsApp availability' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.WHATSAPP_AVAILABILITY_CHECK);
    if (permError) return permError;

    const { id } = await context.params;
    const leadId = parseInt(id, 10);
    if (isNaN(leadId)) {
      return NextResponse.json({ success: false, error: 'Invalid lead ID' }, { status: 400 });
    }

    const business = await prisma.business.findUnique({
      where: { id: leadId },
      select: { id: true, userId: true, phone: true },
    });

    if (!business) {
      return NextResponse.json({ success: false, error: 'Lead not found' }, { status: 404 });
    }

    const wsError = assertWorkspaceAccess(session, business.userId);
    if (wsError) return wsError;

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional
    }

    const forceRefresh = Boolean(body.forceRefresh);
    const result = await whatsappAvailabilityService.checkLeadAvailability(leadId, {
      forceRefresh,
    });

    return NextResponse.json({
      success: true,
      status: result.status,
      checkedAt: result.checkedAt,
      error: result.error,
      phoneNumber: result.phoneNumber,
      jid: result.jid,
      fromCache: Boolean(result.fromCache),
      provider: result.provider,
      data: {
        leadId,
        phoneNumber: result.phoneNumber,
        status: result.status,
        jid: result.jid,
        error: result.error,
        checkedAt: result.checkedAt,
        fromCache: Boolean(result.fromCache),
        provider: result.provider,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to check WhatsApp availability' },
      { status: 500 }
    );
  }
}
