import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService, getCurrentISTDate } from '@/services/daily-pipeline.service';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_RUN);
    if (permError) return permError;

    const userId = session!.id;

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // empty json body is allowed
    }

    const {
      target,
      dailyLeadTarget,
      dailyQualifiedLeadTarget,
      dailySendLimit,
      scrapeUntilTarget,
      minimumQualificationScore,
      requireValidPhone,
      excludeDuplicates,
      excludeRecentlyContacted,
      excludeBlocked,
      excludeOptedOut,
      excludeAlreadyContacted,
      excludeAlreadyReplied,
      excludeCustomers,
      excludeLost,
      maxBusinessesToScrapePerRun,
      maxPagesPerRun,
      maxSourcesPerRun,
      maxPipelineRuntimeMinutes,
      maxScrapeAttemptsPerSource,
      allowPartialOutreach,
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
      skipScraping,
      leadIds,
      onlyHotLeads,
      minReviews,
      minRating,
      maxRating,
      requireWebsite,
    } = body;

    const resolvedTenantId = tenantId || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';
    const wsError = assertWorkspaceAccess(session, null, resolvedTenantId);
    if (wsError) return wsError;

    const resolvedTarget = dailyQualifiedLeadTarget || target || dailyLeadTarget;

    const executionPromise = dailyPipelineService.executeDailyPipeline({
      userId,
      dailyLeadTarget: resolvedTarget,
      dailyQualifiedLeadTarget: resolvedTarget,
      dailySendLimit,
      scrapeUntilTarget,
      minimumQualificationScore,
      requireValidPhone,
      excludeDuplicates,
      excludeRecentlyContacted,
      excludeBlocked,
      excludeOptedOut,
      excludeAlreadyContacted,
      excludeAlreadyReplied,
      excludeCustomers,
      excludeLost,
      maxBusinessesToScrapePerRun,
      maxPagesPerRun,
      maxSourcesPerRun,
      maxPipelineRuntimeMinutes,
      maxScrapeAttemptsPerSource,
      allowPartialOutreach: allowPartialOutreach !== undefined ? Boolean(allowPartialOutreach) : undefined,
      force: Boolean(force),
      testMode: Boolean(testMode),
      dryRun: Boolean(dryRun),
      category,
      location,
      sources,
      enableDailyBackfill: Boolean(enableDailyBackfill),
      tenantId: resolvedTenantId,
      campaignId,
      eventId,
      staleThresholdMinutes: staleThresholdMinutes ? Number(staleThresholdMinutes) : undefined,
      skipScraping: skipScraping !== undefined ? Boolean(skipScraping) : undefined,
      leadIds: Array.isArray(leadIds) ? leadIds : undefined,
      onlyHotLeads: onlyHotLeads !== undefined ? Boolean(onlyHotLeads) : undefined,
      minReviews: minReviews !== undefined ? (minReviews === null ? null : Number(minReviews)) : undefined,
      minRating: minRating !== undefined ? (minRating === null ? null : Number(minRating)) : undefined,
      maxRating: maxRating !== undefined ? (maxRating === null ? null : Number(maxRating)) : undefined,
      requireWebsite: requireWebsite !== undefined ? Boolean(requireWebsite) : undefined,
    });

    if (body.sync === true) {
      const result = await executionPromise;
      return NextResponse.json({
        success: result.success,
        data: result,
      });
    }

    // Execute in background so that web proxies (Nginx/Cloudflare) don't hit 504 Gateway Timeout
    executionPromise.catch((err) => {
      console.error('[Daily Pipeline Trigger] Background execution error:', err);
    });

    return NextResponse.json({
      success: true,
      message: 'Daily Pipeline successfully started in the background.',
      data: {
        status: 'RUNNING',
        tenantId: resolvedTenantId,
        target: resolvedTarget,
      },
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
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_VIEW);
    if (permError) return permError;

    const todayDate = getCurrentISTDate();
    const tenantId = req.nextUrl.searchParams.get('tenantId') || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';

    const wsError = assertWorkspaceAccess(session, null, tenantId);
    if (wsError) return wsError;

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
