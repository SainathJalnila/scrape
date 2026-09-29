import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { Prisma } from '@/generated/client';
import { checkSystemHealth } from '@/services/health.service';
import { classifyError } from '@/lib/error-classifier';
import { logger } from '@/lib/logger';

interface WarningItem {
  id: string;
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  timestamp: string | Date;
  link: string;
  linkLabel?: string;
}

interface FailureRecord {
  id: string;
  time: string;
  jobId?: string;
  businessName?: string;
  businessId?: number;
  category: string;
  error: string;
  isRetryable: boolean;
  actionLink?: string;
}


export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = Number(session.id);
    const isAdmin = session.role === 'SUPERADMIN';
    const { searchParams } = new URL(request.url);

    const campaignId = searchParams.get('campaignId') || searchParams.get('jobId') || undefined;
    const timeRange = searchParams.get('timeRange') || 'all'; // 'all', 'today', '7d', '30d'
    const filterUserId = searchParams.get('userId');

    const targetUserId = (isAdmin && filterUserId) ? parseInt(filterUserId) : (isAdmin ? undefined : userId);

    // Build date condition
    let dateCondition: Date | undefined = undefined;
    const now = new Date();
    if (timeRange === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      dateCondition = startOfDay;
    } else if (timeRange === '7d') {
      dateCondition = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeRange === '30d') {
      dateCondition = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    const businessWhere: Prisma.BusinessWhereInput = {};
    if (targetUserId) {
      businessWhere.userId = targetUserId;
    }
    if (campaignId && campaignId !== 'all') {
      businessWhere.jobId = campaignId;
    }
    if (dateCondition) {
      businessWhere.createdAt = { gte: dateCondition };
    }


    // Parallel execution of count queries and health check
    const [
      discoveredCount,
      analyzedCount,
      qualifiedCount,
      outreachReadyCount,
      recentJobs,
      outreachReadyLeads,
      campaignsList,
      inactiveWebsitesCount,
      recentInactiveWebsites,
      systemHealth
    ] = await Promise.all([
      prisma.business.count({ where: businessWhere }),
      prisma.business.count({
        where: {
          ...businessWhere,
          lastAnalyzedAt: { not: null }
        }
      }),
      prisma.business.count({
        where: {
          ...businessWhere,
          pipelineStage: { in: ['QUALIFIED', 'OUTREACH_READY'] }
        }
      }),
      prisma.business.count({
        where: {
          ...businessWhere,
          pipelineStage: 'OUTREACH_READY'
        }
      }),
      prisma.scrapeJob.findMany({
        where: targetUserId ? { userId: targetUserId } : {},
        take: 6,
        orderBy: [
          { createdAt: 'desc' }
        ]
      }),
      prisma.business.findMany({
        where: {
          ...businessWhere,
          pipelineStage: 'OUTREACH_READY'
        },
        select: {
          id: true,
          name: true,
          slug: true,
          phone: true,
          email: true,
          website: true,
          websiteStatus: true,
          businessScore: true,
          seoScore: true,
          priority: true,
          leadReason: true,
          opportunity: true,
          message: true,
          createdAt: true,
          leadConvertedAt: true,
          category: true,
          city: true
        },
        orderBy: [
          { businessScore: 'desc' },
          { createdAt: 'desc' }
        ],
        take: 6
      }),
      prisma.scrapeJob.findMany({
        where: targetUserId ? { userId: targetUserId } : {},
        select: {
          id: true,
          createdAt: true,
          total: true,
          saved: true,
          status: true
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      prisma.business.count({
        where: {
          ...businessWhere,
          lastAnalyzedAt: { not: null },
          websiteStatus: 'INACTIVE'
        }
      }),
      prisma.business.findMany({
        where: {
          ...businessWhere,
          lastAnalyzedAt: { not: null },
          websiteStatus: 'INACTIVE'
        },
        select: {
          id: true,
          name: true,
          slug: true,
          website: true,
          websiteStatus: true,
          createdAt: true,
          lastAnalyzedAt: true
        },
        take: 4,
        orderBy: { createdAt: 'desc' }
      }),
      checkSystemHealth()
    ]);

    // Calculate conversion rates
    const analysisRate = discoveredCount > 0 ? Math.round((analyzedCount / discoveredCount) * 100) : 0;
    const qualificationRate = analyzedCount > 0 ? Math.round((qualifiedCount / analyzedCount) * 100) : 0;
    const outreachRate = qualifiedCount > 0 ? Math.round((outreachReadyCount / qualifiedCount) * 100) : 0;
    const overallRate = discoveredCount > 0 ? Math.round((outreachReadyCount / discoveredCount) * 100) : 0;

    // Prioritize jobs: RUNNING, FAILED, RETRYING first, then COMPLETED
    const sortedJobs = [...recentJobs].sort((a, b) => {
      const activeStatuses = ['RUNNING', 'FAILED', 'RETRYING'];
      const aIsActive = activeStatuses.includes(a.status);
      const bIsActive = activeStatuses.includes(b.status);
      if (aIsActive && !bIsActive) return -1;
      if (!aIsActive && bIsActive) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    // Format jobs with calculated progress and duration
    const formattedJobs = sortedJobs.slice(0, 5).map(job => {
      const total = job.total || 0;
      const processed = (job.saved || 0) + (job.duplicates || 0);
      let progress = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
      if (job.status === 'COMPLETED') progress = 100;

      const durationMs = new Date(job.updatedAt).getTime() - new Date(job.createdAt).getTime();
      const durationSec = Math.max(1, Math.round(durationMs / 1000));

      return {
        id: job.id,
        type: 'Entity Extraction',
        status: job.status,
        total: job.total,
        saved: job.saved,
        duplicates: job.duplicates,
        progress,
        current: job.current,
        error: job.error,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        durationSec
      };
    });

    // Filter issues: failed jobs and inactive websites
    const failedJobs = formattedJobs.filter(j => j.status === 'FAILED' || !!j.error);
    const warnings: WarningItem[] = [];
    const recentFailures: FailureRecord[] = [];

    for (const fj of failedJobs) {
      const classified = classifyError(fj.error);
      warnings.push({
        id: `job-${fj.id}`,
        type: 'SCRAPE_JOB_FAILURE',
        severity: 'HIGH',
        title: `Job ${fj.id.slice(0, 8)} Execution Error`,
        description: classified.safeMessage || fj.error || 'Extraction job halted unexpectedly.',
        timestamp: fj.updatedAt,
        link: '/extractors',
        linkLabel: 'Inspect Extractors'
      });

      recentFailures.push({
        id: `fail-job-${fj.id}`,
        time: typeof fj.updatedAt === 'string' ? fj.updatedAt : new Date(fj.updatedAt).toISOString(),
        jobId: fj.id.slice(0, 8),
        category: classified.category,
        error: classified.safeMessage,
        isRetryable: classified.isRetryable,
        actionLink: '/extractors',
      });
    }

    if (inactiveWebsitesCount > 0) {
      warnings.push({
        id: 'warning-inactive-sites',
        type: 'INACTIVE_WEBSITES',
        severity: 'MEDIUM',
        title: `${inactiveWebsitesCount} Analyzed Sites Inactive / Unreachable`,
        description: `Analysis detected ${inactiveWebsitesCount} target domain(s) returning unreachable or inactive status. Strong candidates for modern digital revamp solutions.`,
        timestamp: recentInactiveWebsites[0]?.lastAnalyzedAt || new Date().toISOString(),
        link: '/business',
        linkLabel: 'Review Entities'
      });
    }

    for (const inact of recentInactiveWebsites) {
      recentFailures.push({
        id: `fail-site-${inact.id}`,
        time: inact.lastAnalyzedAt ? inact.lastAnalyzedAt.toISOString() : inact.createdAt.toISOString(),
        businessName: inact.name,
        businessId: inact.id,
        category: 'NETWORK',
        error: 'Target domain unreachable or returned non-responsive status during crawl',
        isRetryable: true,
        actionLink: `/business/${inact.slug}`,
      });
    }

    // Add recent errors from logger ring-buffer
    const loggedFailures = logger.getRecentFailures(5);
    for (const lf of loggedFailures) {
      const safeMsg = lf.error?.safeMessage || lf.message;
      if (!recentFailures.some(rf => rf.error === safeMsg)) {
        recentFailures.push({
          id: `log-fail-${lf.timestamp}`,
          time: lf.timestamp,
          category: lf.error?.category || 'UNKNOWN',
          error: safeMsg,
          isRetryable: lf.error?.isRetryable ?? false,
        });
      }
    }

    // Analysis health metrics
    const activeWebsitesCount = Math.max(0, analyzedCount - inactiveWebsitesCount);
    const analysisSuccessRate = analyzedCount > 0 ? Math.round((activeWebsitesCount / analyzedCount) * 100) : 0;

    // Funnel bottleneck analysis
    const bottlenecks = {
      pendingAnalysis: Math.max(0, discoveredCount - analyzedCount),
      unqualifiedCandidates: Math.max(0, analyzedCount - qualifiedCount),
      outreachPending: Math.max(0, qualifiedCount - outreachReadyCount),
      primaryBottleneck:
        (discoveredCount - analyzedCount) > (analyzedCount - qualifiedCount)
          ? 'Website Analysis Pipeline'
          : (analyzedCount - qualifiedCount) > (qualifiedCount - outreachReadyCount)
          ? 'Qualification Thresholds'
          : 'Outreach Synthesis',
    };

    return NextResponse.json({
      kpis: {
        discovered: discoveredCount,
        analyzed: analyzedCount,
        qualified: qualifiedCount,
        outreachReady: outreachReadyCount,
        analysisRate,
        qualificationRate,
        outreachRate,
        overallRate
      },
      funnel: {
        discovered: {
          count: discoveredCount,
          label: 'Discovered',
          stage: 'DISCOVERED',
          nextRate: analysisRate
        },
        analyzed: {
          count: analyzedCount,
          label: 'Analyzed',
          stage: 'ANALYZED',
          nextRate: qualificationRate
        },
        qualified: {
          count: qualifiedCount,
          label: 'Qualified',
          stage: 'QUALIFIED',
          nextRate: outreachRate
        },
        outreachReady: {
          count: outreachReadyCount,
          label: 'Outreach Ready',
          stage: 'OUTREACH_READY',
          nextRate: null
        },
        overallEfficiency: overallRate
      },
      jobs: formattedJobs,
      outreachReadyLeads,
      warnings,
      recentFailures: recentFailures.slice(0, 6),
      systemHealth,
      analysisMetrics: {
        totalAnalyzed: analyzedCount,
        activeWebsites: activeWebsitesCount,
        inactiveWebsites: inactiveWebsitesCount,
        successRate: analysisSuccessRate,
      },
      bottlenecks,
      campaigns: campaignsList.map(c => ({
        id: c.id,
        createdAt: c.createdAt,
        total: c.total,
        saved: c.saved,
        status: c.status
      })),
      appliedFilters: {
        campaignId: campaignId || 'all',
        timeRange
      }
    });
  } catch (error: unknown) {
    console.error('[API /api/dashboard/overview] Error:', error);
    const message = error instanceof Error ? error.message : 'Internal database error';
    return NextResponse.json({
      error: 'Failed to aggregate dashboard overview telemetry',
      details: message
    }, { status: 500 });
  }
}


