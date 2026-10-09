import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';
import { pipelineRunService, getCurrentISTDate } from '@/services/pipeline-run.service';
import { followUpSchedulingService } from '@/services/follow-up-scheduling.service';
import { logger } from '@/lib/logger';
import { PipelineRunStatus } from '@/contracts/daily-pipeline-contract';

interface StopRequestBody {
  runId?: string;
  tenantId?: string;
  reason?: string;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_CANCEL);
    if (permError) return permError;

    const userId = session!.id;
    let body: StopRequestBody = {};
    try {
      body = (await req.json()) as StopRequestBody;
    } catch {
      // json is optional
    }

    const { runId, tenantId: requestedTenantId, reason } = body;
    const tenantId = requestedTenantId || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';

    const wsError = assertWorkspaceAccess(session, null, tenantId);
    if (wsError) return wsError;

    const istDate = getCurrentISTDate();
    const stopReason = reason || 'USER_CANCELLED';

    // 1. Locate active pipeline run(s)
    let activeRun = null;
    if (runId) {
      activeRun = await prisma.dailyPipelineRun.findUnique({
        where: { id: runId },
      });
    } else {
      activeRun = await prisma.dailyPipelineRun.findFirst({
        where: {
          tenantId,
          status: PipelineRunStatus.RUNNING,
        },
        orderBy: { startedAt: 'desc' },
      });
    }

    if (!activeRun) {
      activeRun = await prisma.dailyPipelineRun.findFirst({
        where: {
          tenantId,
          date: istDate,
          status: PipelineRunStatus.RUNNING,
        },
        orderBy: { startedAt: 'desc' },
      });
    }

    let cancelledRunId: string | null = null;
    let campaignId: string | null = null;

    if (activeRun) {
      cancelledRunId = activeRun.id;
      campaignId = activeRun.campaignId;

      const existingCheckpoints = Array.isArray(activeRun.checkpoints)
        ? (activeRun.checkpoints as Array<Record<string, unknown>>)
        : [];

      existingCheckpoints.push({
        checkpoint: 'CANCELLED_BY_USER',
        timestamp: new Date().toISOString(),
        metadata: {
          cancelledByUserId: userId,
          reason: stopReason,
        },
      });

      await prisma.dailyPipelineRun.update({
        where: { id: activeRun.id },
        data: {
          status: PipelineRunStatus.CANCELLED,
          stopReason,
          completedAt: new Date(),
          checkpoints: existingCheckpoints as unknown as undefined,
        },
      });

      logger.warn('PIPELINE_RUN_CANCELLED', `Pipeline run ${activeRun.id} cancelled by user ${userId}`, {
        runId: activeRun.id,
        userId,
        reason: stopReason,
      });
    }

    // 2. Stop any active scrape jobs for this user
    const runningJobs = await (prisma as unknown as { scrapeJob: { findMany: (args: unknown) => Promise<Array<{ id: string }>>; update: (args: unknown) => Promise<unknown> } }).scrapeJob.findMany({
      where: {
        userId,
        status: 'running',
      },
    });

    for (const job of runningJobs) {
      await (prisma as unknown as { scrapeJob: { update: (args: unknown) => Promise<unknown> } }).scrapeJob.update({
        where: { id: job.id },
        data: {
          status: 'cancelled',
          current: 'Pipeline stopped by user. Scrape aborted.',
        },
      });
    }

    // 3. Cancel any pending scheduled outreach actions for this campaign
    let cancelledActionsCount = 0;
    if (campaignId) {
      cancelledActionsCount = await followUpSchedulingService.cancelPendingActionsForCampaign(
        campaignId,
        `Pipeline stopped by user: ${stopReason}`
      ).catch(() => 0);
    }

    // 4. Force release locks for this date & tenant
    const lockKey = `daily_pipeline:${tenantId}:${istDate}`;
    await pipelineRunService.releaseLock(lockKey, 'FORCE_UNLOCK').catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Daily pipeline successfully stopped.',
      cancelledRunId,
      stoppedJobsCount: runningJobs.length,
      cancelledOutreachActionsCount: cancelledActionsCount,
      stopReason,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('STOP_PIPELINE_ERROR', `Failed to stop pipeline: ${msg}`, { error: err });
    return NextResponse.json(
      { success: false, error: msg || 'Failed to stop pipeline' },
      { status: 500 }
    );
  }
}
