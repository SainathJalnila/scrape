import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';
import { leadSelectionService } from '@/services/lead-selection.service';
import {
  DEFAULT_DAILY_LEAD_TARGET,
  DEFAULT_MINIMUM_QUALIFICATION_SCORE,
  PipelineTargetStatusResponse,
} from '@/contracts/daily-pipeline-contract';
import { getCurrentISTDate } from '@/services/pipeline-run.service';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_VIEW);
    if (permError) return permError;

    const userId = session!.id;
    const requestedTenantId = req.nextUrl.searchParams.get('tenantId');
    const tenantId = requestedTenantId || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';

    const wsError = assertWorkspaceAccess(session, null, tenantId);
    if (wsError) return wsError;

    const istDate = getCurrentISTDate();

    // 1. Get current user config
    const config = await prisma.autosenderConfig.findUnique({
      where: { userId },
    });

    const target = config?.dailyQualifiedLeadTarget || DEFAULT_DAILY_LEAD_TARGET;

    // 2. Query existing eligible qualified leads in DB
    const existingCheck = await leadSelectionService.getExistingEligibleQualifiedLeads({
      userId,
      tenantId,
      channel: 'ACQUISITION',
      minimumScore: config?.minimumQualificationScore ?? DEFAULT_MINIMUM_QUALIFICATION_SCORE,
      requireValidPhone: false,
      category: config?.businessType || undefined,
      businessType: config?.businessType || undefined,
      location: config?.location || undefined,
      minRating: config?.minRating ?? undefined,
      maxRating: config?.maxRating ?? undefined,
      minReviews: config?.minReviews ?? undefined,
      onlyWithWebsite: config?.onlyWithWebsite ?? false,
      onlyHotLeads: config?.onlyHotLeads ?? false,
      excludeDuplicates: config?.excludeDuplicates ?? true,
      excludeRecentlyContacted: config?.excludeRecentlyContacted ?? true,
      excludeBlocked: config?.excludeBlocked ?? true,
      excludeOptedOut: config?.excludeOptedOut ?? true,
      excludeAlreadyContacted: config?.excludeAlreadyContacted ?? true,
      excludeAlreadyReplied: config?.excludeAlreadyReplied ?? true,
      excludeCustomers: config?.excludeCustomers ?? true,
      excludeLost: config?.excludeLost ?? true,
    });

    const existingQualified = existingCheck.eligiblePool.length;

    // 3. Check for today's pipeline run (active or latest)
    const latestRun = await prisma.dailyPipelineRun.findFirst({
      where: {
        tenantId,
        date: istDate,
      },
      orderBy: { startedAt: 'desc' },
    });

    const isRunning = latestRun?.status === 'RUNNING';
    const totalQualified = Math.max(existingQualified, latestRun?.qualified ?? 0);
    const newQualified = latestRun?.newQualified ?? 0;
    const remaining = Math.max(0, target - totalQualified);
    const progress = Math.min(100, Math.round((totalQualified / target) * 100));

    let status: PipelineTargetStatusResponse['status'] = 'PIPELINE_NOT_RUNNING';

    if (isRunning) {
      if (totalQualified >= target) {
        status = 'TARGET_REACHED';
      } else {
        status = 'FINDING_MORE_LEADS';
      }
    } else if (totalQualified >= target) {
      status = 'TARGET_REACHED';
    } else if (latestRun?.status === 'PARTIAL' || (latestRun && latestRun.status === 'COMPLETED' && totalQualified < target)) {
      status = 'TARGET_NOT_REACHED';
    } else if (totalQualified > 0) {
      status = 'PARTIAL';
    } else {
      status = 'PIPELINE_NOT_RUNNING';
    }

    const qualificationRate = latestRun?.qualificationRate ?? (latestRun?.analyzed && latestRun.analyzed > 0
      ? parseFloat(((newQualified / latestRun.analyzed) * 100).toFixed(2))
      : 0.0);

    const response: PipelineTargetStatusResponse = {
      target,
      qualified: totalQualified,
      sendable: latestRun?.sendable ?? (latestRun?.whatsappAvailable ?? existingQualified),
      whatsappChecked: latestRun?.whatsappChecked ?? 0,
      whatsappAvailable: latestRun?.whatsappAvailable ?? 0,
      whatsappUnavailable: latestRun?.whatsappUnavailable ?? 0,
      remaining,
      progress,
      status,
      pipelineRunning: isRunning,
      activeRunId: latestRun?.id,
      currentStage: latestRun?.currentStage || undefined,
      existingQualified,
      newQualified,
      qualificationRate,
      stopReason: latestRun?.stopReason || undefined,
      scraped: latestRun?.scraped ?? 0,
      analyzed: latestRun?.analyzed ?? 0,
      safetyLimits: {
        maxBusinesses: config?.maxBusinessesToScrapePerRun ?? 500,
        maxPages: config?.maxPagesPerRun ?? 20,
        maxRuntime: config?.maxPipelineRuntimeMinutes ?? 60,
        allowPartialOutreach: config?.allowPartialOutreach ?? false,
      },
      stageStatuses: (latestRun?.metadata as any)?.stageStatuses || undefined,
      retryCounts: (latestRun?.metadata as any)?.retryCounts || undefined,
      runStatus: latestRun?.stopReason === 'WAITING_FOR_WHATSAPP' ? 'WAITING' : latestRun?.status || undefined,
    };

    return NextResponse.json({
      success: true,
      data: response,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch pipeline target status' },
      { status: 500 }
    );
  }
}
