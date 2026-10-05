/**
 * P5 — Automated Daily Outreach Pipeline Orchestrator Service
 *
 * Coordinates the full Extractly -> Sandesh funnel:
 * CONFIG_CHECK -> SOURCE_DISCOVERY -> SCRAPE -> DEDUPLICATE -> ANALYZE ->
 * QUALIFY -> SELECT -> GENERATE_MESSAGE -> VALIDATE -> WHATSAPP_CHECK ->
 * SEND -> UPDATE_LIFECYCLE -> UPDATE_ANALYTICS -> SUMMARY
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  PipelineRunStatus,
  PipelineStage,
  PipelineCheckpoint,
  PipelineAlertCode,
  PipelineAlert,
  PipelineExecutionOptions,
  DailyPipelineMetrics,
  DailyPipelineRunResult,
  PipelineContext,
  TargetFulfillmentStatus,
  PipelineStopReason,
  SourceProgressSummary,
  DEFAULT_PIPELINE_TIMEZONE,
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
  StageCheckpointRecord,
  PipelineLeadItem,
} from '@/contracts/daily-pipeline-contract';
import { startScrapeJob } from '@/lib/scraper-core';
import { automatedDiscoveryService } from './automated-discovery.service';
import type { DiscoveryHandoffPayload, TenantSourceConfig } from '@/contracts/automated-discovery-contract';
import { runFullAnalysis } from './business-analyzer.service';
import { qualifyLead } from './lead-qualification.service';
import {
  generatePersonalizedWhatsAppMessage,
  LeadMessageInput,
} from './whatsapp-message-generator.service';
import {
  validateWhatsAppConnection,
} from './campaign-execution.service';
import { handoffBusinessRecordToWhatsApp } from './lead-handoff.service';
import { leadLifecycleService } from './lead-lifecycle.service';
import { LeadLifecycleStatus } from '@/contracts/lead-lifecycle-contract';
import { revenueAnalyticsService } from './revenue-analytics.service';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { pipelineRunService, LockAcquisitionResult } from './pipeline-run.service';
import { deduplicationService } from './deduplication.service';
import { analysisQualificationService } from './analysis-qualification.service';
import { leadSelectionService } from './lead-selection.service';
import { messageGenerationService } from './message-generation.service';
import { whatsappDeliveryService } from './whatsapp-delivery.service';
import { whatsappAvailabilityService } from './whatsapp-availability.service';

/**
 * Helper to get current date formatted in Asia/Kolkata timezone (YYYY-MM-DD)
 */
export function getCurrentISTDate(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_PIPELINE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // returns "YYYY-MM-DD"
}

/**
 * Validates E.164 phone format
 */
function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

export class DailyPipelineService {
  /**
   * Main entrypoint to execute or resume the daily outreach pipeline.
   */
  async executeDailyPipeline(
    options: PipelineExecutionOptions = {}
  ): Promise<DailyPipelineRunResult> {
    const istDate = options.date || getCurrentISTDate();
    const tenantId = pipelineRunService.validateTenant(
      options.tenantId ||
      process.env.SANDESH_TENANT_ID ||
      'c493c7df-3a48-4f49-943a-08788e26dd39'
    );

    const alerts: PipelineAlert[] = [];
    const checkpoints: StageCheckpointRecord[] = [];
    const errors: string[] = [];

    logger.info('PIPELINE_RUN_REQUESTED', `Pipeline run requested for tenant ${tenantId} on ${istDate}`, {
      tenantId,
      runDate: istDate,
      dryRun: Boolean(options.dryRun),
      force: Boolean(options.force),
      eventId: options.eventId,
    });

    const addAlert = (code: keyof typeof PipelineAlertCode, message: string, stage: string, details?: unknown) => {
      const alert: PipelineAlert = {
        code: PipelineAlertCode[code],
        message,
        stage,
        timestamp: new Date().toISOString(),
        details,
      };
      alerts.push(alert);
      logger.warn(code, `[P5 Pipeline Alert] ${message}`, { tenantId, stage, details });
    };

    const recordCheckpoint = (checkpoint: PipelineCheckpoint, meta?: Record<string, unknown>) => {
      checkpoints.push({
        checkpoint,
        timestamp: new Date().toISOString(),
        metadata: meta,
      });
      logger.info(checkpoint, `[P5 Checkpoint] ${checkpoint}`, { tenantId, ...meta });
    };

    // ─────────────────────────────────────────────────────────────
    // STEP 10 & 11: STALE / CRASHED RUN DETECTION & RECOVERY
    // ─────────────────────────────────────────────────────────────
    const staleCheck = await pipelineRunService.detectStaleRun(
      tenantId,
      istDate,
      options.staleThresholdMinutes
    );
    if (staleCheck.isStale && staleCheck.run) {
      await pipelineRunService.recoverStaleRun(staleCheck.run.id, 'FAIL', staleCheck.reason);
      addAlert('PIPELINE_FAILURE', `Recovered stale run ${staleCheck.run.id}: ${staleCheck.reason}`, PipelineStage.START, {
        recoveredRunId: staleCheck.run.id,
      });
    }

    // ─────────────────────────────────────────────────────────────
    // STEP 13: EVENT IDEMPOTENCY CHECK
    // ─────────────────────────────────────────────────────────────
    if (options.eventId) {
      const existingByEvent = await prisma.dailyPipelineRun.findFirst({
        where: {
          tenantId,
          date: istDate,
          metadata: {
            path: '$.eventId',
            equals: options.eventId,
          },
        },
      });

      if (existingByEvent) {
        const msg = `Duplicate event ${options.eventId} already processed (Run ID: ${existingByEvent.id}). Duplicate run prevented.`;
        logger.info('PIPELINE_EVENT_DUPLICATE', msg, {
          tenantId,
          pipelineRunId: existingByEvent.id,
          eventId: options.eventId,
        });

        const completedMetrics = this.mapDbToMetrics(existingByEvent);
        return {
          success:
            existingByEvent.status === PipelineRunStatus.COMPLETED ||
            existingByEvent.status === PipelineRunStatus.PARTIAL,
          pipelineRunId: existingByEvent.id,
          date: istDate,
          tenantId,
          status: existingByEvent.status as PipelineRunStatus,
          currentStage: (existingByEvent.currentStage as any) || PipelineStage.COMPLETE,
          target: existingByEvent.target,
          metrics: completedMetrics,
          checkpoints: (existingByEvent.checkpoints as any) || [],
          alerts: [],
          campaignId: existingByEvent.campaignId || undefined,
          startedAt: existingByEvent.startedAt.toISOString(),
          completedAt: existingByEvent.completedAt?.toISOString(),
          summaryText: this.buildSummaryText(existingByEvent.target, completedMetrics),
          context: pipelineRunService.buildPipelineContext(existingByEvent, options),
        };
      }
    }

    // ─────────────────────────────────────────────────────────────
    // STEP 4: COMPLETED RUN UNIQUENESS CHECK
    // ─────────────────────────────────────────────────────────────
    const existingRun = await prisma.dailyPipelineRun.findFirst({
      where: { tenantId, date: istDate },
      orderBy: { createdAt: 'desc' },
    });

    if (
      existingRun &&
      (existingRun.status === 'COMPLETED' || existingRun.status === 'PARTIAL') &&
      !options.force
    ) {
      const msg = `Daily pipeline for ${istDate} already executed (${existingRun.status}). Duplicate run prevented.`;
      logger.info('PIPELINE_ALREADY_COMPLETED', msg, { pipelineRunId: existingRun.id });
      const completedMetrics = this.mapDbToMetrics(existingRun);
      return {
        success: true,
        pipelineRunId: existingRun.id,
        date: istDate,
        tenantId,
        status: existingRun.status as PipelineRunStatus,
        currentStage: PipelineStage.COMPLETE,
        target: existingRun.target,
        metrics: completedMetrics,
        checkpoints: (existingRun.checkpoints as any) || [],
        alerts: [],
        campaignId: existingRun.campaignId || undefined,
        startedAt: existingRun.startedAt.toISOString(),
        completedAt: existingRun.completedAt?.toISOString(),
        summaryText: this.buildSummaryText(existingRun.target, completedMetrics),
        context: pipelineRunService.buildPipelineContext(existingRun, options),
      };
    }

    // ─────────────────────────────────────────────────────────────
    // STEP 3 & 6: UNIQUE RUN ID & ATOMIC CONCURRENCY LOCK
    // ─────────────────────────────────────────────────────────────
    const candidateRunId =
      options.pipelineRunId ||
      (await pipelineRunService.generatePipelineRunId(tenantId, istDate));

    const lockResult: LockAcquisitionResult = await pipelineRunService.acquireLock(
      tenantId,
      istDate,
      candidateRunId
    );

    if (!lockResult.acquired && !options.force) {
      const msg = `Pipeline execution already in progress for tenant ${tenantId} on ${istDate}. Skipped duplicate run.`;
      addAlert('PIPELINE_FAILURE', msg, PipelineStage.START);

      const existingDb = await prisma.dailyPipelineRun.findFirst({
        where: { tenantId, date: istDate, status: 'RUNNING' },
        orderBy: { startedAt: 'desc' },
      });

      return {
        success: false,
        pipelineRunId: existingDb?.id || candidateRunId,
        date: istDate,
        tenantId,
        status: PipelineRunStatus.RUNNING,
        currentStage: (existingDb?.currentStage as any) || PipelineStage.START,
        target: existingDb?.target || DEFAULT_DAILY_LEAD_TARGET,
        metrics: this.mapDbToMetrics(existingDb),
        checkpoints: (existingDb?.checkpoints as any) || [],
        alerts,
        campaignId: existingDb?.campaignId || undefined,
        startedAt: existingDb?.startedAt ? existingDb.startedAt.toISOString() : new Date().toISOString(),
        summaryText: 'Pipeline run currently in progress by another worker.',
        errors: [msg],
        context: existingDb
          ? pipelineRunService.buildPipelineContext(existingDb, options)
          : undefined,
      };
    }

    const pipelineRunId = candidateRunId;

    const userId = options.userId || 1;
    const autosenderConfig = await prisma.autosenderConfig.findUnique({
      where: { userId },
    });

    // P5.13 Configurable Target & Safety Limits: explicit option > db config > default
    const dailyQualifiedTarget =
      options.dailyQualifiedLeadTarget ??
      options.dailyLeadTarget ??
      autosenderConfig?.dailyQualifiedLeadTarget ??
      autosenderConfig?.dailyOutreachTarget ??
      DEFAULT_DAILY_LEAD_TARGET;

    const maxBusinessesToScrapePerRun =
      options.maxBusinessesToScrapePerRun ??
      autosenderConfig?.maxBusinessesToScrapePerRun ??
      DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN;

    const maxPagesPerRun =
      options.maxPagesPerRun ??
      autosenderConfig?.maxPagesPerRun ??
      DEFAULT_MAX_PAGES_PER_RUN;

    const maxSourcesPerRun =
      options.maxSourcesPerRun ??
      autosenderConfig?.maxSourcesPerRun ??
      DEFAULT_MAX_SOURCES_PER_RUN;

    const maxPipelineRuntimeMinutes =
      options.maxPipelineRuntimeMinutes ??
      autosenderConfig?.maxPipelineRuntimeMinutes ??
      DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES;

    const maxScrapeAttemptsPerSource =
      options.maxScrapeAttemptsPerSource ??
      autosenderConfig?.maxScrapeAttemptsPerSource ??
      DEFAULT_MAX_SCRAPE_ATTEMPTS_PER_SOURCE;

    const allowPartialOutreach =
      options.allowPartialOutreach ??
      autosenderConfig?.allowPartialOutreach ??
      DEFAULT_ALLOW_PARTIAL_OUTREACH;

    const dailySendLimit =
      options.dailySendLimit ??
      autosenderConfig?.dailySendLimit ??
      autosenderConfig?.dailyOutreachTarget ??
      dailyQualifiedTarget;

    const scrapeUntilTarget =
      options.scrapeUntilTarget ??
      autosenderConfig?.scrapeUntilTarget ??
      true;

    const minimumQualificationScore =
      options.minimumQualificationScore ??
      autosenderConfig?.minimumQualificationScore ??
      DEFAULT_MINIMUM_QUALIFICATION_SCORE;

    const scrapeBatchSize =
      options.scrapeBatchSize ??
      autosenderConfig?.scrapeBatchSize ??
      DEFAULT_SCRAPE_BATCH_SIZE;

    const maxAIAnalyses =
      options.maxAIAnalyses ??
      autosenderConfig?.maxAIAnalyses ??
      DEFAULT_MAX_AI_ANALYSES;

    // Initial metrics state
    const metrics: DailyPipelineMetrics = {
      target: dailyQualifiedTarget,
      existingQualified: 0,
      newQualified: 0,
      remainingRequired: dailyQualifiedTarget,
      qualificationRate: 0,
      discovered: 0,
      scraped: 0,
      analyzed: 0,
      qualified: 0,
      whatsappChecked: 0,
      whatsappAvailable: 0,
      whatsappUnavailable: 0,
      sendable: 0,
      selected: 0,
      generated: 0,
      queued: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      replied: 0,
      opportunities: 0,
      customers: 0,
      revenue: 0,
      failed: 0,
      blocked: 0,
      skipped: 0,
      targetStatus: 'PENDING',
      stopReason: undefined,
      maxBusinesses: maxBusinessesToScrapePerRun,
      maxPages: maxPagesPerRun,
      maxSources: maxSourcesPerRun,
      maxRuntime: maxPipelineRuntimeMinutes,
      allowPartialOutreach,
      sourceSummaries: [],
    };

    let currentStage: PipelineStage = PipelineStage.START;
    const campaignId =
      options.campaignId ||
      `Extractly Daily Outreach — ${istDate}`;

    const now = new Date();

    // Create DB run record with RUNNING status & initial heartbeat
    const runRecord = await prisma.dailyPipelineRun.upsert({
      where: { id: pipelineRunId },
      update: {
        status: PipelineRunStatus.RUNNING,
        currentStage,
        target: metrics.target,
        existingQualified: metrics.existingQualified,
        newQualified: metrics.newQualified,
        remainingRequired: metrics.remainingRequired,
        qualificationRate: metrics.qualificationRate,
        targetStatus: metrics.targetStatus,
        maxBusinesses: maxBusinessesToScrapePerRun,
        maxPages: maxPagesPerRun,
        maxSources: maxSourcesPerRun,
        maxRuntime: maxPipelineRuntimeMinutes,
        allowPartialOutreach,
        campaignId,
        lastHeartbeatAt: now,
      },
      create: {
        id: pipelineRunId,
        tenantId,
        userId,
        date: istDate,
        status: PipelineRunStatus.RUNNING,
        currentStage,
        target: metrics.target,
        existingQualified: metrics.existingQualified,
        newQualified: metrics.newQualified,
        remainingRequired: metrics.remainingRequired,
        qualificationRate: metrics.qualificationRate,
        targetStatus: metrics.targetStatus,
        maxBusinesses: maxBusinessesToScrapePerRun,
        maxPages: maxPagesPerRun,
        maxSources: maxSourcesPerRun,
        maxRuntime: maxPipelineRuntimeMinutes,
        allowPartialOutreach,
        campaignId,
        checkpoints: [],
        startedAt: now,
        lastHeartbeatAt: now,
        metadata: {
          options,
          eventId: options.eventId,
          dryRun: Boolean(options.dryRun),
          testMode: Boolean(options.testMode),
        } as any,
      },
    });

    logger.info('PIPELINE_RUN_STARTED', `Pipeline run ${pipelineRunId} started for tenant ${tenantId}`, {
      tenantId,
      pipelineRunId,
      runDate: istDate,
      target: metrics.target,
      lockType: lockResult.lockType,
      safetyLimits: {
        maxBusinessesToScrapePerRun,
        maxPagesPerRun,
        maxSourcesPerRun,
        maxPipelineRuntimeMinutes,
        allowPartialOutreach,
      },
    });

    // Step 9: Start background heartbeat timer
    const stopHeartbeat = pipelineRunService.startHeartbeatTimer(
      pipelineRunId,
      lockResult.lockKey,
      lockResult.lockValue
    );

    // Build Verified PipelineContext
    const pipelineContext: PipelineContext = {
      ...pipelineRunService.buildPipelineContext(runRecord, options),
      maxBusinesses: maxBusinessesToScrapePerRun,
      maxPages: maxPagesPerRun,
      maxSources: maxSourcesPerRun,
      maxRuntime: maxPipelineRuntimeMinutes,
      allowPartialOutreach,
    };

    recordCheckpoint(PipelineCheckpoint.START, {
      runId: pipelineRunId,
      target: metrics.target,
      lockType: lockResult.lockType,
      context: pipelineContext,
    });

    try {
      // ─────────────────────────────────────────────────────────────
      // STAGE 1: CONFIGURATION CHECK (P5.13 Safety & Target Config)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.CONFIG_CHECK;
      await this.updateRunStage(pipelineRunId, currentStage);

      const category = options.category || autosenderConfig?.businessType || 'restaurant';
      const location = options.location || autosenderConfig?.location || 'Pune';
      const requireWebsite = options.requireWebsite ?? autosenderConfig?.onlyWithWebsite ?? false;
      const enableDailyBackfill = options.enableDailyBackfill ?? false;
      const isTestMode = options.testMode || process.env.SEND_MODE === 'test';

      recordCheckpoint(PipelineCheckpoint.CONFIG_CHECKED, {
        target: metrics.target,
        dailyQualifiedLeadTarget: metrics.target,
        maxBusinessesToScrapePerRun,
        maxPagesPerRun,
        maxSourcesPerRun,
        maxPipelineRuntimeMinutes,
        maxScrapeAttemptsPerSource,
        allowPartialOutreach,
        category,
        location,
        requireWebsite,
        enableDailyBackfill,
        isTestMode,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 2: CHECK EXISTING DATABASE FIRST (P5.13 Section 5 & 6)
      // ─────────────────────────────────────────────────────────────
      recordCheckpoint(PipelineCheckpoint.TARGET_CHECK_STARTED, {
        target: metrics.target,
      });

      const existingCheck = await leadSelectionService.getExistingEligibleQualifiedLeads({
        userId,
        tenantId,
        channel: 'WHATSAPP',
        minimumScore: minimumQualificationScore,
        requireValidPhone: options.requireValidPhone ?? autosenderConfig?.requireValidPhone ?? true,
        excludeDuplicates: options.excludeDuplicates ?? autosenderConfig?.excludeDuplicates ?? true,
        excludeRecentlyContacted: options.excludeRecentlyContacted ?? autosenderConfig?.excludeRecentlyContacted ?? true,
        excludeBlocked: options.excludeBlocked ?? autosenderConfig?.excludeBlocked ?? true,
        excludeOptedOut: options.excludeOptedOut ?? autosenderConfig?.excludeOptedOut ?? true,
        excludeAlreadyContacted: options.excludeAlreadyContacted ?? autosenderConfig?.excludeAlreadyContacted ?? true,
        excludeAlreadyReplied: options.excludeAlreadyReplied ?? autosenderConfig?.excludeAlreadyReplied ?? true,
        excludeCustomers: options.excludeCustomers ?? autosenderConfig?.excludeCustomers ?? true,
        excludeLost: options.excludeLost ?? autosenderConfig?.excludeLost ?? true,
      });

      const existingEligibleLeads = existingCheck.eligiblePool;
      metrics.existingQualified = existingEligibleLeads.length;
      metrics.qualified = existingEligibleLeads.length;

      // P6.3: WhatsApp Availability Verification on Existing Qualified Leads
      currentStage = PipelineStage.WHATSAPP_AVAILABILITY_CHECK;
      await this.updateRunStage(pipelineRunId, currentStage);
      recordCheckpoint(PipelineCheckpoint.WHATSAPP_AVAILABILITY_CHECK_STARTED, {
        candidatesCount: existingEligibleLeads.length,
        source: 'EXISTING_QUALIFIED_LEADS',
      });

      const existingAvailMap = await whatsappAvailabilityService.checkBatchAvailability(
        existingEligibleLeads.map((item) => ({
          id: item.business.id,
          phone: item.cleanPhone || item.business.phone,
          city: item.business.city,
          country: item.business.country,
          name: item.business.name,
        })),
        { forceRefresh: false }
      );

      metrics.whatsappChecked += existingEligibleLeads.length;

      const allEligibleQualifiedIds = new Set<number>(existingEligibleLeads.map((item) => item.business.id));
      const allEligibleSendableIds = new Set<number>();

      for (const item of existingEligibleLeads) {
        const checkRes = existingAvailMap.get(item.business.id);
        const status = checkRes?.status || (item.business as any).whatsappStatus;
        if (status === 'AVAILABLE') {
          metrics.whatsappAvailable++;
          allEligibleSendableIds.add(item.business.id);
        } else if (status === 'NOT_AVAILABLE') {
          metrics.whatsappUnavailable++;
        }
      }

      metrics.sendable = allEligibleSendableIds.size;
      metrics.remainingRequired = Math.max(0, metrics.target - metrics.sendable);

      recordCheckpoint(PipelineCheckpoint.WHATSAPP_AVAILABILITY_CHECK_COMPLETED, {
        checked: metrics.whatsappChecked,
        available: metrics.whatsappAvailable,
        unavailable: metrics.whatsappUnavailable,
        sendable: metrics.sendable,
        target: metrics.target,
        remainingRequired: metrics.remainingRequired,
      });

      recordCheckpoint(PipelineCheckpoint.EXISTING_LEADS_COUNTED, {
        existingQualified: metrics.existingQualified,
        whatsappAvailable: metrics.whatsappAvailable,
        sendable: metrics.sendable,
        target: metrics.target,
        remainingRequired: metrics.remainingRequired,
      });

      logger.info('EXISTING_LEADS_CHECKED', `Checked existing database: ${metrics.existingQualified} qualified, ${metrics.sendable} sendable (${metrics.whatsappAvailable} WA Available, ${metrics.whatsappUnavailable} WA Unavailable) against target ${metrics.target}. Shortage: ${metrics.remainingRequired}`, {
        pipelineRunId,
        existingQualified: metrics.existingQualified,
        sendable: metrics.sendable,
        whatsappAvailable: metrics.whatsappAvailable,
        whatsappUnavailable: metrics.whatsappUnavailable,
        target: metrics.target,
        remainingRequired: metrics.remainingRequired,
      });

      const sourceSummaries: SourceProgressSummary[] = [];
      const sourceProgressMap = new Map<string, SourceProgressSummary>();

      const getSourceSummary = (source: TenantSourceConfig, page: number): SourceProgressSummary => {
        const key = `${source.sourceId}_p${page}`;
        let s = sourceProgressMap.get(key);
        if (!s) {
          s = {
            sourceId: source.sourceId,
            sourceName: source.name,
            page,
            businessesDiscovered: 0,
            businessesNew: 0,
            businessesDuplicates: 0,
            businessesAnalyzed: 0,
            businessesQualified: 0,
            status: 'SUCCESS',
            attempts: 0,
          };
          sourceProgressMap.set(key, s);
          sourceSummaries.push(s);
        }
        return s;
      };

      // ─────────────────────────────────────────────────────────────
      // STAGE 3: ADAPTIVE SCRAPING & TARGET FULFILLMENT (P5.13 Section 9-12, 19-21 & P6.3 Sendable Target)
      // ─────────────────────────────────────────────────────────────
      if (metrics.remainingRequired === 0) {
        // Target is already 100% fulfilled by existing sendable qualified leads!
        metrics.targetStatus = TargetFulfillmentStatus.REACHED;
        metrics.stopReason = PipelineStopReason.TARGET_REACHED;
        currentStage = PipelineStage.TARGET_REACHED;
        await this.updateRunStage(pipelineRunId, currentStage);

        recordCheckpoint(PipelineCheckpoint.TARGET_REACHED, {
          target: metrics.target,
          totalQualified: metrics.qualified,
          sendable: metrics.sendable,
          whatsappAvailable: metrics.whatsappAvailable,
          existingQualified: metrics.existingQualified,
          scraped: 0,
          reason: 'Fulfilled by existing eligible database leads with verified WhatsApp numbers. Zero unnecessary scraping performed.',
        });

        logger.info('TARGET_ALREADY_REACHED', `Target fulfilled by existing database leads (${metrics.sendable} sendable >= ${metrics.target}). Skipping scraping completely.`, {
          pipelineRunId,
          target: metrics.target,
          sendable: metrics.sendable,
          existingQualified: metrics.existingQualified,
        });
      } else if (!options.skipScraping) {
        currentStage = PipelineStage.FULFILLING_TARGET;
        await this.updateRunStage(pipelineRunId, currentStage);

        // Load active sources for this tenant (respecting maxSourcesPerRun)
        const rawSources = await automatedDiscoveryService.loadTenantSources(tenantId, options);
        const activeSources = rawSources.slice(0, maxSourcesPerRun);

        let currentSourceIdx = 0;
        let currentPage = 1;
        let totalPagesScraped = 0;
        const pipelineStartTime = Date.now();
        const maxRuntimeMs = maxPipelineRuntimeMinutes * 60 * 1000;
        const accumulatedNewlyQualifiedIds: number[] = [];

        logger.info('ADAPTIVE_SCRAPING_STARTED', `Target fulfillment loop started. Shortage: ${metrics.remainingRequired}. Sources configured: ${activeSources.length}`, {
          pipelineRunId,
          target: metrics.target,
          existingQualified: metrics.existingQualified,
          sendable: metrics.sendable,
          shortage: metrics.remainingRequired,
          activeSources: activeSources.map((s) => s.name),
        });

        // Loop until SENDABLE count >= target OR safety limit reached (P6.3 Section 6)
        while (allEligibleSendableIds.size < metrics.target) {
          // Safety Check 1: Max businesses reached
          if (metrics.scraped >= maxBusinessesToScrapePerRun) {
            metrics.stopReason = PipelineStopReason.MAX_BUSINESSES_REACHED;
            addAlert('SAFETY_LIMIT_REACHED', `Reached maximum scraping limit (${maxBusinessesToScrapePerRun} businesses).`, PipelineStage.FULFILLING_TARGET);
            break;
          }

          // Safety Check 2: Max pages reached
          if (totalPagesScraped >= maxPagesPerRun) {
            metrics.stopReason = PipelineStopReason.MAX_PAGES_REACHED;
            addAlert('SAFETY_LIMIT_REACHED', `Reached maximum pages limit (${maxPagesPerRun} pages).`, PipelineStage.FULFILLING_TARGET);
            break;
          }

          // Safety Check 3: Max runtime reached
          if (Date.now() - pipelineStartTime >= maxRuntimeMs) {
            metrics.stopReason = PipelineStopReason.MAX_RUNTIME_REACHED;
            addAlert('SAFETY_LIMIT_REACHED', `Reached maximum pipeline runtime limit (${maxPipelineRuntimeMinutes} minutes).`, PipelineStage.FULFILLING_TARGET);
            break;
          }

          // Safety Check 4: All sources exhausted
          if (activeSources.length === 0 || currentSourceIdx >= activeSources.length) {
            metrics.stopReason = PipelineStopReason.NO_MORE_CONFIGURED_SOURCES;
            addAlert('INSUFFICIENT_LEADS', `All ${activeSources.length} configured sources have been exhausted without reaching target.`, PipelineStage.FULFILLING_TARGET);
            break;
          }

          const currentSource = activeSources[currentSourceIdx];
          const summary = getSourceSummary(currentSource, currentPage);

          // Operational estimate based on qualification conversion rate
          const shortage = metrics.target - allEligibleQualifiedIds.size;
          const estRate = metrics.qualificationRate > 0 ? metrics.qualificationRate : 20.0;
          const estimatedReq = Math.ceil((shortage / (estRate / 100)) * 1.25);
          const remainingScrapeBudget = maxBusinessesToScrapePerRun - metrics.scraped;
          const batchLimit = Math.max(5, Math.min(50, Math.min(estimatedReq, remainingScrapeBudget)));

          recordCheckpoint(PipelineCheckpoint.SCRAPING_BATCH_STARTED, {
            sourceId: currentSource.sourceId,
            page: currentPage,
            batchTarget: batchLimit,
            shortage,
            totalQualified: allEligibleQualifiedIds.size,
          });

          summary.attempts++;
          const batchResult = await automatedDiscoveryService.executeSingleSource(
            currentSource,
            pipelineContext,
            userId,
            batchLimit,
            options,
            currentPage
          );

          totalPagesScraped++;

          if (batchResult.status === 'FAILED' || batchResult.status === 'TIMEOUT') {
            summary.status = 'FAILED';
            summary.error = batchResult.error;
            addAlert('SCRAPER_FAILURE', `Source ${currentSource.name} failed on page ${currentPage}: ${batchResult.error}`, PipelineStage.SCRAPING);
            // Move to next configured source
            currentSourceIdx++;
            currentPage = 1;
            continue;
          }

          if (batchResult.recordsStored === 0) {
            summary.status = 'EXHAUSTED';
            // Move to next configured source
            currentSourceIdx++;
            currentPage = 1;
            continue;
          }

          const rawBizIds = batchResult.businessIds;
          metrics.scraped += rawBizIds.length;
          metrics.discovered += batchResult.recordsFound;
          summary.businessesDiscovered += rawBizIds.length;

          recordCheckpoint(PipelineCheckpoint.SCRAPING_BATCH_COMPLETED, {
            sourceId: currentSource.sourceId,
            page: currentPage,
            scrapedInBatch: rawBizIds.length,
            totalScraped: metrics.scraped,
          });

          // Deduplication for newly discovered businesses
          const dedupResult = await deduplicationService.executeDeduplication({
            pipelineRunId,
            tenantId,
            runDate: istDate,
            userId,
            target: metrics.target,
            candidateBusinessIds: rawBizIds,
          });

          metrics.skipped += dedupResult.metrics.duplicates + dedupResult.metrics.alreadyContacted;
          metrics.blocked += dedupResult.metrics.blocked + dedupResult.metrics.optedOut;
          summary.businessesDuplicates += dedupResult.metrics.duplicates;
          summary.businessesNew += dedupResult.eligibleBusinessIds.length;

          recordCheckpoint(PipelineCheckpoint.DEDUPLICATION_COMPLETED, {
            eligibleCandidates: dedupResult.eligibleBusinessIds.length,
            duplicates: dedupResult.metrics.duplicates,
          });

          // Analysis & Lead Qualification on new eligible candidates
          if (dedupResult.eligibleBusinessIds.length > 0) {
            const analysisRes = await analysisQualificationService.executeAnalysisAndQualification({
              pipelineRunId,
              tenantId,
              runDate: istDate,
              target: metrics.target,
              userId,
              candidateBusinessIds: dedupResult.eligibleBusinessIds,
            });

            metrics.analyzed += analysisRes.analyzedCount;
            summary.businessesAnalyzed += analysisRes.analyzedCount;
            summary.businessesQualified += analysisRes.qualifiedCount;

            recordCheckpoint(PipelineCheckpoint.ANALYSIS_BATCH_COMPLETED, {
              analyzedInBatch: analysisRes.analyzedCount,
              totalAnalyzed: metrics.analyzed,
            });

            recordCheckpoint(PipelineCheckpoint.QUALIFICATION_BATCH_COMPLETED, {
              qualifiedInBatch: analysisRes.qualifiedCount,
              qualifiedBusinessIds: analysisRes.qualifiedBusinessIds,
            });

            // Re-verify newly qualified leads against canonical campaign eligibility rules
            if (analysisRes.qualifiedBusinessIds.length > 0) {
              const newEligibleCheck = await leadSelectionService.getExistingEligibleQualifiedLeads({
                userId,
                tenantId,
                channel: 'WHATSAPP',
                candidateQualifiedBusinessIds: analysisRes.qualifiedBusinessIds,
                minimumScore: minimumQualificationScore,
                requireValidPhone: options.requireValidPhone ?? autosenderConfig?.requireValidPhone ?? true,
                excludeDuplicates: options.excludeDuplicates ?? autosenderConfig?.excludeDuplicates ?? true,
                excludeRecentlyContacted: options.excludeRecentlyContacted ?? autosenderConfig?.excludeRecentlyContacted ?? true,
                excludeBlocked: options.excludeBlocked ?? autosenderConfig?.excludeBlocked ?? true,
                excludeOptedOut: options.excludeOptedOut ?? autosenderConfig?.excludeOptedOut ?? true,
                excludeAlreadyContacted: options.excludeAlreadyContacted ?? autosenderConfig?.excludeAlreadyContacted ?? true,
                excludeAlreadyReplied: options.excludeAlreadyReplied ?? autosenderConfig?.excludeAlreadyReplied ?? true,
                excludeCustomers: options.excludeCustomers ?? autosenderConfig?.excludeCustomers ?? true,
                excludeLost: options.excludeLost ?? autosenderConfig?.excludeLost ?? true,
              });

              for (const item of newEligibleCheck.eligiblePool) {
                if (!allEligibleQualifiedIds.has(item.business.id)) {
                  allEligibleQualifiedIds.add(item.business.id);
                  accumulatedNewlyQualifiedIds.push(item.business.id);
                }
              }

              // P6.3: WhatsApp Number Availability Check on Newly Qualified Leads
              const batchAvailResults = await whatsappAvailabilityService.checkBatchAvailability(
                newEligibleCheck.eligiblePool.map((item) => ({
                  id: item.business.id,
                  phone: item.cleanPhone || item.business.phone,
                  city: item.business.city,
                  country: item.business.country,
                  name: item.business.name,
                })),
                { forceRefresh: false }
              );

              metrics.whatsappChecked += newEligibleCheck.eligiblePool.length;

              for (const item of newEligibleCheck.eligiblePool) {
                const avail = batchAvailResults.get(item.business.id);
                const status = avail?.status || (item.business as any).whatsappStatus;
                if (status === 'AVAILABLE') {
                  metrics.whatsappAvailable++;
                  allEligibleSendableIds.add(item.business.id);
                } else if (status === 'NOT_AVAILABLE') {
                  metrics.whatsappUnavailable++;
                }
              }
            }
          }

          // Recalculate target metrics after batch
          metrics.newQualified = accumulatedNewlyQualifiedIds.length;
          metrics.qualified = allEligibleQualifiedIds.size;
          metrics.sendable = allEligibleSendableIds.size;
          metrics.remainingRequired = Math.max(0, metrics.target - metrics.sendable);
          metrics.qualificationRate =
            metrics.analyzed > 0
              ? parseFloat(((metrics.newQualified / metrics.analyzed) * 100).toFixed(2))
              : 0.0;

          recordCheckpoint(PipelineCheckpoint.TARGET_RECALCULATED, {
            totalQualified: metrics.qualified,
            sendable: metrics.sendable,
            whatsappChecked: metrics.whatsappChecked,
            whatsappAvailable: metrics.whatsappAvailable,
            whatsappUnavailable: metrics.whatsappUnavailable,
            existingQualified: metrics.existingQualified,
            newQualified: metrics.newQualified,
            remainingRequired: metrics.remainingRequired,
            qualificationRate: metrics.qualificationRate,
            source: currentSource.sourceId,
            page: currentPage,
          });

          // Real-time intermediate DB update for checkpointing and UI visibility
          await prisma.dailyPipelineRun.update({
            where: { id: pipelineRunId },
            data: {
              scraped: metrics.scraped,
              discovered: metrics.discovered,
              analyzed: metrics.analyzed,
              qualified: metrics.qualified,
              existingQualified: metrics.existingQualified,
              newQualified: metrics.newQualified,
              remainingRequired: metrics.remainingRequired,
              qualificationRate: metrics.qualificationRate,
              whatsappChecked: metrics.whatsappChecked,
              whatsappAvailable: metrics.whatsappAvailable,
              whatsappUnavailable: metrics.whatsappUnavailable,
              sendable: metrics.sendable,
            },
          }).catch(() => null);

          // Check if sendable target fulfilled mid-batch
          if (allEligibleSendableIds.size >= metrics.target) {
            metrics.targetStatus = TargetFulfillmentStatus.REACHED;
            metrics.stopReason = PipelineStopReason.TARGET_REACHED;
            currentStage = PipelineStage.TARGET_REACHED;
            await this.updateRunStage(pipelineRunId, currentStage);

            recordCheckpoint(PipelineCheckpoint.TARGET_REACHED, {
              target: metrics.target,
              sendable: metrics.sendable,
              whatsappAvailable: metrics.whatsappAvailable,
              totalQualified: metrics.qualified,
              existingQualified: metrics.existingQualified,
              newQualified: metrics.newQualified,
            });

            logger.info('TARGET_REACHED', `Daily sendable qualified lead target satisfied (${metrics.sendable}/${metrics.target}). Halting discovery.`, {
              pipelineRunId,
              target: metrics.target,
              sendable: metrics.sendable,
              totalQualified: metrics.qualified,
            });
            break; // Stop scraping immediately. Do not overscrape!
          }

          // Advance to next page or rotate source
          currentPage++;
          if (currentPage > (currentSource.maxPages || 5)) {
            currentSourceIdx++;
            currentPage = 1;
          }
        }

        // Post-loop status determination based on SENDABLE qualified leads (Section 5 & 6)
        if (metrics.sendable >= metrics.target) {
          metrics.targetStatus = TargetFulfillmentStatus.REACHED;
          if (!metrics.stopReason) metrics.stopReason = PipelineStopReason.TARGET_REACHED;
        } else if (metrics.sendable > 0) {
          metrics.targetStatus = TargetFulfillmentStatus.PARTIAL;
          if (!metrics.stopReason) metrics.stopReason = PipelineStopReason.NO_MORE_CONFIGURED_SOURCES;

          recordCheckpoint(PipelineCheckpoint.TARGET_NOT_REACHED, {
            qualified: metrics.qualified,
            sendable: metrics.sendable,
            target: metrics.target,
            shortage: metrics.remainingRequired,
            stopReason: metrics.stopReason,
          });
        } else {
          metrics.targetStatus = TargetFulfillmentStatus.NOT_REACHED;
          if (!metrics.stopReason) metrics.stopReason = PipelineStopReason.ZERO_QUALIFIED_LEADS;

          recordCheckpoint(PipelineCheckpoint.TARGET_NOT_REACHED, {
            qualified: metrics.qualified,
            sendable: 0,
            target: metrics.target,
            stopReason: metrics.stopReason,
          });
        }

        metrics.sourceSummaries = sourceSummaries;
      } else {
        // Scraping skipped via options
        metrics.sourceSummaries = [];
        if (metrics.sendable >= metrics.target) {
          metrics.targetStatus = TargetFulfillmentStatus.REACHED;
          metrics.stopReason = PipelineStopReason.TARGET_REACHED;
        } else if (metrics.sendable > 0) {
          metrics.targetStatus = TargetFulfillmentStatus.PARTIAL;
          metrics.stopReason = PipelineStopReason.NO_MORE_CONFIGURED_SOURCES;
        } else {
          metrics.targetStatus = TargetFulfillmentStatus.NOT_REACHED;
          metrics.stopReason = PipelineStopReason.ZERO_QUALIFIED_LEADS;
        }
      }

      // ─────────────────────────────────────────────────────────────
      // STAGE 4: FINAL OUTREACH DECISION (P5.13 & P6.3 Section 5 Target Logic)
      // ─────────────────────────────────────────────────────────────
      const isSendableTargetSatisfied = metrics.sendable >= metrics.target;
      if (!isSendableTargetSatisfied) {
        const partialMessage = `${metrics.target} qualified leads were requested, but only ${metrics.sendable} qualified leads with available WhatsApp numbers were found.`;

        if (!allowPartialOutreach) {
          logger.warn('PARTIAL_OUTREACH_HALTED', partialMessage, {
            pipelineRunId,
            tenantId,
            target: metrics.target,
            qualified: metrics.qualified,
            sendable: metrics.sendable,
            shortage: metrics.remainingRequired,
            stopReason: metrics.stopReason,
          });

          addAlert('INSUFFICIENT_LEADS', partialMessage, PipelineStage.SELECTION, {
            target: metrics.target,
            qualified: metrics.qualified,
            whatsappAvailable: metrics.whatsappAvailable,
            whatsappUnavailable: metrics.whatsappUnavailable,
            sendable: metrics.sendable,
            shortage: metrics.remainingRequired,
            stopReason: metrics.stopReason,
          });

          return await this.finalizePipelineRun(
            pipelineRunId,
            PipelineRunStatus.PARTIAL,
            PipelineStage.COMPLETE,
            metrics,
            checkpoints,
            alerts,
            campaignId,
            [partialMessage],
            undefined,
            pipelineContext
          );
        } else {
          // allowPartialOutreach is explicitly enabled
          if (metrics.sendable === 0) {
            const msg = `Zero qualified leads with available WhatsApp numbers were found on ${istDate}. Outreach halted.`;
            addAlert('INSUFFICIENT_LEADS', msg, PipelineStage.SELECTION);
            return await this.finalizePipelineRun(
              pipelineRunId,
              PipelineRunStatus.PARTIAL,
              PipelineStage.COMPLETE,
              metrics,
              checkpoints,
              alerts,
              campaignId,
              [msg],
              undefined,
              pipelineContext
            );
          }

          logger.info('PARTIAL_OUTREACH_PROCEEDING', `allowPartialOutreach is enabled. Proceeding with ${metrics.sendable} sendable leads against target ${metrics.target}.`, {
            pipelineRunId,
            tenantId,
            sendable: metrics.sendable,
            qualified: metrics.qualified,
            target: metrics.target,
          });
        }
      }

      // ─────────────────────────────────────────────────────────────
      // STAGE 5: DAILY LEAD SELECTION & TARGET CONTROL (P5.6 / P6.3 Sendable Pool)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.SELECTION;
      await this.updateRunStage(pipelineRunId, currentStage);

      const candidateSendableIds = Array.from(allEligibleSendableIds);
      const selectionLimit = Math.min(candidateSendableIds.length, dailySendLimit, metrics.target);
      const selectionHandoff = await leadSelectionService.executeLeadSelection({
        pipelineRunId,
        tenantId,
        runDate: istDate,
        dailyLeadTarget: selectionLimit,
        userId,
        campaignId,
        candidateQualifiedBusinessIds: candidateSendableIds,
      });

      metrics.selected = selectionHandoff.selectedCount;

      recordCheckpoint(PipelineCheckpoint.SELECTION_COMPLETED, {
        target: selectionHandoff.target,
        qualifiedPool: selectionHandoff.metrics.qualifiedPool,
        eligible: selectionHandoff.metrics.eligible,
        selected: selectionHandoff.selectedCount,
        reserve: selectionHandoff.metrics.reserve,
        excludedAlreadyContacted: selectionHandoff.metrics.excludedAlreadyContacted,
        excludedNotContactable: selectionHandoff.metrics.excludedNotContactable,
        status: selectionHandoff.status,
        leadIds: selectionHandoff.leadIds,
      });

      if (selectionHandoff.selectedCount === 0) {
        const msg = `Zero qualified leads selected for outreach on ${istDate}.`;
        addAlert('INSUFFICIENT_LEADS', msg, PipelineStage.SELECTION);
        return await this.finalizePipelineRun(
          pipelineRunId,
          PipelineRunStatus.PARTIAL,
          PipelineStage.COMPLETE,
          metrics,
          checkpoints,
          alerts,
          campaignId,
          [msg],
          undefined,
          pipelineContext
        );
      }

      if (selectionHandoff.selectedCount < metrics.target) {
        addAlert(
          'INSUFFICIENT_LEADS',
          `Selected ${selectionHandoff.selectedCount} leads against target ${metrics.target}. Prioritizing quality over quantity.`,
          PipelineStage.SELECTION,
          { selected: selectionHandoff.selectedCount, target: metrics.target }
        );
      }

      // Fetch selected businesses in the exact ranked order
      const selectedBusinesses = await prisma.business.findMany({
        where: { id: { in: selectionHandoff.leadIds } },
      });
      const businessMap = new Map(selectedBusinesses.map((b) => [b.id, b]));

      recordCheckpoint(PipelineCheckpoint.OUTREACH_STARTED, {
        selectedCount: selectionHandoff.selectedCount,
        target: metrics.target,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 8 & 9: MESSAGE GENERATION & VALIDATION (P5.7)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.MESSAGE_GENERATION;
      await this.updateRunStage(pipelineRunId, currentStage);

      const msgHandoff = await messageGenerationService.generateMessagesForSelectedLeads({
        pipelineRunId,
        tenantId,
        runDate: istDate,
        leadIds: selectionHandoff.leadIds,
        userId,
        campaignId,
        useAI: true,
      });

      metrics.generated = msgHandoff.generatedCount;

      const validatedLeadBatch: PipelineLeadItem[] = [];
      for (const item of msgHandoff.readyToSendLeads) {
        const lead = businessMap.get(item.businessId);
        if (!lead) continue;
        validatedLeadBatch.push({
          id: lead.id,
          name: lead.name,
          phone: lead.phone || '',
          normalizedPhone: item.normalizedPhone,
          website: lead.website,
          category: lead.category,
          city: lead.city,
          opportunity: lead.opportunity,
          businessScore: lead.businessScore,
          pipelineStage: lead.pipelineStage,
          isHotLead: Boolean(lead.isHotLead),
          message: item.message,
          valid: true,
          jobId: lead.jobId || undefined,
        });
      }

      // STEP 19: OPTIONAL BACKFILL IF ENABLED
      if (enableDailyBackfill && validatedLeadBatch.length < metrics.target && selectionHandoff.reserveLeads.length > 0) {
        const remainingDeficit = metrics.target - validatedLeadBatch.length;
        const reserveIds = selectionHandoff.reserveLeads.slice(0, remainingDeficit).map((r) => r.businessId);
        if (reserveIds.length > 0) {
          const backfillHandoff = await messageGenerationService.generateMessagesForSelectedLeads({
            pipelineRunId,
            tenantId,
            runDate: istDate,
            leadIds: reserveIds,
            userId,
            campaignId,
            useAI: true,
          });

          const backfillBusinesses = await prisma.business.findMany({
            where: { id: { in: reserveIds } },
          });
          const backfillMap = new Map(backfillBusinesses.map((b) => [b.id, b]));

          for (const item of backfillHandoff.readyToSendLeads) {
            const bLead = backfillMap.get(item.businessId);
            if (!bLead) continue;
            validatedLeadBatch.push({
              id: bLead.id,
              name: bLead.name,
              phone: bLead.phone || '',
              normalizedPhone: item.normalizedPhone,
              website: bLead.website,
              category: bLead.category,
              city: bLead.city,
              opportunity: bLead.opportunity,
              businessScore: bLead.businessScore,
              pipelineStage: bLead.pipelineStage,
              isHotLead: Boolean(bLead.isHotLead),
              message: item.message,
              valid: true,
              jobId: bLead.jobId || undefined,
            });
            metrics.generated++;
            metrics.selected++;
            if (validatedLeadBatch.length >= metrics.target) break;
          }
        }
      }

      recordCheckpoint(PipelineCheckpoint.MESSAGE_GENERATION_COMPLETED, {
        generated: metrics.generated,
        validated: validatedLeadBatch.length,
        rejected: msgHandoff.rejectedCount,
        costTracking: msgHandoff.costTracking,
      });

      recordCheckpoint(PipelineCheckpoint.MESSAGE_VALIDATION_COMPLETED, {
        validatedCount: validatedLeadBatch.length,
        target: metrics.target,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 10: WHATSAPP CONNECTION VERIFICATION (P5.8)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.WHATSAPP_CHECK;
      await this.updateRunStage(pipelineRunId, currentStage);

      const connCheck = await whatsappDeliveryService.checkConnection({
        tenantId,
        apiUrl: options.apiUrl,
        apiKey: options.apiKey,
        testMode: isTestMode,
      });

      if (!connCheck.isConnected && !isTestMode) {
        const msg = `WhatsApp connection check failed: ${connCheck.status} (${connCheck.error || 'No active connected session'}). Outreach queued in WAITING_FOR_CONNECTION state.`;
        addAlert('WHATSAPP_DISCONNECTED', msg, PipelineStage.WHATSAPP_CHECK);
        metrics.blocked = validatedLeadBatch.length;

        return await this.finalizePipelineRun(
          pipelineRunId,
          PipelineRunStatus.BLOCKED,
          PipelineStage.WHATSAPP_CHECK,
          metrics,
          checkpoints,
          alerts,
          campaignId,
          [msg]
        );
      }

      recordCheckpoint(PipelineCheckpoint.WHATSAPP_VERIFIED, {
        connectionId: connCheck.connectionId,
        status: connCheck.status,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 11: WHATSAPP QUEUE & SENDING (P5.8 Delivery Engine)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.SENDING;
      await this.updateRunStage(pipelineRunId, currentStage);

      const deliveryHandoff = await whatsappDeliveryService.deliverValidatedMessages({
        pipelineRunId,
        tenantId,
        campaignId,
        runDate: istDate,
        messages: validatedLeadBatch.map((lead) => ({
          tenantId,
          pipelineRunId,
          leadId: lead.id,
          businessId: lead.id,
          messageId: `msg_${pipelineRunId}_${lead.id}`,
          recipient: {
            phone: lead.normalizedPhone || lead.phone,
            name: lead.name,
          },
          message: lead.message || '',
          campaignId,
          businessName: lead.name,
        })),
        policy: {
          dailyLimit: metrics.target,
          testMode: isTestMode || Boolean(options.dryRun),
        },
      });

      metrics.queued = deliveryHandoff.metrics.queued;
      metrics.sent = deliveryHandoff.metrics.sent;
      metrics.failed += deliveryHandoff.metrics.failed;
      metrics.skipped += deliveryHandoff.metrics.skipped;

      recordCheckpoint(PipelineCheckpoint.SEND_QUEUED, { queued: metrics.queued });
      recordCheckpoint(PipelineCheckpoint.SEND_COMPLETED, {
        sent: metrics.sent,
        failed: metrics.failed,
        skipped: metrics.skipped,
        report: deliveryHandoff.report,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 12: TRACK OUTCOMES & ANALYTICS UPDATE (Step 30)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.ANALYTICS_UPDATE;
      await this.updateRunStage(pipelineRunId, currentStage);

      // Query real-time attribution / funnel metrics for today
      try {
        const overview = await revenueAnalyticsService.getOverviewMetrics({
          tenantId,
          campaignId,
          timeRange: 'today',
        });

        metrics.delivered = overview.kpiCards.delivered || metrics.sent;
        metrics.read = overview.kpiCards.read || 0;
        metrics.replied = overview.kpiCards.replies || 0;
        metrics.opportunities = overview.kpiCards.opportunities || 0;
        metrics.customers = overview.kpiCards.customers || 0;
        metrics.revenue = typeof overview.kpiCards.revenue === 'number' ? overview.kpiCards.revenue : 0;
      } catch (analyticsErr: any) {
        logger.warn('ANALYTICS_WARNING', `Could not refresh analytics: ${analyticsErr.message}`);
      }

      recordCheckpoint(PipelineCheckpoint.ANALYTICS_COMPLETED, {
        replies: metrics.replied,
        opportunities: metrics.opportunities,
        customers: metrics.customers,
        revenue: metrics.revenue,
      });

      // ─────────────────────────────────────────────────────────────
      // FINAL STATUS DETERMINATION (Step 6, 29)
      // ─────────────────────────────────────────────────────────────
      let finalStatus: PipelineRunStatus = PipelineRunStatus.COMPLETED;
      if (metrics.targetStatus === TargetFulfillmentStatus.PARTIAL || metrics.sent < metrics.target) {
        finalStatus = PipelineRunStatus.PARTIAL;
      } else if (metrics.sent === 0 && metrics.target > 0) {
        finalStatus = PipelineRunStatus.FAILED;
      }

      return await this.finalizePipelineRun(
        pipelineRunId,
        finalStatus,
        PipelineStage.COMPLETE,
        metrics,
        checkpoints,
        alerts,
        campaignId,
        errors,
        undefined,
        pipelineContext
      );
    } catch (unhandledErr: any) {
      const errMsg = unhandledErr?.message || String(unhandledErr);
      errors.push(errMsg);
      addAlert('PIPELINE_FAILURE', `Unhandled pipeline crash: ${errMsg}`, currentStage);

      return await this.finalizePipelineRun(
        pipelineRunId,
        PipelineRunStatus.FAILED,
        currentStage,
        metrics,
        checkpoints,
        alerts,
        campaignId,
        errors,
        errMsg,
        pipelineContext
      );
    } finally {
      if (stopHeartbeat) {
        stopHeartbeat();
      }
      if (lockResult && lockResult.acquired) {
        await pipelineRunService.releaseLock(
          lockResult.lockKey,
          lockResult.lockValue || '',
          lockResult.lockType,
          tenantId,
          pipelineRunId,
          istDate
        );
      }
    }
  }

  /**
   * Helper to persist stage progress
   */
  private async updateRunStage(pipelineRunId: string, currentStage: PipelineStage) {
    await prisma.dailyPipelineRun.update({
      where: { id: pipelineRunId },
      data: { currentStage },
    }).catch(() => null);
  }

  /**
   * Helper to persist completion and construct summary
   */
  private async finalizePipelineRun(
    pipelineRunId: string,
    status: PipelineRunStatus,
    currentStage: PipelineStage,
    metrics: DailyPipelineMetrics,
    checkpoints: StageCheckpointRecord[],
    alerts: PipelineAlert[],
    campaignId?: string,
    errors: string[] = [],
    errorDetail?: string,
    context?: PipelineContext
  ): Promise<DailyPipelineRunResult> {
    const completedAt = new Date();
    const summaryText = this.buildSummaryText(metrics.target, metrics);

    const record = await prisma.dailyPipelineRun.update({
      where: { id: pipelineRunId },
      data: {
        status,
        currentStage,
        target: metrics.target,
        existingQualified: metrics.existingQualified,
        newQualified: metrics.newQualified,
        remainingRequired: metrics.remainingRequired,
        qualificationRate: metrics.qualificationRate,
        targetStatus: metrics.targetStatus,
        stopReason: metrics.stopReason,
        maxBusinesses: metrics.maxBusinesses,
        maxPages: metrics.maxPages,
        maxSources: metrics.maxSources,
        maxRuntime: metrics.maxRuntime,
        allowPartialOutreach: metrics.allowPartialOutreach,
        discovered: metrics.discovered,
        scraped: metrics.scraped,
        analyzed: metrics.analyzed,
        qualified: metrics.qualified,
        whatsappChecked: metrics.whatsappChecked,
        whatsappAvailable: metrics.whatsappAvailable,
        whatsappUnavailable: metrics.whatsappUnavailable,
        sendable: metrics.sendable,
        selected: metrics.selected,
        generated: metrics.generated,
        queued: metrics.queued,
        sent: metrics.sent,
        delivered: metrics.delivered,
        read: metrics.read,
        replied: metrics.replied,
        opportunities: metrics.opportunities,
        customers: metrics.customers,
        revenue: metrics.revenue,
        failed: metrics.failed,
        blocked: metrics.blocked,
        skipped: metrics.skipped,
        campaignId,
        completedAt,
        error: errorDetail || (errors.length > 0 ? errors.join('; ') : null),
        checkpoints: checkpoints as any,
        metadata: {
          alerts,
          errors,
          sourceSummaries: metrics.sourceSummaries,
        } as any,
      },
    });

    const isSuccess = status === PipelineRunStatus.COMPLETED || status === PipelineRunStatus.PARTIAL;

    logger.info(
      isSuccess ? 'PIPELINE_COMPLETED' : 'PIPELINE_FAILED',
      `Pipeline ${pipelineRunId} finished with status ${status} (Target: ${metrics.targetStatus}, StopReason: ${metrics.stopReason})`,
      {
        pipelineRunId,
        status,
        targetStatus: metrics.targetStatus,
        stopReason: metrics.stopReason,
        metrics,
      }
    );

    return {
      success: isSuccess,
      pipelineRunId,
      date: record.date,
      tenantId: record.tenantId,
      status,
      currentStage,
      target: metrics.target,
      targetStatus: metrics.targetStatus,
      stopReason: metrics.stopReason,
      qualificationRate: metrics.qualificationRate,
      metrics,
      checkpoints,
      alerts,
      campaignId,
      startedAt: record.startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      summaryText,
      errors: errors.length > 0 ? errors : undefined,
      context,
      sourceSummaries: metrics.sourceSummaries,
    };
  }

  /**
   * Builds the formatted P5.13 & P6.3 daily summary
   */
  public buildSummaryText(target: number, m: DailyPipelineMetrics): string {
    return [
      'Daily Outreach Summary (P6.3 WhatsApp Verification & Target Control)',
      '',
      `Target:                  ${target}`,
      `Discovered:              ${m.discovered}`,
      `Scraped:                 ${m.scraped}`,
      `Analyzed:                ${m.analyzed}`,
      `Qualified:               ${m.qualified}`,
      `WhatsApp Checked:        ${m.whatsappChecked}`,
      `WhatsApp Available:      ${m.whatsappAvailable}`,
      `WhatsApp Unavailable:    ${m.whatsappUnavailable}`,
      `Sendable:                ${m.sendable}`,
      `Selected:                ${m.selected}`,
      `Queued:                  ${m.queued}`,
      `Sent:                    ${m.sent}`,
      `Delivered:               ${m.delivered}`,
      `Replies:                 ${m.replied}`,
      `Target Status:           ${m.targetStatus || 'UNKNOWN'}`,
      `Stop Reason:             ${m.stopReason || 'N/A'}`,
      `Revenue:                 ₹${m.revenue.toLocaleString('en-IN')}`,
    ].join('\n');
  }

  /**
   * Maps Prisma database record to DailyPipelineMetrics
   */
  private mapDbToMetrics(db: any): DailyPipelineMetrics {
    if (!db) {
      return {
        target: DEFAULT_DAILY_LEAD_TARGET,
        existingQualified: 0,
        newQualified: 0,
        remainingRequired: DEFAULT_DAILY_LEAD_TARGET,
        qualificationRate: 0,
        discovered: 0,
        scraped: 0,
        analyzed: 0,
        qualified: 0,
        whatsappChecked: 0,
        whatsappAvailable: 0,
        whatsappUnavailable: 0,
        sendable: 0,
        selected: 0,
        generated: 0,
        queued: 0,
        sent: 0,
        delivered: 0,
        read: 0,
        replied: 0,
        opportunities: 0,
        customers: 0,
        revenue: 0,
        failed: 0,
        blocked: 0,
        skipped: 0,
        targetStatus: 'PENDING',
        stopReason: undefined,
        maxBusinesses: DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN,
        maxPages: DEFAULT_MAX_PAGES_PER_RUN,
        maxSources: DEFAULT_MAX_SOURCES_PER_RUN,
        maxRuntime: DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES,
        allowPartialOutreach: DEFAULT_ALLOW_PARTIAL_OUTREACH,
        sourceSummaries: [],
      };
    }
    return {
      target: db.target ?? DEFAULT_DAILY_LEAD_TARGET,
      existingQualified: db.existingQualified ?? 0,
      newQualified: db.newQualified ?? 0,
      remainingRequired: db.remainingRequired ?? 0,
      qualificationRate: db.qualificationRate ?? 0,
      discovered: db.discovered ?? 0,
      scraped: db.scraped ?? 0,
      analyzed: db.analyzed ?? 0,
      qualified: db.qualified ?? 0,
      whatsappChecked: db.whatsappChecked ?? db.qualified ?? 0,
      whatsappAvailable: db.whatsappAvailable ?? db.selected ?? 0,
      whatsappUnavailable: db.whatsappUnavailable ?? 0,
      sendable: db.sendable ?? db.selected ?? 0,
      selected: db.selected ?? 0,
      generated: db.generated ?? 0,
      queued: db.queued ?? 0,
      sent: db.sent ?? 0,
      delivered: db.delivered ?? 0,
      read: db.read ?? 0,
      replied: db.replied ?? 0,
      opportunities: db.opportunities ?? 0,
      customers: db.customers ?? 0,
      revenue: db.revenue ?? 0,
      failed: db.failed ?? 0,
      blocked: db.blocked ?? 0,
      skipped: db.skipped ?? 0,
      targetStatus: db.targetStatus ?? 'PENDING',
      stopReason: db.stopReason ?? undefined,
      maxBusinesses: db.maxBusinesses ?? DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN,
      maxPages: db.maxPages ?? DEFAULT_MAX_PAGES_PER_RUN,
      maxSources: db.maxSources ?? DEFAULT_MAX_SOURCES_PER_RUN,
      maxRuntime: db.maxRuntime ?? DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES,
      allowPartialOutreach: db.allowPartialOutreach ?? false,
      sourceSummaries: db.metadata?.sourceSummaries || [],
    };
  }

  /**
   * Retrieves today's run or recent runs for dashboard presentation
   */
  async getRuns(tenantId?: string, limit = 10) {
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;

    return await prisma.dailyPipelineRun.findMany({
      where,
      orderBy: { startedAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Retrieves a single run by ID
   */
  async getRunById(runId: string) {
    return await prisma.dailyPipelineRun.findUnique({
      where: { id: runId },
    });
  }
}

export const dailyPipelineService = new DailyPipelineService();
