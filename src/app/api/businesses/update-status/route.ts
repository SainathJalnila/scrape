import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { decrypt, AUTH_COOKIE_NAME } from '@/lib/auth-utils';

const VALID_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'OUTREACH_READY', 'PROPOSAL', 'NEGOTIATION', 'LOST', 'WON'] as const;

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate requester
    let session = await getSession();
    if (!session?.id) {
      const cookie = request.cookies.get(AUTH_COOKIE_NAME)?.value;
      if (cookie) {
        try {
          session = await decrypt(cookie);
        } catch {
          // Token invalid or expired
        }
      }
    }
    if (!session?.id) {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        try {
          session = await decrypt(authHeader.substring(7));
        } catch {
          // Token invalid or expired
        }
      }
    }

    if (!session || !session.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // 2. Parse and validate input
    let body: { businessId?: unknown; leadStatus?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }

    const { businessId, leadStatus } = body || {};

    if (businessId === undefined || businessId === null || businessId === '' || !leadStatus) {
      return NextResponse.json(
        { error: 'businessId and leadStatus are required' },
        { status: 400 }
      );
    }

    const parsedBusinessId = typeof businessId === 'number' ? businessId : parseInt(String(businessId), 10);
    if (isNaN(parsedBusinessId) || parsedBusinessId <= 0 || !Number.isInteger(parsedBusinessId)) {
      return NextResponse.json(
        { error: 'Invalid businessId' },
        { status: 400 }
      );
    }

    if (typeof leadStatus !== 'string' || !VALID_STATUSES.includes(leadStatus as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json(
        { error: 'Invalid leadStatus value' },
        { status: 400 }
      );
    }

    // 3. Business Lookup
    const business = await prisma.business.findUnique({
      where: { id: parsedBusinessId },
      select: { id: true, userId: true },
    });

    if (!business) {
      return NextResponse.json(
        { error: 'Business not found' },
        { status: 404 }
      );
    }

    // 4. Authorization check
    const isAdmin = session.role === 'SUPERADMIN';
    const isOwner = business.userId === session.id;

    if (!isOwner && !isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // 5. Status Update
    const updateData: {
      leadStatus: (typeof VALID_STATUSES)[number];
      pipelineStage?: 'QUALIFIED' | 'OUTREACH_READY';
    } = {
      leadStatus: leadStatus as (typeof VALID_STATUSES)[number],
    };
    if (leadStatus === 'QUALIFIED') {
      updateData.pipelineStage = 'QUALIFIED';
    } else if (leadStatus === 'OUTREACH_READY') {
      updateData.pipelineStage = 'OUTREACH_READY';
    }

    const updatedBusiness = await prisma.business.update({
      where: { id: parsedBusinessId },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      business: updatedBusiness,
    });
  } catch (error) {
    console.error('Error updating lead status:', error);
    return NextResponse.json(
      { error: 'Failed to update lead status' },
      { status: 500 }
    );
  }
}
