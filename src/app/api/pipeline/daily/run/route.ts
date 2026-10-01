import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService, getCurrentISTDate } from '@/services/daily-pipeline.service';
import { pipelineRunService } from '@/services/pipeline-run.service';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const userId = session?.id || 1;

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      // empty json body allowed
    }

    const target = body.target as number | undefined;
    const dailyLeadTarget = body.dailyLeadTarget as number | undefined;
    const dailyQualifiedLeadTarget = (body.dailyQualifiedLeadTarget || target || dailyLeadTarget) as number | undefined;
    const maxBusinessesToScrapePerRun = body.maxBusinessesToScrapePerRun as number | undefined;
    const maxPagesPerRun = body.maxPagesPerRun as number | undefined;
    const maxSourcesPerRun = body.maxSourcesPerRun as number | undefined;
    const maxPipelineRuntimeMinutes = body.maxPipelineRuntimeMinutes as number | undefined;
    const maxScrapeAttemptsPerSource = body.maxScrapeAttemptsPerSource as number | undefined;
    const allowPartialOutreach = body.allowPartialOutreach !== undefined ? Boolean(body.allowPartialOutreach) : undefined;
    const force = body.force;
    const testMode = body.testMode;
    const dryRun = body.dryRun;
    const category = body.category as string | undefined;
    const location = body.location as string | undefined;
    const sources = body.sources as string[] | undefined;
    const enableDailyBackfill = body.enableDailyBackfill;
    const tenantId = body.tenantId as string | undefined;
    const campaignId = body.campaignId as string | undefined;
    const eventId = body.eventId as string | undefined;
    const staleThresholdMinutes = body.staleThresholdMinutes as number | undefined;
    const action = body.action as string | undefined; // Optional: 'recover' to trigger recovery on stale run
    const runId = body.runId as string | undefined;

    const resolvedTenant = (tenantId || process.env.SANDESH_TENANT_ID || 'c493c7df-3a48-4f49-943a-08788e26dd39').trim();

    // Support manual recovery action if requested
    if (action === 'recover' && runId) {
      const recoveryResult = await pipelineRunService.recoverStaleRun(runId, 'FAIL');
      return NextResponse.json({
        success: recoveryResult.recovered,
        data: recoveryResult,
      });
    }

    // Execute through canonical lock & lifecycle service
    const result = await dailyPipelineService.executeDailyPipeline({
      userId,
      dailyLeadTarget: dailyQualifiedLeadTarget,
      dailyQualifiedLeadTarget,
      maxBusinessesToScrapePerRun,
      maxPagesPerRun,
      maxSourcesPerRun,
      maxPipelineRuntimeMinutes,
      maxScrapeAttemptsPerSource,
      allowPartialOutreach,
      force: Boolean(force),
      testMode: Boolean(testMode),
      dryRun: Boolean(dryRun),
      category,
      location,
      sources,
      enableDailyBackfill: Boolean(enableDailyBackfill),
      tenantId: resolvedTenant,
      campaignId,
      eventId,
      staleThresholdMinutes: staleThresholdMinutes ? Number(staleThresholdMinutes) : undefined,
    });

    return NextResponse.json({
      success: result.success,
      data: result,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to execute manual pipeline run';
    return NextResponse.json(
      {
        success: false,
        error: {
          message: errorMsg,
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

    const [todayRun, staleCheck] = await Promise.all([
      prisma.dailyPipelineRun.findFirst({
        where: { tenantId, date: todayDate },
        orderBy: { createdAt: 'desc' },
      }),
      pipelineRunService.detectStaleRun(tenantId, todayDate),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        date: todayDate,
        tenantId,
        timezone: 'Asia/Kolkata',
        todayRun,
        staleCheck,
        lockKey: pipelineRunService.getLockKey(tenantId, todayDate),
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to query pipeline run status';
    return NextResponse.json(
      {
        success: false,
        error: {
          message: errorMsg,
        },
      },
      { status: 500 }
    );
  }
}
