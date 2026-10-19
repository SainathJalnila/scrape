/**
 * P5.3 — Automated Discovery & Scraping Orchestration Service
 *
 * Coordinates the automated discovery and scraping phase of the daily outreach pipeline:
 *  - Loads configured, tenant-isolated sources (Google Maps, YellowPages, Yelp, custom)
 *  - Respects enabled/disabled flags and source priorities
 *  - Creates and tracks ScrapeJob records in the database
 *  - Executes existing Extractly scrapers with timeout, retry, and backoff
 *  - Collects, validates, and stores raw business records linked to pipelineRunId
 *  - Preserves RAW / DISCOVERED stage without premature qualification
 *  - Handles source failures, partial discoveries, and zero-result scenarios
 *  - Idempotently prevents duplicate scrape records on worker restarts
 *  - Generates structured handoff payload for P5.4 Deduplication
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  PipelineContext,
  PipelineExecutionOptions,
} from '@/contracts/daily-pipeline-contract';
import {
  TenantSourceConfig,
  ScrapeJobExecutionResult,
  DiscoveryHandoffPayload,
  DiscoveryPipelineStatus,
  RawBusinessData,
} from '@/contracts/automated-discovery-contract';
import { startScrapeJob } from '@/lib/scraper-core';
import { pipelineRunService } from './pipeline-run.service';
import { isRetryableError, calculateBackoff } from '@/lib/retry-engine';
import { matchesTargetCategory } from './lead-selection.service';

// Default configuration constants
export const DEFAULT_SCRAPER_TIMEOUT_MS = 300 * 1000; // 5 minutes per source (allows realistic browser discovery & detail scraping)
export const DEFAULT_SCRAPER_MAX_RETRIES = 2; // Up to 2 retries on transient failure

/**
 * In-memory registry for tenant-specific source configurations.
 * Allows tenants to register custom sources, toggle sources on/off, or adjust priority.
 */
const tenantSourceRegistry = new Map<string, TenantSourceConfig[]>();

export class AutomatedDiscoveryService {
  /**
   * Returns default source configurations available to any tenant.
   */
  public getDefaultSources(): TenantSourceConfig[] {
    return [
      {
        sourceId: 'google-maps',
        name: 'Google Maps Places Scraper',
        type: 'google-maps',
        enabled: true,
        priority: 1,
        maxPages: 5,
        timeoutMs: DEFAULT_SCRAPER_TIMEOUT_MS,
        maxRetries: DEFAULT_SCRAPER_MAX_RETRIES,
      },
      {
        sourceId: 'yellowpages.in',
        name: 'YellowPages India Directory',
        type: 'yellowpages.in',
        enabled: true,
        priority: 2,
        timeoutMs: DEFAULT_SCRAPER_TIMEOUT_MS,
        maxRetries: DEFAULT_SCRAPER_MAX_RETRIES,
      },
      {
        sourceId: 'yellowpages.com',
        name: 'YellowPages US Directory',
        type: 'yellowpages.com',
        enabled: false,
        priority: 3,
        timeoutMs: DEFAULT_SCRAPER_TIMEOUT_MS,
        maxRetries: DEFAULT_SCRAPER_MAX_RETRIES,
      },
      {
        sourceId: 'yelp.com',
        name: 'Yelp Business Directory',
        type: 'yelp.com',
        enabled: false,
        priority: 4,
        timeoutMs: DEFAULT_SCRAPER_TIMEOUT_MS,
        maxRetries: DEFAULT_SCRAPER_MAX_RETRIES,
      },
    ];
  }

  /**
   * Registers or updates a source configuration for a specific tenant.
   * Guarantees tenant isolation.
   */
  public registerTenantSource(tenantId: string, source: TenantSourceConfig): void {
    const validatedTenant = pipelineRunService.validateTenant(tenantId);
    const existing = tenantSourceRegistry.get(validatedTenant) || [...this.getDefaultSources()];
    const filtered = existing.filter((s) => s.sourceId !== source.sourceId);
    filtered.push({ ...source, tenantId: validatedTenant });
    tenantSourceRegistry.set(validatedTenant, filtered);
  }

  /**
   * Replaces all sources for a specific tenant.
   */
  public setTenantSources(tenantId: string, sources: TenantSourceConfig[]): void {
    const validatedTenant = pipelineRunService.validateTenant(tenantId);
    tenantSourceRegistry.set(
      validatedTenant,
      sources.map((s) => ({ ...s, tenantId: validatedTenant }))
    );
  }

  /**
   * Resets tenant sources to defaults or clears test registrations.
   */
  public resetTenantSources(tenantId?: string): void {
    if (tenantId) {
      tenantSourceRegistry.delete(tenantId);
    } else {
      tenantSourceRegistry.clear();
    }
  }

  /**
   * Step 4 & 5: Loads and selects active, enabled sources for a tenant.
   * Validates tenant isolation and excludes disabled sources.
   */
  public async loadTenantSources(
    tenantId: string,
    options?: PipelineExecutionOptions
  ): Promise<TenantSourceConfig[]> {
    const validatedTenant = pipelineRunService.validateTenant(tenantId);

    // 1. Get sources configured for this tenant (or default set)
    let configuredSources = tenantSourceRegistry.get(validatedTenant);
    if (!configuredSources || configuredSources.length === 0) {
      configuredSources = this.getDefaultSources().map((s) => ({
        ...s,
        tenantId: validatedTenant,
      }));
    }

    // 2. Strict tenant isolation validation: ensure no source from another tenant is included
    const tenantScopedSources = configuredSources.filter(
      (s) => !s.tenantId || s.tenantId === validatedTenant
    );

    // 3. Filter by options.sources if explicitly specified in run options
    let selectedSources: TenantSourceConfig[];
    if (options?.sources && options.sources.length > 0) {
      const allowedSourceIds = new Set(options.sources);
      selectedSources = tenantScopedSources.filter((s) =>
        allowedSourceIds.has(s.sourceId) || allowedSourceIds.has(s.type)
      );

      // If requested source not in registry, dynamically create standard entry if known
      for (const reqSource of options.sources) {
        if (!selectedSources.some((s) => s.sourceId === reqSource || s.type === reqSource)) {
          selectedSources.push({
            sourceId: reqSource,
            name: `${reqSource} scraper`,
            type: reqSource,
            enabled: true,
            priority: 10,
            tenantId: validatedTenant,
            timeoutMs: DEFAULT_SCRAPER_TIMEOUT_MS,
            maxRetries: DEFAULT_SCRAPER_MAX_RETRIES,
          });
        }
      }
    } else {
      selectedSources = tenantScopedSources;
    }

    // 4. Filter only enabled sources (enabled === true)
    const enabledSources = selectedSources.filter((s) => s.enabled);

    // 5. Order by priority ascending
    enabledSources.sort((a, b) => (a.priority || 100) - (b.priority || 100));

    return enabledSources;
  }

  /**
   * Basic validation for discovered raw businesses (Section 23).
   * Verifies required business fields before persistence/accounting.
   */
  public validateRawBusiness(biz: {
    name?: string | null;
    source?: string | null;
    category?: string | null;
    businessType?: string | null;
    targetCategory?: string | null;
  }): { valid: boolean; reason?: string } {
    if (!biz.name || !biz.name.trim()) {
      return { valid: false, reason: 'Business name is missing or empty' };
    }
    if (!biz.source || !biz.source.trim()) {
      return { valid: false, reason: 'Source identifier is missing' };
    }
    if (biz.targetCategory && biz.category) {
      if (!matchesTargetCategory(biz.category, biz.businessType, biz.name, biz.targetCategory)) {
        return {
          valid: false,
          reason: `Discovered business category '${biz.category}' contradicts requested target '${biz.targetCategory}'.`,
        };
      }
    }
    return { valid: true };
  }

  /**
   * Deterministic phone and address fingerprint generator for raw deduplication prevention.
   */
  public generateFingerprint(
    name: string,
    phone: string | null | undefined,
    address?: string | null
  ): string {
    if (!name) return `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const normalizedName = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '');
    const normalizedPhone = phone ? phone.replace(/\D/g, '') : '';
    let normalizedAddress = '';
    if (!normalizedPhone && address) {
      normalizedAddress = address
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .substring(0, 30);
    }
    return `${normalizedName}_${normalizedPhone}_${normalizedAddress}`;
  }

  /**
   * Deterministic URL-safe slug generator.
   */
  public generateSlug(name: string, location?: string | null): string {
    const slugify = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .substring(0, 40);

    const namePart = slugify(name || 'business');
    const locPart = location ? slugify(location.split(',')[0]).substring(0, 20) : '';
    const hash = Math.random().toString(36).substring(2, 6);
    return [namePart, locPart, hash].filter(Boolean).join('-');
  }

  /**
   * Helper to persist raw businesses discovered from test or custom runners.
   * Ensures raw records stay in DISCOVERED / POTENTIAL state.
   */
  public async persistRawBusinesses(
    jobId: string,
    businesses: RawBusinessData[],
    userId: number,
    location: string,
    category: string
  ): Promise<number[]> {
    const savedIds: number[] = [];

    for (const biz of businesses) {
      const validation = this.validateRawBusiness({ ...biz, targetCategory: category });
      if (!validation.valid) {
        logger.warn('INVALID_RAW_RECORD', `Skipping invalid raw record: ${validation.reason}`, {
          jobId,
          bizName: biz.name,
        });
        continue;
      }

      const fingerprint = this.generateFingerprint(biz.name, biz.phone, biz.address);
      const slug = this.generateSlug(biz.name, biz.location || location);
      const sourceUrl =
        biz.sourceUrl || `scrape://${biz.source}/${Date.now()}/${Math.random().toString(36).slice(2, 8)}`;

      try {
        const result = await prisma.business.upsert({
          where: {
            userId_sourceUrl: {
              userId,
              sourceUrl,
            },
          },
          update: {
            rating: biz.rating,
            reviewCount: biz.reviewCount,
            website: biz.website || undefined,
            jobId,
            status: 'POTENTIAL',
            pipelineStage: 'BUSINESS',
            lifecycleStatus: 'DISCOVERED',
          },
          create: {
            userId,
            name: biz.name,
            phone: biz.phone,
            email: biz.email,
            website: biz.website,
            address: biz.address,
            city: biz.city || location,
            category: biz.category || category,
            businessType: category || (biz as any).businessType || null,
            location: biz.location || location,
            source: biz.source,
            sourceUrl,
            fingerprint,
            slug,
            jobId,
            rating: biz.rating,
            reviewCount: biz.reviewCount,
            status: 'POTENTIAL',
            pipelineStage: 'BUSINESS',
            lifecycleStatus: 'DISCOVERED',
            messageSent: false,
          },
          select: { id: true },
        });

        savedIds.push(result.id);
      } catch (err: unknown) {
        // Fallback for unique fingerprint constraint
        const prismaErr = err as { code?: string; message?: string };
        if (prismaErr.code === 'P2002') {
          const existing = await prisma.business.findFirst({
            where: { userId, fingerprint },
            select: { id: true },
          });
          if (existing) {
            await prisma.business.update({
              where: { id: existing.id },
              data: {
                jobId,
                status: 'POTENTIAL',
                pipelineStage: 'BUSINESS',
                lifecycleStatus: 'DISCOVERED',
              },
            });
            savedIds.push(existing.id);
          }
        } else {
          logger.warn('RAW_BUSINESS_PERSIST_ERROR', `Failed to upsert raw business ${biz.name}: ${prismaErr.message}`);
        }
      }
    }

    return savedIds;
  }

  /**
   * Executes a single scraping source/page with timeout, retries, and idempotency protection.
   */
  public async executeSingleSource(
    source: TenantSourceConfig,
    context: PipelineContext,
    userId: number,
    recordsToRetrieve: number,
    options?: PipelineExecutionOptions,
    page: number = 1
  ): Promise<ScrapeJobExecutionResult> {
    const startTime = Date.now();
    const sourceClean = source.sourceId.replace(/[^a-zA-Z0-9]/g, '_');
    const pageSuffix = page > 1 ? `_p${page}` : '';
    const scrapeJobId = `${context.pipelineRunId}_${sourceClean}${pageSuffix}`;
    const timeoutMs =
      source.timeoutMs ??
      (options?.staleThresholdMinutes
        ? options.staleThresholdMinutes * 60000
        : DEFAULT_SCRAPER_TIMEOUT_MS);
    const maxRetries =
      options?.maxScrapeAttemptsPerSource !== undefined
        ? Math.max(0, options.maxScrapeAttemptsPerSource - 1)
        : (source.maxRetries ?? DEFAULT_SCRAPER_MAX_RETRIES);

    logger.info('SOURCE_STARTED', `Scraping source ${source.name} [${source.sourceId}] page ${page} for run ${context.pipelineRunId}`, {
      tenantId: context.tenantId,
      pipelineRunId: context.pipelineRunId,
      sourceId: source.sourceId,
      scrapeJobId,
      page,
      targetLimit: recordsToRetrieve,
    });

    // ─────────────────────────────────────────────────────────────
    // IDEMPOTENCY CHECK: Check if ScrapeJob was already executed
    // ─────────────────────────────────────────────────────────────
    const existingJob = await prisma.scrapeJob.findUnique({
      where: { id: scrapeJobId },
    });

    if (existingJob && existingJob.status === 'done' && existingJob.saved > 0) {
      const existingBusinesses = await prisma.business.findMany({
        where: { jobId: scrapeJobId, userId },
        select: { id: true },
      });

      if (existingBusinesses.length > 0) {
        logger.info('SOURCE_ALREADY_COMPLETED', `Scrape job ${scrapeJobId} already executed with ${existingBusinesses.length} saved records. Reusing existing data.`, {
          scrapeJobId,
          page,
          recordsSaved: existingBusinesses.length,
        });

        return {
          jobId: scrapeJobId,
          sourceId: source.sourceId,
          sourceName: source.name,
          status: 'SUCCESS',
          recordsFound: existingJob.total,
          recordsStored: existingBusinesses.length,
          durationMs: Date.now() - startTime,
          retryCount: 0,
          businessIds: existingBusinesses.map((b) => b.id),
        };
      }
    }

    // Upsert initial ScrapeJob row in DB
    await prisma.scrapeJob.upsert({
      where: { id: scrapeJobId },
      update: {
        total: recordsToRetrieve,
        status: 'running',
        current: `P5.3 Scraping active source: ${source.name} (page ${page})...`,
      },
      create: {
        id: scrapeJobId,
        userId,
        total: recordsToRetrieve,
        status: 'running',
        current: `P5.3 Scraping active source: ${source.name} (page ${page})...`,
      },
    });

    let attempt = 0;
    let lastError: Error | null = null;
    let savedBusinessIds: number[] = [];

    const category = options?.category || options?.businessType || 'Dental Clinic';
    const location = options?.location || 'Pune';
    const requireWebsite = Boolean(options?.requireWebsite);

    while (attempt <= maxRetries) {
      try {
        // Execute scraper with timeout protection
        const sourceExecutionPromise = (async () => {
          if (source.customRunner) {
            const res = await source.customRunner({
              jobId: scrapeJobId,
              tenantId: context.tenantId,
              userId,
              pipelineRunId: context.pipelineRunId,
              target: recordsToRetrieve,
              category,
              location,
              requireWebsite,
              page,
            } as any);
            return res.businessIds;
          } else if (source.type === 'test' || options?.testMode) {
            // Controlled test source runner: produces deterministic mock records into DB
            const testRecords: RawBusinessData[] = Array.from({ length: recordsToRetrieve }).map((_, i) => ({
              name: `Discovered Test Business P${page}-${i + 1} (${source.sourceId})`,
              phone: `+919822${String(100000 + page * 1000 + i + attempt * 100).padStart(6, '0')}`,
              email: `contact-p${page}-${i + 1}@testbiz-${source.sourceId}.com`,
              website: requireWebsite || i % 2 === 0 ? `https://testbiz-${source.sourceId}-p${page}-${i + 1}.com` : null,
              address: `${100 + page * 10 + i} Commercial Way, Suite ${i + 1}`,
              city: location,
              category,
              location,
              source: source.sourceId,
              sourceUrl: `https://testsource.example.com/${source.sourceId}/${context.pipelineRunId}/p${page}/${i + 1}`,
              rating: 4.0 + (i % 10) * 0.1,
              reviewCount: 15 + i * 2,
            }));

            const ids = await this.persistRawBusinesses(scrapeJobId, testRecords, userId, location, category);
            return ids;
          } else {
            // Execute existing Playwright scraper core
            await startScrapeJob(scrapeJobId, {
              userId,
              category,
              location,
              limit: recordsToRetrieve,
              source: source.type as any,
              requireWebsite,
              scrapeReviews: false,
              autoAnalyze: false,
              page,
            });

            // Fetch stored businesses
            const saved = await prisma.business.findMany({
              where: { jobId: scrapeJobId, userId },
              select: { id: true },
            });
            return saved.map((b) => b.id);
          }
        })();

        // Wrap execution in timeout race
        let timer: NodeJS.Timeout | null = null;
        const timeoutPromise = new Promise<number[]>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`SCRAPER_TIMEOUT: Source ${source.sourceId} timed out after ${timeoutMs}ms`));
          }, timeoutMs);
        });

        try {
          savedBusinessIds = await Promise.race([sourceExecutionPromise, timeoutPromise]);
        } finally {
          if (timer) clearTimeout(timer);
        }

        // Mark scrape job done in DB
        await prisma.scrapeJob.update({
          where: { id: scrapeJobId },
          data: {
            status: 'done',
            saved: savedBusinessIds.length,
            current: `Finished! Discovered and stored ${savedBusinessIds.length} records.`,
          },
        }).catch(() => null);

        const durationMs = Date.now() - startTime;

        logger.info('SOURCE_COMPLETED', `Source ${source.name} completed successfully. Saved: ${savedBusinessIds.length}`, {
          tenantId: context.tenantId,
          pipelineRunId: context.pipelineRunId,
          sourceId: source.sourceId,
          scrapeJobId,
          recordsStored: savedBusinessIds.length,
          durationMs,
        });

        return {
          jobId: scrapeJobId,
          sourceId: source.sourceId,
          sourceName: source.name,
          status: savedBusinessIds.length > 0 ? 'SUCCESS' : 'NO_DATA',
          recordsFound: recordsToRetrieve,
          recordsStored: savedBusinessIds.length,
          durationMs,
          retryCount: attempt,
          businessIds: savedBusinessIds,
        };
      } catch (err: unknown) {
        lastError = err instanceof Error ? err : new Error(String(err));
        const retryable = isRetryableError(lastError);

        // Fetch any partial businesses that may have been saved before failure (Section 4)
        const partialSaved = await prisma.business.findMany({
          where: { jobId: scrapeJobId, userId },
          select: { id: true },
        }).catch(() => []);
        if (partialSaved.length > 0) {
          savedBusinessIds = partialSaved.map((b) => b.id);
        }

        logger.warn('SOURCE_EXECUTION_ATTEMPT_FAILED', `Source ${source.sourceId} attempt ${attempt + 1}/${maxRetries + 1} failed: ${lastError.message}`, {
          tenantId: context.tenantId,
          pipelineRunId: context.pipelineRunId,
          sourceId: source.sourceId,
          attempt: attempt + 1,
          maxRetries,
          isRetryable: retryable,
          partialSavedCount: savedBusinessIds.length,
        });

        attempt++;
        if (attempt <= maxRetries && retryable) {
          const backoffMs = calculateBackoff(attempt, {
            initialBackoffMs: 1000,
            maxBackoffMs: 8000,
            backoffFactor: 2.0,
            jitter: true,
          });
          logger.info('SOURCE_RETRY_WAITING', `Retrying source ${source.sourceId} (attempt ${attempt}/${maxRetries}) after ${backoffMs}ms`, {
            pipelineRunId: context.pipelineRunId,
            delayMs: backoffMs,
          });
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }

        // Retries exhausted or non-retryable error
        break;
      }
    }

    // Retries exhausted
    const errMsg = lastError?.message || 'Unknown scraping error';
    const isTimeout = errMsg.includes('SCRAPER_TIMEOUT') || errMsg.toLowerCase().includes('timeout');

    // Section 4: Ensure work that succeeded before error is preserved
    if (savedBusinessIds.length === 0) {
      const partialFromDb = await prisma.business.findMany({
        where: { jobId: scrapeJobId, userId },
        select: { id: true },
      }).catch(() => []);
      savedBusinessIds = partialFromDb.map((b) => b.id);
    }

    await prisma.scrapeJob.update({
      where: { id: scrapeJobId },
      data: {
        status: savedBusinessIds.length > 0 ? 'partial' : (isTimeout ? 'timeout' : 'failed'),
        saved: savedBusinessIds.length,
        error: errMsg,
        current: `Source ${isTimeout ? 'timed out' : 'failed'} after ${attempt} attempts: ${errMsg}`,
      },
    }).catch(() => null);

    logger.error('SOURCE_FAILED', `Source ${source.name} ended after ${attempt} attempts: ${errMsg}`, lastError || undefined, {
      tenantId: context.tenantId,
      pipelineRunId: context.pipelineRunId,
      sourceId: source.sourceId,
      retries: attempt - 1,
      savedRecords: savedBusinessIds.length,
    });

    return {
      jobId: scrapeJobId,
      sourceId: source.sourceId,
      sourceName: source.name,
      status: isTimeout ? 'TIMEOUT' : 'FAILED',
      recordsFound: recordsToRetrieve,
      recordsStored: savedBusinessIds.length,
      durationMs: Date.now() - startTime,
      retryCount: attempt - 1,
      error: errMsg,
      businessIds: savedBusinessIds,
    };
  }

  /**
   * Main entrypoint for P5.3: Orchestrates automated discovery and scraping.
   * Receives PipelineContext from P5.2, executes scrapers, and produces P5.4 handoff.
   */
  public async executeDiscoveryPipeline(
    context: PipelineContext,
    options?: PipelineExecutionOptions
  ): Promise<DiscoveryHandoffPayload> {
    const validatedTenant = pipelineRunService.validateTenant(context.tenantId);
    const userId = context.userId || options?.userId || 1;

    // 1. Load active, enabled sources for this tenant
    const activeSources = await this.loadTenantSources(validatedTenant, options);

    logger.info('SCRAPING_STARTED', `Initiating P5.3 Discovery & Scraping for run ${context.pipelineRunId}. Active sources: ${activeSources.length}`, {
      tenantId: validatedTenant,
      pipelineRunId: context.pipelineRunId,
      runDate: context.runDate,
      target: context.target,
      sourceCount: activeSources.length,
      sourceNames: activeSources.map((s) => s.name),
    });

    // Handle scenario where no active sources are configured
    if (activeSources.length === 0) {
      logger.warn('NO_DATA_FOUND', `No active sources configured for tenant ${validatedTenant}`, {
        tenantId: validatedTenant,
        pipelineRunId: context.pipelineRunId,
      });

      return {
        pipelineRunId: context.pipelineRunId,
        tenantId: validatedTenant,
        runDate: context.runDate,
        target: context.target,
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
    }

    // 2. Determine target records per source
    const recordsPerSource = Math.max(
      Math.ceil((context.target * 2) / activeSources.length),
      options?.dailyLeadTarget ? options.dailyLeadTarget : 10
    );

    const sourceSummaries: ScrapeJobExecutionResult[] = [];
    const allBusinessIds = new Set<number>();

    // 3. Execute configured sources
    for (const source of activeSources) {
      const summary = await this.executeSingleSource(
        source,
        context,
        userId,
        source.maxRecords || recordsPerSource,
        options
      );

      sourceSummaries.push(summary);
      summary.businessIds.forEach((id) => allBusinessIds.add(id));
    }

    // 4. Calculate aggregated metrics
    const sourcesTotal = activeSources.length;
    const sourcesExecuted = sourceSummaries.length;
    const sourcesSuccessful = sourceSummaries.filter((s) => s.status === 'SUCCESS').length;
    const sourcesFailed = sourceSummaries.filter(
      (s) => s.status === 'FAILED' || s.status === 'TIMEOUT'
    ).length;
    const recordsDiscovered = allBusinessIds.size;
    const recordsStored = allBusinessIds.size;

    // 5. Determine overall discovery status
    let status: DiscoveryPipelineStatus;
    if (recordsDiscovered === 0) {
      status = 'NO_DATA';
      logger.warn('NO_DATA_FOUND', `Zero businesses discovered across ${sourcesExecuted} sources for run ${context.pipelineRunId}`, {
        tenantId: validatedTenant,
        pipelineRunId: context.pipelineRunId,
        sourcesExecuted,
      });
    } else if (sourcesFailed > 0) {
      status = 'DISCOVERY_PARTIAL';
      logger.warn('SCRAPING_PARTIAL', `Partial discovery for run ${context.pipelineRunId}: ${sourcesSuccessful} successful, ${sourcesFailed} failed, ${recordsDiscovered} records discovered`, {
        tenantId: validatedTenant,
        pipelineRunId: context.pipelineRunId,
        sourcesSuccessful,
        sourcesFailed,
        recordsDiscovered,
      });
    } else {
      status = 'DISCOVERY_COMPLETED';
      logger.info('SCRAPING_COMPLETED', `Discovery completed successfully for run ${context.pipelineRunId}: ${recordsDiscovered} records stored`, {
        tenantId: validatedTenant,
        pipelineRunId: context.pipelineRunId,
        recordsDiscovered,
        recordsStored,
      });
    }

    // 6. Update DailyPipelineRun in database with discovered & scraped counters
    await prisma.dailyPipelineRun.update({
      where: { id: context.pipelineRunId },
      data: {
        discovered: recordsDiscovered,
        scraped: recordsStored,
        metadata: {
          discovery: {
            sourcesTotal,
            sourcesExecuted,
            sourcesSuccessful,
            sourcesFailed,
            recordsDiscovered,
            recordsStored,
            status,
            sourceSummaries: sourceSummaries.map((s) => ({
              sourceId: s.sourceId,
              sourceName: s.sourceName,
              status: s.status,
              recordsStored: s.recordsStored,
              durationMs: s.durationMs,
              retryCount: s.retryCount,
              error: s.error,
            })),
          },
        } as any,
      },
    }).catch(() => null);

    // 7. Formulate P5.4 Handoff Payload
    const handoffPayload: DiscoveryHandoffPayload = {
      pipelineRunId: context.pipelineRunId,
      tenantId: validatedTenant,
      runDate: context.runDate,
      target: context.target,
      sourcesTotal,
      sourcesExecuted,
      sourcesSuccessful,
      sourcesFailed,
      recordsDiscovered,
      recordsStored,
      scrapedBusinessIds: Array.from(allBusinessIds),
      sourceSummaries,
      status,
      handoffTo: 'P5.4_DEDUPLICATION',
      timestamp: new Date().toISOString(),
    };

    return handoffPayload;
  }
}

export const automatedDiscoveryService = new AutomatedDiscoveryService();
