import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService, getCurrentISTDate } from '@/services/daily-pipeline.service';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const userId = session?.id || 1;

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // empty json body is allowed
    }

    const {
      target,
      dailyLeadTarget,
      force,
      testMode,
      dryRun,
      category,
      location,
      sources,
      enableDailyBackfill,
      tenantId,
      campaignId,
      eventId,
      staleThresholdMinutes,
    } = body;

    const result = await dailyPipelineService.executeDailyPipeline({
      userId,
      dailyLeadTarget: target || dailyLeadTarget,
      force: Boolean(force),
      testMode: Boolean(testMode),
      dryRun: Boolean(dryRun),
      category,
      location,
      sources,
      enableDailyBackfill: Boolean(enableDailyBackfill),
      tenantId: tenantId || process.env.SANDESH_TENANT_ID,
      campaignId,
      eventId,
      staleThresholdMinutes: staleThresholdMinutes ? Number(staleThresholdMinutes) : undefined,
    });

    return NextResponse.json({
      success: result.success,
      data: result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          message: err?.message || 'Failed to trigger daily pipeline',
        },
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const todayDate = getCurrentISTDate();
    const tenantId = req.nextUrl.searchParams.get('tenantId') || process.env.SANDESH_TENANT_ID || 'c493c7df-3a48-4f49-943a-08788e26dd39';

    const todayRun = await prisma.dailyPipelineRun.findFirst({
      where: {
        tenantId,
        date: todayDate,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: {
        date: todayDate,
        timezone: 'Asia/Kolkata',
        todayRun,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          message: err?.message || 'Failed to query daily pipeline status',
        },
      },
      { status: 500 }
    );
  }
}
