/**
 * GET  /api/autosender/config  — fetch current user's autosender & daily pipeline config
 * POST /api/autosender/config  — create or update config (upsert)
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_CONFIG_VIEW);
    if (permError) return permError;

    const requestedUserId = req.nextUrl.searchParams.get('userId');
    const targetUserId = requestedUserId ? parseInt(requestedUserId, 10) : session!.id;

    const wsError = assertWorkspaceAccess(session, targetUserId);
    if (wsError) return wsError;

    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId: targetUserId },
    });

    return NextResponse.json({ config: config || null });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_CONFIG_UPDATE);
    if (permError) return permError;

    const body = await req.json();
    const targetUserId = body.userId ? parseInt(body.userId, 10) : session!.id;

    const wsError = assertWorkspaceAccess(session, targetUserId);
    if (wsError) return wsError;

    const {
      channelId,
      apiToken,
      messageTemplate,
      businessType,
      location,
      minRating,
      maxRating,
      minReviews,
      onlyWithWebsite,
      onlyHotLeads,
      demoUrl,
      isActive,
      enabled,
      dailyQualifiedLeadTarget,
      dailySendLimit,
      dailyOutreachTarget,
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
      scrapeBatchSize,
      maxBusinesses,
      maxBusinessesToScrapePerRun,
      maxPages,
      maxPagesPerRun,
      maxRuntime,
      maxPipelineRuntimeMinutes,
      maxScrapeAttempts,
      maxScrapeAttemptsPerSource,
      maxSources,
      maxSourcesPerRun,
      maxAIAnalyses,
      allowPartialOutreach,
      scheduleTime,
      timezone,
      preventDuplicateRun,
      resumeFromCheckpoint,
      sources,
      configuredSources,
    } = body;

    const activeState = isActive !== undefined ? Boolean(isActive) : (enabled !== undefined ? Boolean(enabled) : true);

    const config = await (prisma as any).autosenderConfig.upsert({
      where: { userId: targetUserId },
      create: {
        userId: targetUserId,
        channelId: channelId || process.env.AUTOSENDER_CHANNEL_ID || '48303',
        apiToken: apiToken || process.env.AUTOSENDER_API_TOKEN || '',
        messageTemplate: messageTemplate || null,
        businessType: businessType || null,
        location: location || 'Pune',
        minRating: minRating !== undefined ? (minRating === null ? null : parseFloat(minRating)) : 3.5,
        maxRating: maxRating !== undefined ? (maxRating === null ? null : parseFloat(maxRating)) : 5.0,
        minReviews: minReviews !== undefined ? (minReviews === null ? null : parseInt(minReviews, 10)) : 5,
        onlyWithWebsite: onlyWithWebsite ?? false,
        onlyHotLeads: onlyHotLeads ?? false,
        demoUrl: demoUrl || null,
        isActive: activeState,
        dailyQualifiedLeadTarget: dailyQualifiedLeadTarget ? Number(dailyQualifiedLeadTarget) : 10,
        dailySendLimit: (dailySendLimit || dailyOutreachTarget) ? Number(dailySendLimit || dailyOutreachTarget) : 10,
        dailyOutreachTarget: (dailySendLimit || dailyOutreachTarget) ? Number(dailySendLimit || dailyOutreachTarget) : 10,
        scrapeUntilTarget: scrapeUntilTarget !== undefined ? Boolean(scrapeUntilTarget) : true,
        minimumQualificationScore: minimumQualificationScore !== undefined ? Number(minimumQualificationScore) : 40,
        requireValidPhone: requireValidPhone !== undefined ? Boolean(requireValidPhone) : true,
        excludeDuplicates: excludeDuplicates !== undefined ? Boolean(excludeDuplicates) : true,
        excludeRecentlyContacted: excludeRecentlyContacted !== undefined ? Boolean(excludeRecentlyContacted) : true,
        excludeBlocked: excludeBlocked !== undefined ? Boolean(excludeBlocked) : true,
        excludeOptedOut: excludeOptedOut !== undefined ? Boolean(excludeOptedOut) : true,
        excludeAlreadyContacted: excludeAlreadyContacted !== undefined ? Boolean(excludeAlreadyContacted) : true,
        excludeAlreadyReplied: excludeAlreadyReplied !== undefined ? Boolean(excludeAlreadyReplied) : true,
        excludeCustomers: excludeCustomers !== undefined ? Boolean(excludeCustomers) : true,
        excludeLost: excludeLost !== undefined ? Boolean(excludeLost) : true,
        scrapeBatchSize: scrapeBatchSize ? Number(scrapeBatchSize) : 20,
        maxBusinessesToScrapePerRun: (maxBusinessesToScrapePerRun || maxBusinesses) ? Number(maxBusinessesToScrapePerRun || maxBusinesses) : 500,
        maxPagesPerRun: (maxPagesPerRun || maxPages) ? Number(maxPagesPerRun || maxPages) : 20,
        maxPipelineRuntimeMinutes: (maxPipelineRuntimeMinutes || maxRuntime) ? Number(maxPipelineRuntimeMinutes || maxRuntime) : 60,
        maxScrapeAttemptsPerSource: (maxScrapeAttemptsPerSource || maxScrapeAttempts) ? Number(maxScrapeAttemptsPerSource || maxScrapeAttempts) : 3,
        maxSourcesPerRun: (maxSourcesPerRun || maxSources) ? Number(maxSourcesPerRun || maxSources) : 10,
        maxAIAnalyses: maxAIAnalyses ? Number(maxAIAnalyses) : 200,
        allowPartialOutreach: Boolean(allowPartialOutreach),
        scheduleTime: scheduleTime || '10:00',
        timezone: timezone || 'Asia/Kolkata',
        preventDuplicateRun: preventDuplicateRun !== undefined ? Boolean(preventDuplicateRun) : true,
        resumeFromCheckpoint: resumeFromCheckpoint !== undefined ? Boolean(resumeFromCheckpoint) : true,
        configuredSources: Array.isArray(configuredSources || sources) ? (configuredSources || sources) : ['google-maps', 'yellowpages.in', 'justdial'],
      },
      update: {
        ...(channelId !== undefined && { channelId }),
        ...(apiToken !== undefined && { apiToken }),
        ...(messageTemplate !== undefined && { messageTemplate }),
        ...(businessType !== undefined && { businessType }),
        ...(location !== undefined && { location }),
        ...(minRating !== undefined && { minRating: minRating === null ? null : parseFloat(minRating) }),
        ...(maxRating !== undefined && { maxRating: maxRating === null ? null : parseFloat(maxRating) }),
        ...(minReviews !== undefined && { minReviews: minReviews === null ? null : parseInt(minReviews, 10) }),
        ...(onlyWithWebsite !== undefined && { onlyWithWebsite }),
        ...(onlyHotLeads !== undefined && { onlyHotLeads }),
        ...(demoUrl !== undefined && { demoUrl }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(enabled !== undefined && { isActive: Boolean(enabled) }),
        ...(dailyQualifiedLeadTarget !== undefined && { dailyQualifiedLeadTarget: Number(dailyQualifiedLeadTarget) }),
        ...(dailySendLimit !== undefined && { dailySendLimit: Number(dailySendLimit), dailyOutreachTarget: Number(dailySendLimit) }),
        ...(dailyOutreachTarget !== undefined && { dailySendLimit: Number(dailyOutreachTarget), dailyOutreachTarget: Number(dailyOutreachTarget) }),
        ...(scrapeUntilTarget !== undefined && { scrapeUntilTarget: Boolean(scrapeUntilTarget) }),
        ...(minimumQualificationScore !== undefined && { minimumQualificationScore: Number(minimumQualificationScore) }),
        ...(requireValidPhone !== undefined && { requireValidPhone: Boolean(requireValidPhone) }),
        ...(excludeDuplicates !== undefined && { excludeDuplicates: Boolean(excludeDuplicates) }),
        ...(excludeRecentlyContacted !== undefined && { excludeRecentlyContacted: Boolean(excludeRecentlyContacted) }),
        ...(excludeBlocked !== undefined && { excludeBlocked: Boolean(excludeBlocked) }),
        ...(excludeOptedOut !== undefined && { excludeOptedOut: Boolean(excludeOptedOut) }),
        ...(excludeAlreadyContacted !== undefined && { excludeAlreadyContacted: Boolean(excludeAlreadyContacted) }),
        ...(excludeAlreadyReplied !== undefined && { excludeAlreadyReplied: Boolean(excludeAlreadyReplied) }),
        ...(excludeCustomers !== undefined && { excludeCustomers: Boolean(excludeCustomers) }),
        ...(excludeLost !== undefined && { excludeLost: Boolean(excludeLost) }),
        ...(scrapeBatchSize !== undefined && { scrapeBatchSize: Number(scrapeBatchSize) }),
        ...(maxBusinessesToScrapePerRun !== undefined && { maxBusinessesToScrapePerRun: Number(maxBusinessesToScrapePerRun) }),
        ...(maxBusinesses !== undefined && { maxBusinessesToScrapePerRun: Number(maxBusinesses) }),
        ...(maxPagesPerRun !== undefined && { maxPagesPerRun: Number(maxPagesPerRun) }),
        ...(maxPages !== undefined && { maxPagesPerRun: Number(maxPages) }),
        ...(maxPipelineRuntimeMinutes !== undefined && { maxPipelineRuntimeMinutes: Number(maxPipelineRuntimeMinutes) }),
        ...(maxRuntime !== undefined && { maxPipelineRuntimeMinutes: Number(maxRuntime) }),
        ...(maxScrapeAttemptsPerSource !== undefined && { maxScrapeAttemptsPerSource: Number(maxScrapeAttemptsPerSource) }),
        ...(maxScrapeAttempts !== undefined && { maxScrapeAttemptsPerSource: Number(maxScrapeAttempts) }),
        ...(maxSourcesPerRun !== undefined && { maxSourcesPerRun: Number(maxSourcesPerRun) }),
        ...(maxSources !== undefined && { maxSourcesPerRun: Number(maxSources) }),
        ...(maxAIAnalyses !== undefined && { maxAIAnalyses: Number(maxAIAnalyses) }),
        ...(allowPartialOutreach !== undefined && { allowPartialOutreach: Boolean(allowPartialOutreach) }),
        ...(scheduleTime !== undefined && { scheduleTime }),
        ...(timezone !== undefined && { timezone }),
        ...(preventDuplicateRun !== undefined && { preventDuplicateRun: Boolean(preventDuplicateRun) }),
        ...(resumeFromCheckpoint !== undefined && { resumeFromCheckpoint: Boolean(resumeFromCheckpoint) }),
        ...((configuredSources !== undefined || sources !== undefined) && {
          configuredSources: Array.isArray(configuredSources || sources) ? (configuredSources || sources) : [],
        }),
      },
    });

    return NextResponse.json({ success: true, config });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
