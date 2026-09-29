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
  DEFAULT_PIPELINE_TIMEZONE,
  DEFAULT_DAILY_LEAD_TARGET,
  StageCheckpointRecord,
  PipelineLeadItem,
} from '@/contracts/daily-pipeline-contract';
import { startScrapeJob } from '@/lib/scraper-core';
import { automatedDiscoveryService } from './automated-discovery.service';
import type { DiscoveryHandoffPayload } from '@/contracts/automated-discovery-contract';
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

    // Initial metrics state
    const metrics: DailyPipelineMetrics = {
      target: options.dailyLeadTarget || DEFAULT_DAILY_LEAD_TARGET,
      discovered: 0,
      scraped: 0,
      analyzed: 0,
      qualified: 0,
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
        campaignId,
        lastHeartbeatAt: now,
      },
      create: {
        id: pipelineRunId,
        tenantId,
        userId: options.userId || 1,
        date: istDate,
        status: PipelineRunStatus.RUNNING,
        currentStage,
        target: metrics.target,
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
    });

    // Step 9: Start background heartbeat timer
    const stopHeartbeat = pipelineRunService.startHeartbeatTimer(
      pipelineRunId,
      lockResult.lockKey,
      lockResult.lockValue
    );

    // Step 18: Build Verified PipelineContext for P5.3 Handoff
    const pipelineContext: PipelineContext = pipelineRunService.buildPipelineContext(runRecord, options);

    recordCheckpoint(PipelineCheckpoint.START, {
      runId: pipelineRunId,
      target: metrics.target,
      lockType: lockResult.lockType,
      context: pipelineContext,
    });

    try {
      // ─────────────────────────────────────────────────────────────
      // STAGE 1: CONFIGURATION CHECK (Step 3, 4, 7)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.CONFIG_CHECK;
      await this.updateRunStage(pipelineRunId, currentStage);

      const userId = options.userId || runRecord.userId || 1;
      const autosenderConfig = await prisma.autosenderConfig.findUnique({
        where: { userId },
      });

      // Target resolution: explicit option > db config > default (never hardcoded)
      if (options.dailyLeadTarget) {
        metrics.target = options.dailyLeadTarget;
      } else if (autosenderConfig?.dailyOutreachTarget) {
        metrics.target = autosenderConfig.dailyOutreachTarget;
      } else {
        const envTarget = parseInt(process.env.DAILY_LEAD_TARGET || '', 10);
        metrics.target = !isNaN(envTarget) && envTarget > 0 ? envTarget : DEFAULT_DAILY_LEAD_TARGET;
      }

      const category = options.category || autosenderConfig?.businessType || 'restaurant';
      const location = options.location || autosenderConfig?.location || 'Pune';
      const requireWebsite = options.requireWebsite ?? autosenderConfig?.onlyWithWebsite ?? false;
      const enableDailyBackfill = options.enableDailyBackfill ?? false;
      const isTestMode = options.testMode || process.env.SEND_MODE === 'test';

      recordCheckpoint(PipelineCheckpoint.CONFIG_CHECKED, {
        target: metrics.target,
        category,
        location,
        requireWebsite,
        enableDailyBackfill,
        isTestMode,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 2: SOURCE DISCOVERY & STAGE 3: SCRAPING (P5.3)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.SOURCE_DISCOVERY;
      await this.updateRunStage(pipelineRunId, currentStage);

      let discoveryHandoff: DiscoveryHandoffPayload;

      if (!options.skipScraping) {
        currentStage = PipelineStage.SCRAPING;
        await this.updateRunStage(pipelineRunId, currentStage);

        discoveryHandoff = await automatedDiscoveryService.executeDiscoveryPipeline(
          pipelineContext,
          options
        );

        metrics.scraped = discoveryHandoff.recordsStored;
        metrics.discovered = discoveryHandoff.recordsDiscovered;

        // Record alerts if discovery encounters failure or empty results
        if (discoveryHandoff.status === 'NO_DATA') {
          addAlert(
            'INSUFFICIENT_LEADS',
            `P5.3 Discovery found 0 records across configured sources.`,
            PipelineStage.SCRAPING,
            { discoveryHandoff }
          );
        } else if (discoveryHandoff.status === 'DISCOVERY_PARTIAL') {
          addAlert(
            'SCRAPER_FAILURE',
            `P5.3 Discovery partially succeeded (${discoveryHandoff.sourcesSuccessful} succeeded, ${discoveryHandoff.sourcesFailed} failed).`,
            PipelineStage.SCRAPING,
            { discoveryHandoff }
          );
        }

        recordCheckpoint(PipelineCheckpoint.SCRAPING_COMPLETED, {
          scrapedTotal: metrics.scraped,
          discoveredTotal: metrics.discovered,
          status: discoveryHandoff.status,
          sourcesTotal: discoveryHandoff.sourcesTotal,
          sourcesSuccessful: discoveryHandoff.sourcesSuccessful,
          sourcesFailed: discoveryHandoff.sourcesFailed,
          sourceSummaries: discoveryHandoff.sourceSummaries,
          skipped: false,
        });
      } else {
        logger.info('SCRAPING_SKIPPED', 'Scraping stage skipped via options. Using database lead candidates.', { pipelineRunId });
        discoveryHandoff = {
          pipelineRunId,
          tenantId,
          runDate: istDate,
          target: metrics.target,
          sourcesTotal: 0,
          sourcesExecuted: 0,
          sourcesSuccessful: 0,
          sourcesFailed: 0,
          recordsDiscovered: 0,
          recordsStored: 0,
          scrapedBusinessIds: [],
          sourceSummaries: [],
          status: 'NO_DATA',
          handoffTo: 'P5.4_DEDUPLICATION',
          timestamp: new Date().toISOString(),
        };

        recordCheckpoint(PipelineCheckpoint.SCRAPING_COMPLETED, {
          scrapedTotal: 0,
          skipped: true,
        });
      }

      // ─────────────────────────────────────────────────────────────
      // STAGE 4: DEDUPLICATION (Step 10 — P5.4)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.DEDUPLICATION;
      await this.updateRunStage(pipelineRunId, currentStage);

      const deduplicationHandoff = await deduplicationService.executeDeduplication({
        pipelineRunId,
        tenantId,
        runDate: istDate,
        userId,
        target: metrics.target,
        candidateBusinessIds: discoveryHandoff.scrapedBusinessIds,
      });

      metrics.discovered = deduplicationHandoff.metrics.recordsReceived;
      metrics.skipped += deduplicationHandoff.metrics.duplicates + deduplicationHandoff.metrics.alreadyContacted;
      metrics.blocked += deduplicationHandoff.metrics.blocked + deduplicationHandoff.metrics.optedOut;

      const uniqueCandidates = await prisma.business.findMany({
        where: {
          id: { in: deduplicationHandoff.eligibleBusinessIds },
        },
      });

      recordCheckpoint(PipelineCheckpoint.DEDUPLICATION_COMPLETED, {
        discovered: metrics.discovered,
        uniqueCandidates: deduplicationHandoff.metrics.uniqueRecords,
        eligibleCandidates: deduplicationHandoff.eligibleBusinessIds.length,
        skippedDuplicates: deduplicationHandoff.metrics.duplicates,
        alreadyContacted: deduplicationHandoff.metrics.alreadyContacted,
        blockedOrOptedOut: deduplicationHandoff.metrics.blocked + deduplicationHandoff.metrics.optedOut,
        invalid: deduplicationHandoff.metrics.invalid,
        metrics: deduplicationHandoff.metrics,
      });

      // ─────────────────────────────────────────────────────────────
      // STAGE 5 & 6: ANALYSIS & QUALIFICATION (P5.5)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.ANALYSIS;
      await this.updateRunStage(pipelineRunId, currentStage);

      const analysisHandoff = await analysisQualificationService.executeAnalysisAndQualification({
        pipelineRunId,
        tenantId,
        runDate: istDate,
        target: metrics.target,
        userId,
        candidateBusinessIds: deduplicationHandoff.eligibleBusinessIds,
      });

      metrics.analyzed = analysisHandoff.analyzedCount;
      metrics.qualified = analysisHandoff.qualifiedCount;

      recordCheckpoint(PipelineCheckpoint.ANALYSIS_COMPLETED, {
        analyzedTotal: metrics.analyzed,
        successful: analysisHandoff.successfulCount,
        failed: analysisHandoff.failedCount,
        metrics: analysisHandoff.metrics,
        costTracking: analysisHandoff.costTracking,
      });

      currentStage = PipelineStage.QUALIFICATION;
      await this.updateRunStage(pipelineRunId, currentStage);

      const qualifiedLeads = await prisma.business.findMany({
        where: { id: { in: analysisHandoff.qualifiedBusinessIds } },
      });

      recordCheckpoint(PipelineCheckpoint.QUALIFICATION_COMPLETED, {
        qualifiedTotal: metrics.qualified,
        qualifiedBusinessIds: analysisHandoff.qualifiedBusinessIds,
      });

      // Business Rule: Quality > Quantity (Step 29)
      if (qualifiedLeads.length === 0) {
        const msg = `Zero qualified leads available for outreach on ${istDate}.`;
        addAlert('INSUFFICIENT_LEADS', msg, PipelineStage.QUALIFICATION);
        return await this.finalizePipelineRun(pipelineRunId, PipelineRunStatus.PARTIAL, PipelineStage.COMPLETE, metrics, checkpoints, alerts, campaignId, [msg]);
      }

      if (qualifiedLeads.length < metrics.target) {
        addAlert(
          'INSUFFICIENT_LEADS',
          `Only ${qualifiedLeads.length} qualified leads found against target ${metrics.target}. Prioritizing quality over quantity.`,
          PipelineStage.QUALIFICATION,
          { available: qualifiedLeads.length, target: metrics.target }
        );
      }

      // ─────────────────────────────────────────────────────────────
      // STAGE 7: DAILY LEAD SELECTION & TARGET CONTROL (P5.6)
      // ─────────────────────────────────────────────────────────────
      currentStage = PipelineStage.SELECTION;
      await this.updateRunStage(pipelineRunId, currentStage);

      const selectionHandoff = await leadSelectionService.executeLeadSelection({
        pipelineRunId,
        tenantId,
        runDate: istDate,
        dailyLeadTarget: metrics.target,
        userId,
        campaignId,
        candidateQualifiedBusinessIds: analysisHandoff.qualifiedBusinessIds,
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

      // Business Rule: Fallback and Zero Handling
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
          [msg]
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
      const selectedLeads = selectionHandoff.leadIds
        .map((id) => businessMap.get(id))
        .filter((b): b is typeof selectedBusinesses[0] => Boolean(b));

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
      if (metrics.sent === 0 && metrics.target > 0) {
        finalStatus = PipelineRunStatus.FAILED;
      } else if (metrics.sent < metrics.target) {
        finalStatus = PipelineRunStatus.PARTIAL;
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
        discovered: metrics.discovered,
        scraped: metrics.scraped,
        analyzed: metrics.analyzed,
        qualified: metrics.qualified,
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
        } as any,
      },
    });

    const isSuccess = status === PipelineRunStatus.COMPLETED || status === PipelineRunStatus.PARTIAL;

    logger.info(
      isSuccess ? 'PIPELINE_COMPLETED' : 'PIPELINE_FAILED',
      `Pipeline ${pipelineRunId} finished with status ${status}`,
      {
        pipelineRunId,
        status,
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
      metrics,
      checkpoints,
      alerts,
      campaignId,
      startedAt: record.startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      summaryText,
      errors: errors.length > 0 ? errors : undefined,
      context,
    };
  }

  /**
   * Builds the formatted Step 27 daily summary
   */
  public buildSummaryText(target: number, m: DailyPipelineMetrics): string {
    return [
      'Daily Outreach Summary',
      '',
      `Target: ${target}`,
      `Qualified: ${m.qualified}`,
      `Selected: ${m.selected}`,
      `Messages generated: ${m.generated}`,
      `Queued: ${m.queued}`,
      `Sent: ${m.sent}`,
      `Delivered: ${m.delivered}`,
      `Replies: ${m.replied}`,
      `Opportunities: ${m.opportunities}`,
      `Customers: ${m.customers}`,
      `Revenue: ₹${m.revenue.toLocaleString('en-IN')}`,
    ].join('\n');
  }

  /**
   * Maps Prisma database record to DailyPipelineMetrics
   */
  private mapDbToMetrics(db: any): DailyPipelineMetrics {
    if (!db) {
      return {
        target: DEFAULT_DAILY_LEAD_TARGET,
        discovered: 0,
        scraped: 0,
        analyzed: 0,
        qualified: 0,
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
      };
    }
    return {
      target: db.target ?? DEFAULT_DAILY_LEAD_TARGET,
      discovered: db.discovered ?? 0,
      scraped: db.scraped ?? 0,
      analyzed: db.analyzed ?? 0,
      qualified: db.qualified ?? 0,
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
