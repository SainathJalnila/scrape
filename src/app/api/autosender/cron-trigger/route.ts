import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS } from '@/lib/rbac';
import { dailyPipelineService } from '@/services/daily-pipeline.service';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_RUN);
    if (permError) return permError;

    const userId = session!.id;

    // Fetch config
    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId },
    });

    if (!config) {
      return NextResponse.json({ error: 'No pipeline config found. Please configure first.' }, { status: 400 });
    }

    if (!config.isActive) {
      return NextResponse.json({ error: 'Daily Pipeline is disabled. Enable it in settings first.' }, { status: 400 });
    }

    // Reuse canonical DailyPipelineService
    const executionPromise = dailyPipelineService.executeDailyPipeline({
      userId,
      dailyQualifiedLeadTarget: config.dailyQualifiedLeadTarget || 10,
      dailyLeadTarget: config.dailyQualifiedLeadTarget || 10,
      dailySendLimit: config.dailySendLimit || 10,
      category: config.businessType || 'restaurant',
      location: config.location || 'Pune',
      scrapeUntilTarget: config.scrapeUntilTarget ?? true,
      minimumQualificationScore: config.minimumQualificationScore ?? 70,
      requireValidPhone: config.requireValidPhone ?? true,
      excludeDuplicates: config.excludeDuplicates ?? true,
      excludeRecentlyContacted: config.excludeRecentlyContacted ?? true,
      excludeBlocked: config.excludeBlocked ?? true,
      excludeOptedOut: config.excludeOptedOut ?? true,
      excludeAlreadyContacted: config.excludeAlreadyContacted ?? true,
      excludeAlreadyReplied: config.excludeAlreadyReplied ?? true,
      excludeCustomers: config.excludeCustomers ?? true,
      excludeLost: config.excludeLost ?? true,
      maxBusinessesToScrapePerRun: config.maxBusinessesToScrapePerRun ?? 500,
      maxPagesPerRun: config.maxPagesPerRun ?? 20,
      maxPipelineRuntimeMinutes: config.maxPipelineRuntimeMinutes ?? 60,
      maxScrapeAttemptsPerSource: config.maxScrapeAttemptsPerSource ?? 3,
      allowPartialOutreach: config.allowPartialOutreach ?? false,
    });

    // Execute in background
    executionPromise.catch((err) => {
      console.error('[AutoSender Cron Trigger] Background Daily Pipeline execution error:', err);
    });

    return NextResponse.json({
      success: true,
      message: 'Daily pipeline triggered successfully via unified orchestrator.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
