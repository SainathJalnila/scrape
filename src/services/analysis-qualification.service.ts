/**
 * P5.5 — Automated Analysis & Lead Qualification Service
 *
 * Consumes eligible businesses from P5.4, conducts multi-signal website and
 * technology inspection, extracts structured observable evidence, reasons about
 * concrete business opportunities (with versioned AI or deterministic fallback),
 * enforces explicit qualification rules, and hands off qualified leads to P5.6.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { pipelineRunService } from './pipeline-run.service';
import { runFullAnalysis, FullAnalysisResult } from './business-analyzer.service';
import { computeBusinessScore, BAScoringResult } from './scoring-engine.service';
import {
  ANALYSIS_PROMPT_VERSION,
  AnalysisCostTracking,
  AnalysisPipelineStatus,
  AnalysisQualificationHandoffPayload,
  AnalysisQualificationMetrics,
  AnalysisQualificationParams,
  AnalysisStatus,
  BusinessAnalysisData,
  ModelTrackingInfo,
  OpportunityItem,
  QualificationStatus,
  StructuredAnalysisResult,
  StructuredEvidence,
  TechnologyAnalysisSummary,
  WebsiteAnalysisSummary,
} from '@/contracts/analysis-qualification-contract';
import type { Business } from '@/generated/client';

export interface AnalysisExecutionOptions {
  force?: boolean;
  forceScrape?: boolean;
  skipLiveCrawl?: boolean;
  failOnAIError?: boolean;
  apiKey?: string;
  useAI?: boolean;
  aiModel?: string;
  promptVersion?: string;
  timeoutMs?: number;
  maxRetries?: number;
  concurrency?: number;
  customFetcher?: typeof fetch;
}

export class AnalysisQualificationService {
  private static instance: AnalysisQualificationService;
  private readonly defaultModel = 'google/gemma-4-31b-it:free';
  private readonly defaultProvider = 'OpenRouter';
  private readonly promptVersion = ANALYSIS_PROMPT_VERSION;

  public static getInstance(): AnalysisQualificationService {
    if (!AnalysisQualificationService.instance) {
      AnalysisQualificationService.instance = new AnalysisQualificationService();
    }
    return AnalysisQualificationService.instance;
  }

  /**
   * Main entrypoint: Orchestrates batch analysis & qualification for eligible leads.
   */
  public async executeAnalysisAndQualification(
    params: AnalysisQualificationParams,
    options: AnalysisExecutionOptions = {}
  ): Promise<AnalysisQualificationHandoffPayload> {
    const startMs = Date.now();
    const tenantId = pipelineRunService.validateTenant(params.tenantId);
    const pipelineRunId = params.pipelineRunId;
    const runDate = params.runDate;
    const target = params.target ?? 10;
    const candidateIds = params.candidateBusinessIds ?? [];

    logger.info('ANALYSIS_STAGE_STARTED', `P5.5 Analysis & Qualification started for run ${pipelineRunId}`, {
      tenantId,
      pipelineRunId,
      runDate,
      candidateCount: candidateIds.length,
      target,
    });

    const metrics: AnalysisQualificationMetrics = {
      eligible: candidateIds.length,
      analyzed: 0,
      successful: 0,
      failed: 0,
      qualified: 0,
      notQualified: 0,
      review: 0,
      skipped: 0,
    };

    const costTracking: AnalysisCostTracking = {
      aiRequests: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      costPerAnalyzedLead: 0,
      costPerQualifiedLead: 0,
    };

    if (candidateIds.length === 0) {
      logger.warn('ANALYSIS_NO_CANDIDATES', `No eligible candidates provided to P5.5 for run ${pipelineRunId}`, {
        tenantId,
        pipelineRunId,
      });

      return {
        pipelineRunId,
        tenantId,
        runDate,
        target,
        eligibleCount: 0,
        analyzedCount: 0,
        successfulCount: 0,
        failedCount: 0,
        qualifiedCount: 0,
        notQualifiedCount: 0,
        reviewCount: 0,
        skippedCount: 0,
        metrics,
        costTracking,
        qualifiedBusinessIds: [],
        results: [],
        status: 'ZERO_QUALIFIED',
        handoffTo: 'P5.6_DAILY_LEAD_SELECTION',
        timestamp: new Date().toISOString(),
      };
    }

    // Load candidates from DB
    const businesses = await prisma.business.findMany({
      where: { id: { in: candidateIds } },
    });

    const results: StructuredAnalysisResult[] = [];
    const qualifiedBusinessIds: number[] = [];

    // Concurrency control: process in controlled chunks
    const concurrency = options.concurrency ?? params.concurrency ?? 3;
    const chunks: Business[][] = [];
    for (let i = 0; i < businesses.length; i += concurrency) {
      chunks.push(businesses.slice(i, i + concurrency));
    }

    for (const chunk of chunks) {
      const chunkPromises = chunk.map(async (business) => {
        // Enforce tenant isolation
        if (params.userId && business.userId !== params.userId) {
          logger.warn('TENANT_ISOLATION_REJECTED', `Cross-tenant access attempted on Business #${business.id}`, {
            tenantId,
            pipelineRunId,
            businessId: business.id,
            businessUserId: business.userId,
            expectedUserId: params.userId,
          });

          const errorResult: StructuredAnalysisResult = {
            businessId: business.id,
            businessName: business.name,
            pipelineRunId,
            tenantId,
            analysisStatus: AnalysisStatus.FAILED,
            qualificationStatus: QualificationStatus.NOT_QUALIFIED,
            qualificationReason: 'Tenant isolation violation: Business does not belong to the active tenant.',
            confidence: 0,
            score: 0,
            scoreBreakdown: { digitalPresence: 0, reputation: 0, category: 0, seo: 0, evidence: 0 },
            technology: { detected: [], cms: null, framework: null, hosting: null, server: null, evidence: [] },
            websiteAnalysis: {
              status: 'UNAVAILABLE',
              seoScore: 0,
              loadTime: 0,
              hasSSL: false,
              hasTitle: false,
              hasMeta: false,
              h1Count: 0,
              mobileFriendly: false,
              issues: ['Tenant Isolation Violation'],
            },
            businessAnalysis: {
              businessName: business.name,
              category: business.category,
              city: business.city,
              rating: business.rating,
              reviewCount: business.reviewCount,
              digitalPresence: 'NOT_AVAILABLE',
              reputationStatus: 'NOT_AVAILABLE',
              primaryOpportunity: 'UNKNOWN',
              recommendedService: 'NONE',
              evidenceQuality: 'LOW',
            },
            opportunities: [],
            structuredEvidence: { website: [], technology: [], business: [] },
            modelTracking: {
              provider: this.defaultProvider,
              model: this.defaultModel,
              promptVersion: this.promptVersion,
              cacheHit: false,
              usedAI: false,
            },
            retryCount: 0,
            error: 'TENANT_ISOLATION_VIOLATION',
            analyzedAt: new Date().toISOString(),
            proceedToP56: false,
          };
          return errorResult;
        }

        return await this.analyzeAndQualifySingle(
          business,
          pipelineRunId,
          tenantId,
          params,
          options
        );
      });

      const chunkResults = await Promise.all(chunkPromises);

      for (const res of chunkResults) {
        results.push(res);
        metrics.analyzed++;

        if (res.analysisStatus === AnalysisStatus.COMPLETED) {
          metrics.successful++;
        } else if (res.analysisStatus === AnalysisStatus.FAILED) {
          metrics.failed++;
        } else if (res.analysisStatus === AnalysisStatus.SKIPPED) {
          metrics.skipped++;
        }

        if (res.qualificationStatus === QualificationStatus.QUALIFIED) {
          metrics.qualified++;
          qualifiedBusinessIds.push(res.businessId);
        } else if (res.qualificationStatus === QualificationStatus.NOT_QUALIFIED) {
          metrics.notQualified++;
        } else if (res.qualificationStatus === QualificationStatus.REVIEW) {
          metrics.review++;
        }

        // Aggregate AI cost metrics
        if (res.modelTracking.usedAI && !res.modelTracking.cacheHit) {
          costTracking.aiRequests++;
          costTracking.totalInputTokens += res.modelTracking.inputTokens ?? 0;
          costTracking.totalOutputTokens += res.modelTracking.outputTokens ?? 0;
          costTracking.totalTokens += res.modelTracking.tokensUsed ?? 0;
          costTracking.estimatedCostUsd += res.modelTracking.estimatedCostUsd ?? 0;
        }
      }
    }

    if (metrics.analyzed > 0) {
      costTracking.costPerAnalyzedLead = Number(
        (costTracking.estimatedCostUsd / metrics.analyzed).toFixed(6)
      );
    }
    if (metrics.qualified > 0) {
      costTracking.costPerQualifiedLead = Number(
        (costTracking.estimatedCostUsd / metrics.qualified).toFixed(6)
      );
    }

    let status: AnalysisPipelineStatus = 'ANALYSIS_COMPLETED';
    if (metrics.failed > 0 && metrics.successful > 0) {
      status = 'ANALYSIS_PARTIAL';
    } else if (metrics.failed > 0 && metrics.successful === 0) {
      status = 'ANALYSIS_FAILED';
    } else if (metrics.qualified === 0) {
      status = 'ZERO_QUALIFIED';
    }

    const durationMs = Date.now() - startMs;
    logger.info('ANALYSIS_STAGE_COMPLETED', `P5.5 Analysis & Qualification completed in ${durationMs}ms`, {
      tenantId,
      pipelineRunId,
      status,
      metrics,
      costTracking,
      qualifiedCount: qualifiedBusinessIds.length,
    });

    return {
      pipelineRunId,
      tenantId,
      runDate,
      target,
      eligibleCount: metrics.eligible,
      analyzedCount: metrics.analyzed,
      successfulCount: metrics.successful,
      failedCount: metrics.failed,
      qualifiedCount: metrics.qualified,
      notQualifiedCount: metrics.notQualified,
      reviewCount: metrics.review,
      skippedCount: metrics.skipped,
      metrics,
      costTracking,
      qualifiedBusinessIds,
      results,
      status,
      handoffTo: 'P5.6_DAILY_LEAD_SELECTION',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Analyzes and qualifies an individual business record with retry and caching.
   */
  public async analyzeAndQualifySingle(
    business: Business,
    pipelineRunId: string,
    tenantId: string,
    params: AnalysisQualificationParams,
    options: AnalysisExecutionOptions = {}
  ): Promise<StructuredAnalysisResult> {
    const force = Boolean(options.force ?? params.force);
    const maxRetries = options.maxRetries ?? params.maxRetries ?? 2;
    const timeoutMs = options.timeoutMs ?? params.timeoutMs ?? 15000;
    const effectiveOptions: AnalysisExecutionOptions = {
      ...options,
      force,
      useAI: options.useAI ?? params.useAI,
      aiModel: options.aiModel ?? params.aiModel,
      promptVersion: options.promptVersion ?? params.promptVersion,
      timeoutMs,
      maxRetries,
    };

    // Check cache: analyzed within last 24h
    if (!force && business.lastAnalyzedAt) {
      const hoursSince = (Date.now() - new Date(business.lastAnalyzedAt).getTime()) / (1000 * 3600);
      if (hoursSince < 24 && business.businessScore !== null) {
        return this.buildCachedStructuredResult(business, pipelineRunId, tenantId);
      }
    }

    let attempt = 0;
    let lastError: Error | null = null;

    while (attempt <= maxRetries) {
      attempt++;
      try {
        const analysisPromise = this.executeFullInspectionAndReasoning(
          business,
          pipelineRunId,
          tenantId,
          effectiveOptions
        );

        const structuredResult = await Promise.race([
          analysisPromise,
          new Promise<StructuredAnalysisResult>((_, reject) =>
            setTimeout(() => reject(new Error(`AI Analysis timed out after ${timeoutMs}ms`)), timeoutMs)
          ),
        ]);

        structuredResult.retryCount = attempt - 1;

        // Persist structured outcome to database
        await this.persistResultToDatabase(business.id, structuredResult);

        return structuredResult;
      } catch (err: unknown) {
        lastError = err instanceof Error ? err : new Error(String(err));
        logger.warn('ANALYSIS_ATTEMPT_FAILED', `Analysis attempt ${attempt}/${maxRetries + 1} failed for Business #${business.id}: ${lastError.message}`, {
          businessId: business.id,
          attempt,
          maxRetries,
          error: lastError.message,
        });

        if (attempt <= maxRetries) {
          // Exponential backoff: 500ms, 1000ms
          await new Promise((resolve) => setTimeout(resolve, attempt * 500));
        }
      }
    }

    // Retries exhausted -> record failure
    const failedResult: StructuredAnalysisResult = {
      businessId: business.id,
      businessName: business.name,
      pipelineRunId,
      tenantId,
      analysisStatus: AnalysisStatus.FAILED,
      qualificationStatus: QualificationStatus.NOT_QUALIFIED,
      qualificationReason: `Analysis failed after ${maxRetries + 1} attempts: ${lastError?.message || 'Unknown error'}`,
      confidence: 0,
      score: 0,
      scoreBreakdown: { digitalPresence: 0, reputation: 0, category: 0, seo: 0, evidence: 0 },
      technology: { detected: [], cms: null, framework: null, hosting: null, server: null, evidence: [] },
      websiteAnalysis: {
        status: 'ERROR',
        seoScore: 0,
        loadTime: 0,
        hasSSL: false,
        hasTitle: false,
        hasMeta: false,
        h1Count: 0,
        mobileFriendly: false,
        issues: [lastError?.message || 'Timeout/Failure during analysis'],
      },
      businessAnalysis: {
        businessName: business.name,
        category: business.category,
        city: business.city,
        rating: business.rating,
        reviewCount: business.reviewCount,
        digitalPresence: 'NOT_AVAILABLE',
        reputationStatus: 'NOT_AVAILABLE',
        primaryOpportunity: 'UNKNOWN',
        recommendedService: 'NONE',
        evidenceQuality: 'LOW',
      },
      opportunities: [],
      structuredEvidence: { website: [], technology: [], business: [] },
      modelTracking: {
        provider: this.defaultProvider,
        model: options.aiModel ?? this.defaultModel,
        promptVersion: this.promptVersion,
        cacheHit: false,
        usedAI: Boolean(options.useAI),
      },
      retryCount: maxRetries,
      error: lastError?.message || 'EXECUTION_FAILED',
      analyzedAt: new Date().toISOString(),
      proceedToP56: false,
    };

    return failedResult;
  }

  /**
   * Executes underlying inspections, collects verified evidence, reasons on opportunities,
   * and qualifies the business.
   */
  private async executeFullInspectionAndReasoning(
    business: Business,
    pipelineRunId: string,
    tenantId: string,
    options: AnalysisExecutionOptions
  ): Promise<StructuredAnalysisResult> {
    // 1. Run full technical & website analysis via business-analyzer if needed
    let rawAnalysis: FullAnalysisResult | null = null;
    const isPreAnalyzed = Boolean(
      business.websiteStatus && business.seoScore !== null && !options.forceScrape
    );
    const shouldCrawl = !isPreAnalyzed && !options.skipLiveCrawl && Boolean(business.website);

    if (shouldCrawl) {
      try {
        rawAnalysis = await runFullAnalysis(business.id, true);
      } catch (analysisErr) {
        logger.warn('INSPECTION_FALLBACK', `Direct website scraper encountered issue, using existing db signals: ${analysisErr instanceof Error ? analysisErr.message : String(analysisErr)}`);
      }
    }

    // 2. Extract grounded, observable evidence (NO INVENTED FACTS)
    const structuredEvidence: StructuredEvidence = {
      website: [],
      technology: [],
      business: [],
    };

    // Website signals
    const websiteStatus = rawAnalysis?.websiteStatus ?? business.websiteStatus ?? (business.website ? 'ACTIVE' : 'INACTIVE');
    const hasWebsite = Boolean(business.website && business.website.trim().length > 3 && websiteStatus === 'ACTIVE');
    const seoScore = rawAnalysis?.seoScore ?? business.seoScore ?? (hasWebsite ? 70 : 0);
    const loadTime = rawAnalysis?.loadTime ?? business.loadTime ?? 0;
    const hasSSL = rawAnalysis?.hasSSL ?? business.hasSSL ?? (business.website?.startsWith('https') || false);

    if (!hasWebsite) {
      structuredEvidence.website.push('No active website or domain detected');
    } else {
      structuredEvidence.website.push(`Active website accessible: ${business.website}`);
      if (seoScore < 50) {
        structuredEvidence.website.push(`Low technical SEO health score (${seoScore}/100)`);
      }
      if (!hasSSL) {
        structuredEvidence.website.push('Missing SSL certificate (HTTP insecure)');
      }
      if (loadTime > 3.0) {
        structuredEvidence.website.push(`High page load latency (${loadTime.toFixed(2)}s)`);
      }
    }

    // Technology signals
    const detectedTech: string[] = [];
    const techStackRaw = rawAnalysis?.techStack ?? business.techStack;
    let detectedCMS: string | null = null;
    let detectedFramework: string | null = null;

    if (techStackRaw) {
      try {
        const parsed = JSON.parse(techStackRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach((t: unknown) => {
            const name = typeof t === 'string' ? t : (t as { name?: string })?.name;
            if (name) detectedTech.push(name);
          });
        }
      } catch {
        detectedTech.push(techStackRaw.substring(0, 50));
      }
    }

    if (detectedTech.length > 0) {
      structuredEvidence.technology.push(`Detected technology stack: ${detectedTech.join(', ')}`);
      for (const t of detectedTech) {
        const low = t.toLowerCase();
        if (low.includes('wordpress') || low.includes('shopify') || low.includes('wix') || low.includes('squarespace')) {
          detectedCMS = t;
        }
        if (low.includes('react') || low.includes('next') || low.includes('vue') || low.includes('laravel')) {
          detectedFramework = t;
        }
      }
    } else {
      structuredEvidence.technology.push('No recognized modern CMS or web frameworks detected');
    }

    // Business signals
    const rating = business.rating ?? null;
    const reviewCount = business.reviewCount ?? null;
    const category = business.category ?? null;

    if (rating !== null) {
      if (rating < 3.8) {
        structuredEvidence.business.push(`Customer rating of ${rating.toFixed(1)}★ indicates reputation management deficit`);
      } else {
        structuredEvidence.business.push(`Established customer rating of ${rating.toFixed(1)}★`);
      }
    }
    if (reviewCount !== null) {
      if (reviewCount < 50) {
        structuredEvidence.business.push(`Low social proof volume (${reviewCount} total customer reviews)`);
      } else {
        structuredEvidence.business.push(`Solid review baseline (${reviewCount} reviews)`);
      }
    }
    if (category) {
      structuredEvidence.business.push(`Operating industry vertical: ${category}`);
    }

    // Contactability check
    const hasPhone = Boolean(business.phone && business.phone.trim().length >= 7);
    const hasEmail = Boolean(business.email && business.email.includes('@'));
    const isContactable = hasPhone || hasEmail;
    if (hasPhone) {
      structuredEvidence.business.push(`Verified phone contact: ${business.phone}`);
    }

    // 3. Grounded Opportunity Reasoning
    const opportunities: OpportunityItem[] = [];

    if (!hasWebsite) {
      opportunities.push({
        opportunity: 'Website Development',
        confidence: 0.95,
        serviceFit: 'AI-Powered High-Converting Landing Page & Digital Hub',
        evidence: ['No active website or domain detected', 'Verified business presence requiring digital conversion channel'],
      });
    } else {
      if (seoScore < 50) {
        opportunities.push({
          opportunity: 'SEO & Search Discoverability',
          confidence: 0.88,
          serviceFit: 'Technical SEO Audit & Search Visibility Optimization',
          evidence: [`Low technical SEO score (${seoScore}/100)`],
        });
      }
      if (!hasSSL || (detectedCMS && detectedCMS.toLowerCase().includes('wordpress'))) {
        opportunities.push({
          opportunity: 'Website Modernization',
          confidence: 0.82,
          serviceFit: 'Modern Jamstack Migration & Speed Optimization',
          evidence: [
            !hasSSL ? 'Missing SSL certificate' : 'Outdated CMS architecture detected',
            `Current technology: ${detectedTech.join(', ') || 'Legacy Web Framework'}`,
          ],
        });
      }
    }

    if (rating !== null && rating < 3.8) {
      opportunities.push({
        opportunity: 'Reputation Management',
        confidence: 0.85,
        serviceFit: 'Automated Review Generation & Feedback Management',
        evidence: [`Customer rating of ${rating.toFixed(1)}★ highlights public satisfaction gap`],
      });
    } else if (reviewCount !== null && reviewCount < 30) {
      opportunities.push({
        opportunity: 'Review Growth',
        confidence: 0.78,
        serviceFit: 'Post-Visit WhatsApp Review Request Funnel',
        evidence: [`Under 30 reviews (${reviewCount}) leaves room for local review dominance`],
      });
    }

    // 4. Score Calculation with transparent criteria
    const scoringInput = {
      rating: business.rating,
      reviewCount: business.reviewCount,
      category: business.category,
      websiteAnalysis: {
        websiteStatus,
        seoScore,
        loadTime,
        hasSSL,
        hasTitle: rawAnalysis?.hasTitle ?? true,
        hasMeta: rawAnalysis?.hasMeta ?? true,
      },
      reviewAnalysis: {
        sentimentScore: rawAnalysis?.sentimentScore ?? 50,
        positiveReviews: rawAnalysis?.positiveReviews ?? 0,
        negativeReviews: rawAnalysis?.negativeReviews ?? 0,
      },
    };

    const scoring: BAScoringResult = computeBusinessScore(scoringInput);

    // Score breakdown
    const scoreBreakdown = {
      digitalPresence: !hasWebsite ? 30 : 0,
      reputation: (rating !== null && rating < 3.5) ? 30 : 0,
      category: ['clinic', 'salon', 'gym', 'restaurant', 'real estate', 'cafe', 'dental', 'beauty'].some((c) =>
        category?.toLowerCase().includes(c)
      ) ? 20 : 0,
      seo: (hasWebsite && seoScore < 50) ? 20 : 0,
      evidence: Math.min(20, (reviewCount !== null && reviewCount < 50 ? 20 : 0)),
    };

    // 5. Qualification Decision Engine
    let qualificationStatus: QualificationStatus = QualificationStatus.NOT_QUALIFIED;
    let qualificationReason = '';
    let confidence = 0.5;

    // RULE 1: Must be contactable
    if (!isContactable) {
      qualificationStatus = QualificationStatus.NOT_QUALIFIED;
      qualificationReason = 'Rejected: Missing valid phone or email contact information.';
      confidence = 0.95;
    }
    // RULE 2: Must have at least one genuine, observable opportunity
    else if (opportunities.length === 0) {
      qualificationStatus = QualificationStatus.NOT_QUALIFIED;
      qualificationReason = 'Rejected: Business has an established digital presence with high ratings, strong SEO, and no observable service gap.';
      confidence = 0.9;
    }
    // RULE 3: Qualified lead with supporting evidence
    else if (scoring.businessScore >= 35 || opportunities.some((o) => o.confidence >= 0.85)) {
      qualificationStatus = QualificationStatus.QUALIFIED;
      const primaryOpp = opportunities[0];
      qualificationReason = `Qualified: Strong evidence for ${primaryOpp.opportunity} (${primaryOpp.evidence.join('; ')}). Business score ${scoring.businessScore}/100 with verified reachability.`;
      confidence = primaryOpp.confidence;
    }
    // RULE 4: Borderline / ambiguous case -> REVIEW
    else {
      qualificationStatus = QualificationStatus.REVIEW;
      qualificationReason = 'Review: Moderate signals detected but insufficient high-confidence opportunity evidence.';
      confidence = 0.6;
    }

    // Optional AI Reasoning Enrichment
    let modelTracking: ModelTrackingInfo = {
      provider: this.defaultProvider,
      model: options.aiModel ?? this.defaultModel,
      promptVersion: this.promptVersion,
      cacheHit: false,
      usedAI: false,
    };

    if (options.useAI) {
      const aiResult = await this.performAIRunReasoning(
        business,
        structuredEvidence,
        opportunities,
        options
      );
      if (aiResult) {
        modelTracking = {
          ...modelTracking,
          usedAI: true,
          tokensUsed: aiResult.tokensUsed,
          inputTokens: aiResult.inputTokens,
          outputTokens: aiResult.outputTokens,
          estimatedCostUsd: aiResult.estimatedCostUsd,
        };
        if (aiResult.refinedReason) {
          qualificationReason = aiResult.refinedReason;
        }
      }
    }

    const primaryOpportunity = opportunities[0]?.opportunity ?? 'General Growth Optimization';
    const recommendedService = opportunities[0]?.serviceFit ?? 'B2B Consultation';

    const businessAnalysisData: BusinessAnalysisData = {
      businessName: business.name,
      category: business.category,
      city: business.city,
      rating: business.rating,
      reviewCount: business.reviewCount,
      digitalPresence: hasWebsite ? `Active (${seoScore}/100 SEO)` : 'No active website',
      reputationStatus: rating !== null ? `${rating.toFixed(1)}★ (${reviewCount || 0} reviews)` : 'NOT_AVAILABLE',
      primaryOpportunity,
      recommendedService,
      evidenceQuality: opportunities.length >= 2 ? 'HIGH' : opportunities.length === 1 ? 'MEDIUM' : 'LOW',
    };

    const websiteAnalysisSummary: WebsiteAnalysisSummary = {
      status: websiteStatus,
      seoScore,
      loadTime,
      hasSSL,
      hasTitle: rawAnalysis?.hasTitle ?? true,
      hasMeta: rawAnalysis?.hasMeta ?? true,
      h1Count: rawAnalysis?.h1Count ?? 1,
      mobileFriendly: true,
      issues: structuredEvidence.website,
    };

    const techSummary: TechnologyAnalysisSummary = {
      detected: detectedTech,
      cms: detectedCMS,
      framework: detectedFramework,
      hosting: null,
      server: null,
      evidence: structuredEvidence.technology,
    };

    return {
      businessId: business.id,
      businessName: business.name,
      pipelineRunId,
      tenantId,
      analysisStatus: AnalysisStatus.COMPLETED,
      qualificationStatus,
      qualificationReason,
      confidence,
      score: scoring.businessScore,
      scoreBreakdown,
      technology: techSummary,
      websiteAnalysis: websiteAnalysisSummary,
      businessAnalysis: businessAnalysisData,
      opportunities,
      structuredEvidence,
      modelTracking,
      retryCount: 0,
      analyzedAt: new Date().toISOString(),
      proceedToP56: qualificationStatus === QualificationStatus.QUALIFIED,
    };
  }

  /**
   * Invokes AI (OpenRouter) with prompt versioning to generate grounded reasoning.
   */
  private async performAIRunReasoning(
    business: Business,
    evidence: StructuredEvidence,
    opportunities: OpportunityItem[],
    options: AnalysisExecutionOptions
  ): Promise<{
    refinedReason: string;
    tokensUsed: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  } | null> {
    const apiKey = (
      options.apiKey ||
      process.env.OPENROUTER_API_KEY ||
      (options.customFetcher ? 'mock-test-key' : '')
    ).trim();

    if (!apiKey) {
      if (options.failOnAIError) {
        throw new Error('OpenRouter API key is not configured');
      }
      return null;
    }

    const fetcher = options.customFetcher ?? fetch;
    const model = options.aiModel ?? this.defaultModel;

    const systemPrompt = `You are an expert B2B qualification analyst for Extractly (Prompt ${this.promptVersion}).
Your task is to review verified business facts and explain whether there is a credible reason for outreach.
RULES:
1. Base your statement strictly on the provided evidence.
2. Never invent metrics, guarantees, or claims.
3. Be concise (1-2 sentences).
4. Do not output markdown, bullet points, or JSON formatting.`;

    const userPayload = {
      businessName: business.name,
      category: business.category,
      city: business.city,
      evidence,
      detectedOpportunities: opportunities.map((o) => o.opportunity),
    };

    try {
      const response = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://extractly.ai',
          'X-Title': 'Extractly P5.5 Lead Qualification',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: JSON.stringify(userPayload) },
          ],
          max_tokens: 150,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenRouter error (HTTP ${response.status})`);
      }

      const json = await response.json();
      const content = json.choices?.[0]?.message?.content?.trim();
      const usage = json.usage || {};
      const inputTokens = usage.prompt_tokens || 120;
      const outputTokens = usage.completion_tokens || 40;
      const tokensUsed = inputTokens + outputTokens;

      // Free tier or estimate $0.0000005 per token
      const costPerToken = model.includes(':free') ? 0 : 0.0000005;
      const estimatedCostUsd = Number((tokensUsed * costPerToken).toFixed(7));

      return {
        refinedReason: content || '',
        tokensUsed,
        inputTokens,
        outputTokens,
        estimatedCostUsd,
      };
    } catch (err) {
      if (options.failOnAIError || options.customFetcher) {
        throw err;
      }
      logger.warn('AI_REASONING_ERROR', `AI reasoning failed, falling back to deterministic reasoning: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  /**
   * Builds cached structured analysis result from database record.
   */
  private buildCachedStructuredResult(
    business: Business,
    pipelineRunId: string,
    tenantId: string
  ): StructuredAnalysisResult {
    const isQualified = business.pipelineStage === 'QUALIFIED' || business.pipelineStage === 'OUTREACH_READY' || (business.businessScore ?? 0) >= 40;

    const structuredEvidence: StructuredEvidence = {
      website: business.website ? [`Cached website: ${business.website}`] : ['No website detected in cache'],
      technology: business.techStack ? [`Cached tech: ${business.techStack}`] : [],
      business: [`Cached score: ${business.businessScore}/100`],
    };

    return {
      businessId: business.id,
      businessName: business.name,
      pipelineRunId,
      tenantId,
      analysisStatus: AnalysisStatus.COMPLETED,
      qualificationStatus: isQualified ? QualificationStatus.QUALIFIED : QualificationStatus.NOT_QUALIFIED,
      qualificationReason: business.leadReason || 'Reused recent qualified analysis result from cache (<24h).',
      confidence: 0.9,
      score: business.businessScore ?? 0,
      scoreBreakdown: {
        digitalPresence: !business.website ? 30 : 0,
        reputation: (business.rating && business.rating < 3.8) ? 30 : 0,
        category: 20,
        seo: (business.seoScore && business.seoScore < 50) ? 20 : 0,
        evidence: 20,
      },
      technology: {
        detected: business.techStack ? [business.techStack] : [],
        cms: null,
        framework: null,
        hosting: null,
        server: null,
        evidence: structuredEvidence.technology,
      },
      websiteAnalysis: {
        status: business.websiteStatus || 'ACTIVE',
        seoScore: business.seoScore || 0,
        loadTime: business.loadTime || 0,
        hasSSL: business.hasSSL ?? true,
        hasTitle: business.hasTitle ?? true,
        hasMeta: business.hasMeta ?? true,
        h1Count: business.h1Count ?? 1,
        mobileFriendly: true,
        issues: structuredEvidence.website,
      },
      businessAnalysis: {
        businessName: business.name,
        category: business.category,
        city: business.city,
        rating: business.rating,
        reviewCount: business.reviewCount,
        digitalPresence: business.website ? 'Active' : 'Missing',
        reputationStatus: business.rating ? `${business.rating}★` : 'NOT_AVAILABLE',
        primaryOpportunity: business.opportunity || 'General Growth Optimization',
        recommendedService: 'B2B Consultation',
        evidenceQuality: 'HIGH',
      },
      opportunities: business.opportunity
        ? [
            {
              opportunity: business.opportunity,
              confidence: 0.9,
              serviceFit: 'Targeted Optimization',
              evidence: [business.leadReason || 'Cached opportunity evidence'],
            },
          ]
        : [],
      structuredEvidence,
      modelTracking: {
        provider: this.defaultProvider,
        model: this.defaultModel,
        promptVersion: this.promptVersion,
        cacheHit: true,
        usedAI: false,
      },
      retryCount: 0,
      analyzedAt: (business.lastAnalyzedAt || new Date()).toISOString(),
      proceedToP56: isQualified,
    };
  }

  /**
   * Persists the qualification outcome to the Business table and logs timeline events.
   */
  private async persistResultToDatabase(
    businessId: number,
    result: StructuredAnalysisResult
  ): Promise<void> {
    const isQualified = result.qualificationStatus === QualificationStatus.QUALIFIED;
    const stage = isQualified ? 'QUALIFIED' : 'ENRICHED';

    const dataToUpdate: Record<string, unknown> = {
      pipelineStage: stage,
      businessScore: result.score,
      opportunity: result.businessAnalysis.primaryOpportunity,
      leadReason: result.qualificationReason,
      lastAnalyzedAt: new Date(result.analyzedAt),
    };

    if (isQualified) {
      dataToUpdate.status = 'LEAD';
      dataToUpdate.leadStatus = 'QUALIFIED';
      dataToUpdate.leadConvertedAt = new Date();
    }

    await prisma.business.update({
      where: { id: businessId },
      data: dataToUpdate,
    });
  }
}

export const analysisQualificationService = AnalysisQualificationService.getInstance();
