/**
 * Opportunity Orchestrator Service
 *
 * Coordinates the full Opportunity Discovery & Qualification lifecycle:
 * 1. Validates Search Profile against contract schema.
 * 2. Initializes and tracks Search Run telemetry and counters.
 * 3. Executes registered source adapters (e.g. Mock Opportunity Adapter) with retry.
 * 4. Normalizes source items into canonical contract records.
 * 5. Applies Category and Intent qualification rules.
 * 6. Applies Publication Window and Date Freshness rules.
 * 7. Applies Verbatim Email qualification rules.
 * 8. Deduplicates records and merges new evidence idempotently.
 * 9. Manages run lifecycle states: PENDING, RUNNING, COMPLETED, PARTIAL, FAILED, CANCELLED.
 * 10. Emits structured telemetry via logger and correlation context.
 */

import { randomUUID } from 'node:crypto';
import { logger } from '@/lib/logger';
import { executeWithRetry } from '@/lib/retry-engine';
import { prisma as defaultPrisma } from '@/lib/prisma';
import {
  PrismaClient,
  Prisma,
  OpportunityCategory as PrismaOpportunityCategory,
  OpportunityStatus as PrismaOpportunityStatus,
  RemoteType as PrismaRemoteType,
  DateConfidence as PrismaDateConfidence,
} from '@/generated/client';
import {
  NormalizedOpportunityRecord,
  OpportunityCategory,
  OpportunitySearchProfileInput,
  OpportunitySearchProfileSchema,
  OpportunityStatus,
  OpportunityStatusEnum,
  PublicationDateConfidence,
  RemoteType,
  SearchRunMetrics,
  SearchRunRecord,
  SearchRunStatusEnum,
  SourceOpportunityItem,
  EmailEvidence,
  IntentEvidence,
  OutreachDraft,
} from '@/contracts/opportunity-contract';
import { IOpportunityAdapter } from './opportunity-adapter.interface';
import { mockOpportunityAdapter } from './adapters/mock-opportunity.adapter';
import { hackerNewsAdapter } from './adapters/hacker-news.adapter';
import { arbeitnowAdapter } from './adapters/arbeitnow.adapter';
import {
  SOURCE_CAPABILITY_MATRIX,
  getRegisteredAdapters,
} from './adapters/source-registry';
import { opportunityOutreachDraftService } from './opportunity-outreach-draft.service';
import {
  OpportunityEmailQualificationService,
  opportunityEmailQualificationService,
  EmailQualificationOptions,
} from './opportunity-email-qualification.service';
import {
  OpportunityIntentQualificationService,
  opportunityIntentQualificationService,
} from './opportunity-intent-qualification.service';
import {
  OpportunityDeduplicationService,
  opportunityDeduplicationService,
} from './opportunity-deduplication.service';
import { evaluatePublicationWindow } from './opportunity-publication-window';

export interface ExecuteRunOptions {
  runId?: string;
  adapters?: IOpportunityAdapter[];
  signal?: AbortSignal;
  emailOptions?: EmailQualificationOptions;
  existingRegistry?: Map<string, NormalizedOpportunityRecord>;
}

export interface ExecutePersistedRunOptions extends ExecuteRunOptions {
  prismaClient?: PrismaClient;
}

export interface OrchestrationResult {
  run: SearchRunRecord;
  records: NormalizedOpportunityRecord[];
  allRegistryRecords: NormalizedOpportunityRecord[];
}

export class OpportunityOrchestratorService {
  private emailService: OpportunityEmailQualificationService;
  private intentService: OpportunityIntentQualificationService;
  private dedupService: OpportunityDeduplicationService;
  private defaultAdapters: IOpportunityAdapter[];
  private hasCustomDefaultAdapters: boolean;
  private adapterRegistry: Record<string, IOpportunityAdapter>;
  private prisma: PrismaClient;

  constructor(dependencies?: {
    emailService?: OpportunityEmailQualificationService;
    intentService?: OpportunityIntentQualificationService;
    dedupService?: OpportunityDeduplicationService;
    adapters?: IOpportunityAdapter[];
    adapterRegistry?: Record<string, IOpportunityAdapter>;
    prismaClient?: PrismaClient;
  }) {
    this.emailService =
      dependencies?.emailService || opportunityEmailQualificationService;
    this.intentService =
      dependencies?.intentService || opportunityIntentQualificationService;
    this.dedupService =
      dependencies?.dedupService || opportunityDeduplicationService;
    this.adapterRegistry = dependencies?.adapterRegistry || {
      HACKER_NEWS: hackerNewsAdapter,
      ARBEITNOW: arbeitnowAdapter,
      MOCK_OPPORTUNITY_ADAPTER: mockOpportunityAdapter,
    };
    this.hasCustomDefaultAdapters = Boolean(dependencies?.adapters);
    this.defaultAdapters = dependencies?.adapters || [hackerNewsAdapter, arbeitnowAdapter];
    this.prisma = dependencies?.prismaClient || (defaultPrisma as unknown as PrismaClient);
  }

  /**
   * Validates profile input strictly against Zod contract schema
   */
  public validateProfile(profileInput: unknown): OpportunitySearchProfileInput {
    return OpportunitySearchProfileSchema.parse(profileInput);
  }

  /**
   * Executes a search run for a validated profile
   */
  public async executeProfileRun(
    profileInput: OpportunitySearchProfileInput,
    options?: ExecuteRunOptions
  ): Promise<OrchestrationResult> {
    const validatedProfile = this.validateProfile(profileInput);
    const runId = options?.runId || randomUUID();
    const startTime = new Date().toISOString();

    logger.info(
      'OPPORTUNITY_SEARCH_STARTED',
      `Starting opportunity discovery run ${runId} for profile '${validatedProfile.name}'`,
      {
        jobId: runId,
        userId: validatedProfile.userId,
        tenantId: validatedProfile.tenantId,
        category: validatedProfile.category,
      }
    );

    // Initialize metrics
    const metrics: SearchRunMetrics = {
      totalDiscovered: 0,
      totalQualified: 0,
      totalExcludedNoEmail: 0,
      totalExcludedLowIntent: 0,
      totalExcludedOutsideWindow: 0,
      totalExcludedCategoryMismatch: 0,
      totalDuplicates: 0,
      totalEnriched: 0,
    };

    const runRecord: SearchRunRecord = {
      id: runId,
      userId: validatedProfile.userId,
      tenantId: validatedProfile.tenantId,
      profileId: validatedProfile.id || randomUUID(),
      status: SearchRunStatusEnum.RUNNING,
      metrics,
      currentStep: 'INITIALIZING',
      errorMessage: null,
      startedAt: startTime,
      completedAt: null,
    };

    // Check cancellation
    if (options?.signal?.aborted) {
      runRecord.status = SearchRunStatusEnum.CANCELLED;
      runRecord.completedAt = new Date().toISOString();
      runRecord.errorMessage = 'Run cancelled prior to adapter execution.';
      return { run: runRecord, records: [], allRegistryRecords: [] };
    }

    let adaptersToRun = options?.adapters;
    if (!adaptersToRun || adaptersToRun.length === 0) {
      if (this.hasCustomDefaultAdapters) {
        adaptersToRun = this.defaultAdapters;
      } else if (validatedProfile.sources && validatedProfile.sources.length > 0) {
        const { activeAdapters, restrictedSources } = getRegisteredAdapters(
          validatedProfile.sources,
          this.adapterRegistry
        );
        for (const resId of restrictedSources) {
          const cap = SOURCE_CAPABILITY_MATRIX[resId];
          logger.warn(
            'OPPORTUNITY_SOURCE_RESTRICTED',
            `Source '${resId}' is ${cap?.accessStatus || 'restricted'}: ${cap?.notes || 'Access not permitted under current policy'}`,
            { jobId: runId, source: resId }
          );
        }
        adaptersToRun = activeAdapters.length > 0 ? activeAdapters : this.defaultAdapters;
      } else {
        adaptersToRun = this.defaultAdapters;
      }
    }

    const rawDiscoveredItems: SourceOpportunityItem[] = [];
    let hadPartialFailure = false;

    // 1. Fetch from Adapters with bounded retry
    for (const adapter of adaptersToRun) {
      if (options?.signal?.aborted) {
        runRecord.status = SearchRunStatusEnum.CANCELLED;
        runRecord.completedAt = new Date().toISOString();
        runRecord.errorMessage = 'Run cancelled during adapter execution.';
        return { run: runRecord, records: [], allRegistryRecords: [] };
      }

      runRecord.currentStep = `ADAPTER_${adapter.sourceId}`;

      try {
        const retryRes = await executeWithRetry(
          async () => {
            return await adapter.fetchOpportunities(validatedProfile, {
              signal: options?.signal,
              limitOverride: validatedProfile.resultLimit,
            });
          },
          {
            stageName: `OPPORTUNITY_ADAPTER_${adapter.sourceId}`,
            policy: { maxAttempts: 2, initialBackoffMs: 200, jitter: false },
          }
        );

        if (retryRes && retryRes.success && retryRes.result && retryRes.result.items) {
          rawDiscoveredItems.push(...retryRes.result.items);
        } else if (retryRes && !retryRes.success) {
          hadPartialFailure = true;
          const msg = retryRes.error instanceof Error ? retryRes.error.message : String(retryRes.error);
          logger.warn(
            'OPPORTUNITY_ADAPTER_FAILED',
            `Adapter ${adapter.sourceId} failed during run ${runId}: ${msg}`,
            { jobId: runId, source: adapter.sourceId }
          );
        }
      } catch (err: unknown) {
        hadPartialFailure = true;
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(
          'OPPORTUNITY_ADAPTER_FAILED',
          `Adapter ${adapter.sourceId} failed during run ${runId}: ${msg}`,
          { jobId: runId, source: adapter.sourceId }
        );
      }
    }

    metrics.totalDiscovered = rawDiscoveredItems.length;

    // In-memory or passed deduplication registry
    const registry = options?.existingRegistry || new Map<string, NormalizedOpportunityRecord>();
    const runRecords: NormalizedOpportunityRecord[] = [];

    // 2. Process and Qualify Each Discovered Item
    runRecord.currentStep = 'QUALIFICATION_AND_DEDUPLICATION';

    for (const item of rawDiscoveredItems) {
      if (options?.signal?.aborted) {
        runRecord.status = SearchRunStatusEnum.CANCELLED;
        runRecord.completedAt = new Date().toISOString();
        runRecord.errorMessage = 'Run cancelled during qualification pipeline.';
        break;
      }

      const canonicalUrl = this.dedupService.normalizeCanonicalUrl(item.canonicalUrl);
      const fingerprint = this.dedupService.generateFingerprint(
        item.category,
        canonicalUrl,
        item.sourceId,
        item.externalId
      );

      // Check Category
      if (item.category !== validatedProfile.category) {
        metrics.totalExcludedCategoryMismatch++;
        continue;
      }

      // Check Publication Window & Freshness
      const freshness = evaluatePublicationWindow(
        item.publishedAt,
        item.dateConfidence,
        validatedProfile.publicationWindow
      );

      if (!freshness.isWithinWindow) {
        // If profile requires window and item is outside, mark excluded
        const excludedRec: NormalizedOpportunityRecord = {
          id: randomUUID(),
          userId: validatedProfile.userId,
          tenantId: validatedProfile.tenantId,
          profileId: runRecord.profileId,
          runId,
          category: item.category,
          source: item.sourceId,
          externalId: item.externalId,
          sourceUrl: item.canonicalUrl,
          canonicalUrl,
          fingerprint,
          title: item.title,
          description: item.sourceText,
          organizationName: item.organizationName,
          authorName: item.authorName,
          authorProfileUrl: item.authorProfileUrl,
          authorHeadline: item.authorHeadline,
          location: item.location,
          remoteType: item.remoteType,
          budgetOrSalary: item.sourceProvidedBudget,
          projectScope: item.projectScope,
          publishedAt: item.publishedAt,
          dateConfidence: item.dateConfidence,
          primaryEmail: null,
          hasQualifyingEmail: false,
          intentScore: 1.0,
          status: OpportunityStatusEnum.EXCLUDED_OUTSIDE_WINDOW,
          exclusionReason: freshness.reason,
          firstSeenAt: item.retrievedAt,
          lastObservedAt: item.retrievedAt,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        this.handleRegistryInsertOrMerge(registry, excludedRec, metrics);
        runRecords.push(excludedRec);
        continue;
      }

      // Check Intent Qualification
      const intentResult = this.intentService.evaluateIntent({
        title: item.title,
        sourceText: item.sourceText,
        category: item.category,
        profileCategory: validatedProfile.category,
        sourceProvidedBudget: item.sourceProvidedBudget,
        rules: validatedProfile.activeIntentRules,
      });

      if (!intentResult.isQualified) {
        const excludedRec: NormalizedOpportunityRecord = {
          id: randomUUID(),
          userId: validatedProfile.userId,
          tenantId: validatedProfile.tenantId,
          profileId: runRecord.profileId,
          runId,
          category: item.category,
          source: item.sourceId,
          externalId: item.externalId,
          sourceUrl: item.canonicalUrl,
          canonicalUrl,
          fingerprint,
          title: item.title,
          description: item.sourceText,
          organizationName: item.organizationName,
          authorName: item.authorName,
          authorProfileUrl: item.authorProfileUrl,
          authorHeadline: item.authorHeadline,
          location: item.location,
          remoteType: item.remoteType,
          budgetOrSalary: intentResult.detectedBudget?.raw || item.sourceProvidedBudget,
          projectScope: item.projectScope,
          publishedAt: item.publishedAt,
          dateConfidence: item.dateConfidence,
          primaryEmail: null,
          hasQualifyingEmail: false,
          intentScore: intentResult.score,
          intentEvidence: intentResult,
          status: OpportunityStatusEnum.EXCLUDED_LOW_INTENT,
          exclusionReason: intentResult.disqualificationReason,
          firstSeenAt: item.retrievedAt,
          lastObservedAt: item.retrievedAt,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        this.handleRegistryInsertOrMerge(registry, excludedRec, metrics);
        runRecords.push(excludedRec);
        continue;
      }

      // Check Email Qualification
      const emailResult = await this.emailService.qualifyOpportunityEmail(
        item.sourceText,
        item.sourceProvidedEmail,
        canonicalUrl,
        validatedProfile.emailPolicy,
        options?.emailOptions
      );

      let recordStatus: OpportunityStatus = OpportunityStatusEnum.QUALIFIED;
      let exclusionReason: string | null = null;

      if (!emailResult.hasQualifyingEmail && validatedProfile.emailPolicy !== 'OPTIONAL') {
        recordStatus = OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL;
        exclusionReason = emailResult.exclusionReason;
      }

      let outreachDraft: OutreachDraft | null = null;
      if (recordStatus === OpportunityStatusEnum.QUALIFIED && emailResult.hasQualifyingEmail) {
        outreachDraft = opportunityOutreachDraftService.generateDraft({
          title: item.title,
          description: item.sourceText,
          category: item.category,
          source: item.sourceId,
          sourceUrl: item.canonicalUrl,
          canonicalUrl,
          organizationName: item.organizationName,
          authorName: item.authorName,
          primaryEmail: emailResult.email,
          hasQualifyingEmail: emailResult.hasQualifyingEmail,
          status: recordStatus,
          projectScope: item.projectScope,
          budgetOrSalary: intentResult.detectedBudget?.raw || item.sourceProvidedBudget,
        });
      }

      const candidateRecord: NormalizedOpportunityRecord = {
        id: randomUUID(),
        userId: validatedProfile.userId,
        tenantId: validatedProfile.tenantId,
        profileId: runRecord.profileId,
        runId,
        category: item.category,
        source: item.sourceId,
        externalId: item.externalId,
        sourceUrl: item.canonicalUrl,
        canonicalUrl,
        fingerprint,
        title: item.title,
        description: item.sourceText,
        organizationName: item.organizationName,
        authorName: item.authorName,
        authorProfileUrl: item.authorProfileUrl,
        authorHeadline: item.authorHeadline,
        location: item.location,
        remoteType: item.remoteType,
        budgetOrSalary: intentResult.detectedBudget?.raw || item.sourceProvidedBudget,
        projectScope: item.projectScope,
        publishedAt: item.publishedAt,
        dateConfidence: item.dateConfidence,
        primaryEmail: emailResult.email,
        hasQualifyingEmail: emailResult.hasQualifyingEmail,
        emailEvidence: emailResult.evidence,
        intentScore: intentResult.score,
        intentEvidence: intentResult,
        status: recordStatus,
        exclusionReason,
        outreachDraft,
        firstSeenAt: item.retrievedAt,
        lastObservedAt: item.retrievedAt,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const finalRecord = this.handleRegistryInsertOrMerge(
        registry,
        candidateRecord,
        metrics
      );
      runRecords.push(finalRecord);
    }

    // Set Final Run Status
    runRecord.completedAt = new Date().toISOString();
    runRecord.currentStep = 'COMPLETED';

    if (runRecord.status !== SearchRunStatusEnum.CANCELLED) {
      if (hadPartialFailure) {
        runRecord.status = SearchRunStatusEnum.PARTIAL;
      } else {
        runRecord.status = SearchRunStatusEnum.COMPLETED;
      }
    }

    logger.info(
      'OPPORTUNITY_SEARCH_COMPLETED',
      `Search run ${runId} finished with status ${runRecord.status}: ${metrics.totalDiscovered} discovered, ${metrics.totalQualified} qualified, ${metrics.totalDuplicates} duplicates`,
      {
        jobId: runId,
        userId: validatedProfile.userId,
        metrics,
      }
    );

    return {
      run: runRecord,
      records: runRecords,
      allRegistryRecords: Array.from(registry.values()),
    };
  }

  /**
   * Handles deduplication against existing registry
   */
  private handleRegistryInsertOrMerge(
    registry: Map<string, NormalizedOpportunityRecord>,
    incoming: NormalizedOpportunityRecord,
    metrics: SearchRunMetrics
  ): NormalizedOpportunityRecord {
    const existing = registry.get(incoming.fingerprint);
    if (existing) {
      metrics.totalDuplicates++;
      const decision = this.dedupService.deduplicateAndMerge(existing, incoming);
      if (decision.isEnriched) {
        metrics.totalEnriched++;
      }
      return decision.canonicalRecord;
    }

    if (incoming.status === OpportunityStatusEnum.QUALIFIED) {
      metrics.totalQualified++;
    } else if (incoming.status === OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL) {
      metrics.totalExcludedNoEmail++;
    } else if (incoming.status === OpportunityStatusEnum.EXCLUDED_LOW_INTENT) {
      metrics.totalExcludedLowIntent++;
    } else if (incoming.status === OpportunityStatusEnum.EXCLUDED_OUTSIDE_WINDOW) {
      metrics.totalExcludedOutsideWindow++;
    }

    registry.set(incoming.fingerprint, incoming);
    return incoming;
  }

  /**
   * Executes a search run and persists profile, run, and records into Prisma
   */
  public async executeAndPersistProfileRun(
    profileIdOrInput: string | OpportunitySearchProfileInput,
    userId: number,
    tenantId: string = 'default',
    options?: ExecutePersistedRunOptions
  ): Promise<OrchestrationResult & { persistedRunId: string }> {
    const db = options?.prismaClient || this.prisma;
    if (!db) {
      throw new Error('Prisma database client is not configured.');
    }

    let validatedProfile: OpportunitySearchProfileInput;

    if (typeof profileIdOrInput === 'string') {
      const dbProfile = await db.opportunitySearchProfile.findFirst({
        where: { id: profileIdOrInput, userId },
      });

      if (!dbProfile) {
        throw new Error(`OpportunitySearchProfile '${profileIdOrInput}' not found or access denied.`);
      }

      const parseJson = (val: unknown) => {
        if (!val) return val;
        if (typeof val === 'string') {
          try {
            return JSON.parse(val);
          } catch {
            return val;
          }
        }
        return val;
      };

      validatedProfile = this.validateProfile({
        id: dbProfile.id,
        userId: dbProfile.userId,
        tenantId: dbProfile.tenantId,
        name: dbProfile.name,
        category: dbProfile.category,
        keywords: parseJson(dbProfile.keywords) || [],
        negativeKeywords: parseJson(dbProfile.negativeKeywords) || [],
        location: dbProfile.location,
        publicationWindow: dbProfile.publicationWindow,
        activeIntentRules: parseJson(dbProfile.activeIntentRules) || undefined,
        emailPolicy: dbProfile.emailPolicy,
        resultLimit: dbProfile.resultLimit,
        isEnabled: dbProfile.isEnabled,
        sources: parseJson(dbProfile.sources) || ['MOCK_OPPORTUNITY_ADAPTER'],
      });
    } else {
      validatedProfile = this.validateProfile(profileIdOrInput);
      validatedProfile.userId = userId;
      validatedProfile.tenantId = tenantId;

      if (validatedProfile.id) {
        const existingProfile = await db.opportunitySearchProfile.findFirst({
          where: { id: validatedProfile.id, userId },
        });

        if (!existingProfile) {
          const created = await db.opportunitySearchProfile.create({
            data: {
              id: validatedProfile.id,
              userId,
              tenantId,
              name: validatedProfile.name,
              category: validatedProfile.category,
              keywords: validatedProfile.keywords,
              negativeKeywords: validatedProfile.negativeKeywords || [],
              location: validatedProfile.location || null,
              publicationWindow: validatedProfile.publicationWindow,
              activeIntentRules: (validatedProfile.activeIntentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
              emailPolicy: validatedProfile.emailPolicy,
              resultLimit: validatedProfile.resultLimit,
              isEnabled: validatedProfile.isEnabled,
              sources: validatedProfile.sources,
            },
          });
          validatedProfile.id = created.id;
        }
      } else {
        const created = await db.opportunitySearchProfile.create({
          data: {
            userId,
            tenantId,
            name: validatedProfile.name,
            category: validatedProfile.category,
            keywords: validatedProfile.keywords,
            negativeKeywords: validatedProfile.negativeKeywords || [],
            location: validatedProfile.location || null,
            publicationWindow: validatedProfile.publicationWindow,
            activeIntentRules: (validatedProfile.activeIntentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            emailPolicy: validatedProfile.emailPolicy,
            resultLimit: validatedProfile.resultLimit,
            isEnabled: validatedProfile.isEnabled,
            sources: validatedProfile.sources,
          },
        });
        validatedProfile.id = created.id;
      }
    }

    const runId = options?.runId || randomUUID();

    // 1. Create Run in DB
    await db.opportunitySearchRun.create({
      data: {
        id: runId,
        userId,
        tenantId,
        profileId: validatedProfile.id!,
        status: SearchRunStatusEnum.RUNNING,
        startedAt: new Date(),
        currentStep: 'INITIALIZING',
      },
    });

    // 2. Load existing records for deduplication registry
    const existingDbRecords = await db.opportunityRecord.findMany({
      where: { userId },
    });

    const existingRegistry = new Map<string, NormalizedOpportunityRecord>();
    const existingFingerprints = new Set<string>();

    for (const rec of existingDbRecords) {
      existingFingerprints.add(rec.fingerprint);
      existingRegistry.set(rec.fingerprint, {
        id: rec.id,
        userId: rec.userId,
        tenantId: rec.tenantId,
        profileId: rec.profileId || undefined,
        runId: rec.runId || undefined,
        category: rec.category as OpportunityCategory,
        source: rec.source,
        externalId: rec.externalId,
        sourceUrl: rec.sourceUrl,
        canonicalUrl: rec.canonicalUrl,
        fingerprint: rec.fingerprint,
        title: rec.title,
        description: rec.description,
        organizationName: rec.organizationName,
        authorName: rec.authorName,
        authorProfileUrl: rec.authorProfileUrl,
        authorHeadline: rec.authorHeadline,
        location: rec.location,
        remoteType: rec.remoteType as RemoteType,
        budgetOrSalary: rec.budgetOrSalary,
        projectScope: rec.projectScope,
        primaryEmail: rec.primaryEmail,
        hasQualifyingEmail: rec.hasQualifyingEmail,
        emailEvidence: (rec.emailEvidence as unknown as EmailEvidence) ?? undefined,
        intentScore: rec.intentScore,
        intentEvidence: (rec.intentEvidence as unknown as IntentEvidence) ?? undefined,
        status: rec.status as OpportunityStatus,
        exclusionReason: rec.exclusionReason,
        outreachDraft: (rec.outreachDraft as unknown as OutreachDraft) ?? undefined,
        publishedAt: rec.publishedAt
          ? rec.publishedAt instanceof Date
            ? rec.publishedAt.toISOString()
            : String(rec.publishedAt)
          : null,
        dateConfidence: rec.dateConfidence as PublicationDateConfidence,
        firstSeenAt:
          rec.firstSeenAt instanceof Date
            ? rec.firstSeenAt.toISOString()
            : String(rec.firstSeenAt),
        lastObservedAt:
          rec.lastObservedAt instanceof Date
            ? rec.lastObservedAt.toISOString()
            : String(rec.lastObservedAt),
        createdAt:
          rec.createdAt instanceof Date
            ? rec.createdAt.toISOString()
            : String(rec.createdAt),
        updatedAt:
          rec.updatedAt instanceof Date
            ? rec.updatedAt.toISOString()
            : String(rec.updatedAt),
      });
    }

    // 3. Execute Run
    let result: OrchestrationResult;
    try {
      result = await this.executeProfileRun(validatedProfile, {
        ...options,
        runId,
        existingRegistry,
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      await db.opportunitySearchRun.update({
        where: { id: runId },
        data: {
          status: SearchRunStatusEnum.FAILED,
          errorMessage: errorMsg,
          completedAt: new Date(),
          currentStep: 'FAILED',
        },
      });
      throw err;
    }

    // 4. Persist Records
    for (const rec of result.records) {
      const isExisting = existingFingerprints.has(rec.fingerprint);

      if (isExisting) {
        await db.opportunityRecord.update({
          where: { id: rec.id },
          data: {
            lastObservedAt: new Date(rec.lastObservedAt),
            primaryEmail: rec.primaryEmail,
            hasQualifyingEmail: rec.hasQualifyingEmail,
            emailEvidence: (rec.emailEvidence ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            intentScore: rec.intentScore,
            intentEvidence: (rec.intentEvidence ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            outreachDraft: (rec.outreachDraft ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            status: rec.status as PrismaOpportunityStatus,
            exclusionReason: rec.exclusionReason,
            publishedAt: rec.publishedAt ? new Date(rec.publishedAt) : null,
            dateConfidence: rec.dateConfidence as PrismaDateConfidence,
            budgetOrSalary: rec.budgetOrSalary,
            runId,
          },
        });
      } else {
        await db.opportunityRecord.create({
          data: {
            id: rec.id,
            userId: rec.userId,
            tenantId: rec.tenantId,
            profileId: rec.profileId,
            runId,
            category: rec.category as PrismaOpportunityCategory,
            source: rec.source,
            externalId: rec.externalId,
            sourceUrl: rec.sourceUrl,
            canonicalUrl: rec.canonicalUrl,
            fingerprint: rec.fingerprint,
            title: rec.title,
            description: rec.description,
            organizationName: rec.organizationName,
            authorName: rec.authorName,
            authorProfileUrl: rec.authorProfileUrl,
            authorHeadline: rec.authorHeadline,
            location: rec.location,
            remoteType: rec.remoteType as PrismaRemoteType,
            budgetOrSalary: rec.budgetOrSalary,
            projectScope: rec.projectScope,
            primaryEmail: rec.primaryEmail,
            hasQualifyingEmail: rec.hasQualifyingEmail,
            emailEvidence: (rec.emailEvidence ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            intentScore: rec.intentScore,
            intentEvidence: (rec.intentEvidence ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            outreachDraft: (rec.outreachDraft ?? Prisma.JsonNull) as Prisma.InputJsonValue,
            status: rec.status as PrismaOpportunityStatus,
            exclusionReason: rec.exclusionReason,
            publishedAt: rec.publishedAt ? new Date(rec.publishedAt) : null,
            dateConfidence: rec.dateConfidence as PrismaDateConfidence,
            firstSeenAt: new Date(rec.firstSeenAt),
            lastObservedAt: new Date(rec.lastObservedAt),
          },
        });
        existingFingerprints.add(rec.fingerprint);
      }
    }

    // 5. Update Run Status and Counters
    await db.opportunitySearchRun.update({
      where: { id: runId },
      data: {
        status: result.run.status,
        totalDiscovered: result.run.metrics.totalDiscovered,
        totalQualified: result.run.metrics.totalQualified,
        totalExcludedNoEmail: result.run.metrics.totalExcludedNoEmail,
        totalExcludedLowIntent: result.run.metrics.totalExcludedLowIntent,
        totalExcludedOutsideWindow: result.run.metrics.totalExcludedOutsideWindow,
        totalExcludedCategoryMismatch: result.run.metrics.totalExcludedCategoryMismatch,
        totalDuplicates: result.run.metrics.totalDuplicates,
        totalEnriched: result.run.metrics.totalEnriched,
        currentStep: result.run.currentStep,
        errorMessage: result.run.errorMessage,
        completedAt: result.run.completedAt ? new Date(result.run.completedAt) : new Date(),
      },
    });

    return {
      ...result,
      persistedRunId: runId,
    };
  }
}

export const opportunityOrchestratorService = new OpportunityOrchestratorService();
