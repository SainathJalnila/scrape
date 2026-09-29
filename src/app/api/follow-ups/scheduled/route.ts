import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { followUpSchedulingService } from '@/services/follow-up-scheduling.service';
import {
  ScheduleApprovedResponseInputSchema,
  ScheduleCampaignFollowUpInputSchema,
} from '@/contracts/follow-up-scheduling-contract';
import { Prisma } from '@/generated/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tenantId = searchParams.get('tenantId') || 'default';
    const status = searchParams.get('status') as
      | 'PENDING'
      | 'PROCESSING'
      | 'COMPLETED'
      | 'CANCELLED'
      | 'FAILED'
      | null;
    const conversationId = searchParams.get('conversationId');
    const leadId = searchParams.get('leadId');
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const where: Prisma.ScheduledActionWhereInput = { tenantId };
    if (status) where.status = status;
    if (conversationId) where.conversationId = conversationId;
    if (leadId) where.leadId = parseInt(leadId, 10);

    const actions = await prisma.scheduledAction.findMany({
      where,
      orderBy: [
        { priority: 'asc' },
        { scheduledFor: 'asc' },
      ],
      take: limit,
      include: {
        business: {
          select: { id: true, name: true, phone: true, leadStatus: true, lifecycleStatus: true },
        },
      },
    });

    const metrics = followUpSchedulingService.getMetrics();

    return NextResponse.json({
      success: true,
      data: actions,
      metrics,
    });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action || 'SCHEDULE_RESPONSE';

    if (action === 'PROCESS_PENDING') {
      const report = await followUpSchedulingService.processEligibleScheduledActions({
        tenantId: body.tenantId,
        limit: body.limit,
      });
      return NextResponse.json({ success: true, report });
    }

    if (action === 'SCHEDULE_CAMPAIGN_FOLLOW_UP') {
      const parsed = ScheduleCampaignFollowUpInputSchema.parse(body);
      const result = await followUpSchedulingService.scheduleCampaignFollowUp(parsed);
      return NextResponse.json({ success: true, result });
    }

    // Default: Schedule Approved Response
    const parsed = ScheduleApprovedResponseInputSchema.parse(body);
    const result = await followUpSchedulingService.scheduleApprovedResponse(parsed);
    return NextResponse.json({ success: true, result });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 400 });
  }
}
