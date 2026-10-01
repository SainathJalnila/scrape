import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';
import {
  DEFAULT_DAILY_LEAD_TARGET,
  DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN,
  DEFAULT_MAX_PAGES_PER_RUN,
  DEFAULT_MAX_SOURCES_PER_RUN,
  DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES,
  DEFAULT_MAX_SCRAPE_ATTEMPTS_PER_SOURCE,
  DEFAULT_ALLOW_PARTIAL_OUTREACH,
  DEFAULT_MINIMUM_QUALIFICATION_SCORE,
  DEFAULT_SCRAPE_BATCH_SIZE,
  DEFAULT_MAX_AI_ANALYSES,
  DEFAULT_DAILY_SEND_LIMIT,
  DEFAULT_SCHEDULE_TIME,
  DEFAULT_TIMEZONE,
  PipelineConfigData,
} from '@/contracts/daily-pipeline-contract';

export function calculateNextScheduledRun(scheduleTime: string = '10:00', timezone: string = 'Asia/Kolkata'): string {
  try {
    const [hours, minutes] = scheduleTime.split(':').map((v) => parseInt(v, 10));
    const now = new Date();
    const istString = now.toLocaleString('en-US', { timeZone: timezone });
    const localDate = new Date(istString);

    const targetDate = new Date(localDate);
    targetDate.setHours(hours, minutes, 0, 0);

    if (targetDate <= localDate) {
      targetDate.setDate(targetDate.getDate() + 1);
    }

    return targetDate.toLocaleString('en-US', {
      timeZone: timezone,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    });
  } catch {
    return `Tomorrow at ${scheduleTime} (${timezone})`;
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_CONFIG_VIEW);
    if (permError) return permError;

    const requestedUserId = req.nextUrl.searchParams.get('userId');
    const targetUserId = requestedUserId ? parseInt(requestedUserId, 10) : session!.id;

    const wsError = assertWorkspaceAccess(session, targetUserId);
    if (wsError) return wsError;

    const config = await prisma.autosenderConfig.findUnique({
      where: { userId: targetUserId },
    });

    const scheduleTime = config?.scheduleTime || DEFAULT_SCHEDULE_TIME;
    const timezone = config?.timezone || DEFAULT_TIMEZONE;

    const sources = Array.isArray(config?.configuredSources)
      ? (config.configuredSources as string[])
      : ['google-maps', 'yellowpages.in', 'justdial'];

    const responseData: PipelineConfigData & Record<string, any> = {
      dailyQualifiedLeadTarget: config?.dailyQualifiedLeadTarget ?? DEFAULT_DAILY_LEAD_TARGET,
      dailySendLimit: config?.dailySendLimit ?? config?.dailyOutreachTarget ?? DEFAULT_DAILY_SEND_LIMIT,
      scrapeUntilTarget: config?.scrapeUntilTarget ?? true,
      minimumQualificationScore: config?.minimumQualificationScore ?? DEFAULT_MINIMUM_QUALIFICATION_SCORE,
      requireValidPhone: config?.requireValidPhone ?? true,
      excludeDuplicates: config?.excludeDuplicates ?? true,
      excludeRecentlyContacted: config?.excludeRecentlyContacted ?? true,
      excludeBlocked: config?.excludeBlocked ?? true,
      excludeOptedOut: config?.excludeOptedOut ?? true,
      excludeAlreadyContacted: config?.excludeAlreadyContacted ?? true,
      excludeAlreadyReplied: config?.excludeAlreadyReplied ?? true,
      excludeCustomers: config?.excludeCustomers ?? true,
      excludeLost: config?.excludeLost ?? true,
      scrapeBatchSize: config?.scrapeBatchSize ?? DEFAULT_SCRAPE_BATCH_SIZE,
      maxPages: config?.maxPagesPerRun ?? DEFAULT_MAX_PAGES_PER_RUN,
      maxBusinesses: config?.maxBusinessesToScrapePerRun ?? DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN,
      maxRuntime: config?.maxPipelineRuntimeMinutes ?? DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES,
      maxScrapeAttempts: config?.maxScrapeAttemptsPerSource ?? DEFAULT_MAX_SCRAPE_ATTEMPTS_PER_SOURCE,
      maxSources: config?.maxSourcesPerRun ?? DEFAULT_MAX_SOURCES_PER_RUN,
      maxAIAnalyses: config?.maxAIAnalyses ?? DEFAULT_MAX_AI_ANALYSES,
      allowPartialOutreach: config?.allowPartialOutreach ?? DEFAULT_ALLOW_PARTIAL_OUTREACH,
      enabled: config?.isActive ?? true,
      scheduleTime,
      timezone,
      preventDuplicateRun: config?.preventDuplicateRun ?? true,
      resumeFromCheckpoint: config?.resumeFromCheckpoint ?? true,
      sources,
      businessType: config?.businessType || 'restaurant',
      location: config?.location || 'Pune',
      minRating: config?.minRating ?? 3.5,
      maxRating: config?.maxRating ?? 5.0,
      minReviews: config?.minReviews ?? 5,
      onlyWithWebsite: config?.onlyWithWebsite ?? false,
      onlyHotLeads: config?.onlyHotLeads ?? false,
      demoUrl: config?.demoUrl || '',
      messageTemplate: config?.messageTemplate || '',
      channelId: config?.channelId || '48303',
      apiToken: config?.apiToken || '',
      outreachSelectLeads: config?.outreachSelectLeads ?? true,
      outreachGenerateMessages: config?.outreachGenerateMessages ?? true,
      outreachQueueWhatsApp: config?.outreachQueueWhatsApp ?? true,
      outreachSendMessages: config?.outreachSendMessages ?? true,
      outreachTrackAnalytics: config?.outreachTrackAnalytics ?? true,
      nextScheduledRun: calculateNextScheduledRun(scheduleTime, timezone),
    };

    return NextResponse.json({
      success: true,
      config: responseData,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch pipeline configuration' },
      { status: 500 }
    );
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

    // Validate inputs
    const dailyQualifiedLeadTarget = Math.max(1, Math.min(500, parseInt(body.dailyQualifiedLeadTarget, 10) || DEFAULT_DAILY_LEAD_TARGET));
    const dailySendLimit = Math.max(1, Math.min(500, parseInt(body.dailySendLimit, 10) || DEFAULT_DAILY_SEND_LIMIT));
    const maxBusinesses = Math.max(10, Math.min(2000, parseInt(body.maxBusinesses, 10) || DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN));
    const maxPages = Math.max(1, Math.min(100, parseInt(body.maxPages, 10) || DEFAULT_MAX_PAGES_PER_RUN));
    const maxRuntime = Math.max(5, Math.min(240, parseInt(body.maxRuntime, 10) || DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES));
    const maxScrapeAttempts = Math.max(1, Math.min(10, parseInt(body.maxScrapeAttempts, 10) || DEFAULT_MAX_SCRAPE_ATTEMPTS_PER_SOURCE));
    const maxSources = Math.max(1, Math.min(20, parseInt(body.maxSources, 10) || DEFAULT_MAX_SOURCES_PER_RUN));
    const minimumScore = Math.max(0, Math.min(100, parseInt(body.minimumQualificationScore, 10) || DEFAULT_MINIMUM_QUALIFICATION_SCORE));
    const scrapeBatchSize = Math.max(5, Math.min(100, parseInt(body.scrapeBatchSize, 10) || DEFAULT_SCRAPE_BATCH_SIZE));
    const maxAIAnalyses = Math.max(10, Math.min(1000, parseInt(body.maxAIAnalyses, 10) || DEFAULT_MAX_AI_ANALYSES));

    const updated = await prisma.autosenderConfig.upsert({
      where: { userId: targetUserId },
      create: {
        userId: targetUserId,
        isActive: body.enabled !== undefined ? Boolean(body.enabled) : (body.isActive !== undefined ? Boolean(body.isActive) : true),
        dailyQualifiedLeadTarget,
        dailyOutreachTarget: dailySendLimit,
        dailySendLimit,
        scrapeUntilTarget: body.scrapeUntilTarget !== undefined ? Boolean(body.scrapeUntilTarget) : true,
        minimumQualificationScore: minimumScore,
        requireValidPhone: body.requireValidPhone !== undefined ? Boolean(body.requireValidPhone) : true,
        excludeDuplicates: body.excludeDuplicates !== undefined ? Boolean(body.excludeDuplicates) : true,
        excludeRecentlyContacted: body.excludeRecentlyContacted !== undefined ? Boolean(body.excludeRecentlyContacted) : true,
        excludeBlocked: body.excludeBlocked !== undefined ? Boolean(body.excludeBlocked) : true,
        excludeOptedOut: body.excludeOptedOut !== undefined ? Boolean(body.excludeOptedOut) : true,
        excludeAlreadyContacted: body.excludeAlreadyContacted !== undefined ? Boolean(body.excludeAlreadyContacted) : true,
        excludeAlreadyReplied: body.excludeAlreadyReplied !== undefined ? Boolean(body.excludeAlreadyReplied) : true,
        excludeCustomers: body.excludeCustomers !== undefined ? Boolean(body.excludeCustomers) : true,
        excludeLost: body.excludeLost !== undefined ? Boolean(body.excludeLost) : true,
        scrapeBatchSize,
        maxBusinessesToScrapePerRun: maxBusinesses,
        maxPagesPerRun: maxPages,
        maxPipelineRuntimeMinutes: maxRuntime,
        maxScrapeAttemptsPerSource: maxScrapeAttempts,
        maxSourcesPerRun: maxSources,
        maxAIAnalyses,
        allowPartialOutreach: Boolean(body.allowPartialOutreach),
        scheduleTime: body.scheduleTime || DEFAULT_SCHEDULE_TIME,
        timezone: body.timezone || DEFAULT_TIMEZONE,
        preventDuplicateRun: body.preventDuplicateRun !== undefined ? Boolean(body.preventDuplicateRun) : true,
        resumeFromCheckpoint: body.resumeFromCheckpoint !== undefined ? Boolean(body.resumeFromCheckpoint) : true,
        configuredSources: Array.isArray(body.sources) ? body.sources : ['google-maps', 'yellowpages.in', 'justdial'],
        businessType: body.businessType || 'restaurant',
        location: body.location || 'Pune',
        minRating: body.minRating !== undefined ? (body.minRating === null ? null : parseFloat(body.minRating)) : 3.5,
        maxRating: body.maxRating !== undefined ? (body.maxRating === null ? null : parseFloat(body.maxRating)) : 5.0,
        minReviews: body.minReviews !== undefined ? (body.minReviews === null ? null : parseInt(body.minReviews, 10)) : 5,
        onlyWithWebsite: body.onlyWithWebsite !== undefined ? Boolean(body.onlyWithWebsite) : false,
        onlyHotLeads: body.onlyHotLeads !== undefined ? Boolean(body.onlyHotLeads) : false,
        demoUrl: body.demoUrl !== undefined ? body.demoUrl : null,
        messageTemplate: body.messageTemplate !== undefined ? body.messageTemplate : null,
        channelId: body.channelId || '48303',
        apiToken: body.apiToken || '',
        outreachSelectLeads: body.outreachSelectLeads !== undefined ? Boolean(body.outreachSelectLeads) : true,
        outreachGenerateMessages: body.outreachGenerateMessages !== undefined ? Boolean(body.outreachGenerateMessages) : true,
        outreachQueueWhatsApp: body.outreachQueueWhatsApp !== undefined ? Boolean(body.outreachQueueWhatsApp) : true,
        outreachSendMessages: body.outreachSendMessages !== undefined ? Boolean(body.outreachSendMessages) : true,
        outreachTrackAnalytics: body.outreachTrackAnalytics !== undefined ? Boolean(body.outreachTrackAnalytics) : true,
      },
      update: {
        isActive: body.enabled !== undefined ? Boolean(body.enabled) : (body.isActive !== undefined ? Boolean(body.isActive) : undefined),
        dailyQualifiedLeadTarget,
        dailyOutreachTarget: dailySendLimit,
        dailySendLimit,
        scrapeUntilTarget: body.scrapeUntilTarget !== undefined ? Boolean(body.scrapeUntilTarget) : undefined,
        minimumQualificationScore: minimumScore,
        requireValidPhone: body.requireValidPhone !== undefined ? Boolean(body.requireValidPhone) : undefined,
        excludeDuplicates: body.excludeDuplicates !== undefined ? Boolean(body.excludeDuplicates) : undefined,
        excludeRecentlyContacted: body.excludeRecentlyContacted !== undefined ? Boolean(body.excludeRecentlyContacted) : undefined,
        excludeBlocked: body.excludeBlocked !== undefined ? Boolean(body.excludeBlocked) : undefined,
        excludeOptedOut: body.excludeOptedOut !== undefined ? Boolean(body.excludeOptedOut) : undefined,
        excludeAlreadyContacted: body.excludeAlreadyContacted !== undefined ? Boolean(body.excludeAlreadyContacted) : undefined,
        excludeAlreadyReplied: body.excludeAlreadyReplied !== undefined ? Boolean(body.excludeAlreadyReplied) : undefined,
        excludeCustomers: body.excludeCustomers !== undefined ? Boolean(body.excludeCustomers) : undefined,
        excludeLost: body.excludeLost !== undefined ? Boolean(body.excludeLost) : undefined,
        scrapeBatchSize,
        maxBusinessesToScrapePerRun: maxBusinesses,
        maxPagesPerRun: maxPages,
        maxPipelineRuntimeMinutes: maxRuntime,
        maxScrapeAttemptsPerSource: maxScrapeAttempts,
        maxSourcesPerRun: maxSources,
        maxAIAnalyses,
        allowPartialOutreach: body.allowPartialOutreach !== undefined ? Boolean(body.allowPartialOutreach) : undefined,
        scheduleTime: body.scheduleTime || undefined,
        timezone: body.timezone || undefined,
        preventDuplicateRun: body.preventDuplicateRun !== undefined ? Boolean(body.preventDuplicateRun) : undefined,
        resumeFromCheckpoint: body.resumeFromCheckpoint !== undefined ? Boolean(body.resumeFromCheckpoint) : undefined,
        ...(body.sources !== undefined && { configuredSources: Array.isArray(body.sources) ? body.sources : [] }),
        ...(body.businessType !== undefined && { businessType: body.businessType }),
        ...(body.location !== undefined && { location: body.location }),
        ...(body.minRating !== undefined && { minRating: body.minRating === null ? null : parseFloat(body.minRating) }),
        ...(body.maxRating !== undefined && { maxRating: body.maxRating === null ? null : parseFloat(body.maxRating) }),
        ...(body.minReviews !== undefined && { minReviews: body.minReviews === null ? null : parseInt(body.minReviews, 10) }),
        ...(body.onlyWithWebsite !== undefined && { onlyWithWebsite: Boolean(body.onlyWithWebsite) }),
        ...(body.onlyHotLeads !== undefined && { onlyHotLeads: Boolean(body.onlyHotLeads) }),
        ...(body.demoUrl !== undefined && { demoUrl: body.demoUrl }),
        ...(body.messageTemplate !== undefined && { messageTemplate: body.messageTemplate }),
        ...(body.channelId !== undefined && { channelId: body.channelId }),
        ...(body.apiToken !== undefined && { apiToken: body.apiToken }),
        outreachSelectLeads: body.outreachSelectLeads !== undefined ? Boolean(body.outreachSelectLeads) : undefined,
        outreachGenerateMessages: body.outreachGenerateMessages !== undefined ? Boolean(body.outreachGenerateMessages) : undefined,
        outreachQueueWhatsApp: body.outreachQueueWhatsApp !== undefined ? Boolean(body.outreachQueueWhatsApp) : undefined,
        outreachSendMessages: body.outreachSendMessages !== undefined ? Boolean(body.outreachSendMessages) : undefined,
        outreachTrackAnalytics: body.outreachTrackAnalytics !== undefined ? Boolean(body.outreachTrackAnalytics) : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Daily pipeline configuration saved successfully.',
      config: updated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update pipeline configuration' },
      { status: 500 }
    );
  }
}
