/**
 * P5.6 — Daily Lead Selection & Target Control Service
 *
 * Implements deterministic selection of qualified leads up to the configured daily target,
 * enforces strict daily caps, protects against concurrency via distributed locking and transactions,
 * guarantees idempotency, evaluates previous outreach history and contactability,
 * separates selected leads from reserve pool without data loss, and delivers a structured
 * handoff to P5.7 (Personalized Message Generation).
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { deduplicationService } from './deduplication.service';
import { pipelineRunService, getCurrentISTDate } from './pipeline-run.service';
import { leadLifecycleService } from './lead-lifecycle.service';
import {
  DEFAULT_DAILY_LEAD_TARGET,
  LeadSelectionHandoffPayload,
  LeadSelectionMetrics,
  LeadSelectionParams,
  LeadSelectionPipelineStatus,
  SelectedLeadRecord,
  SelectionReasonCode,
  SelectionStatus,
} from '@/contracts/lead-selection-contract';
import { Prisma, type Business, type DailyLeadSelection } from '@/generated/client';

/**
 * Validates whether a business record matches the configured target category / vertical.
 * Excludes clearly unrelated categories (e.g., E-commerce when targeting Dental Clinic).
 */
export function matchesTargetCategory(
  bizCategory: string | null | undefined,
  bizType: string | null | undefined,
  bizName: string | null | undefined,
  targetCategory: string | null | undefined
): boolean {
  if (!targetCategory || !targetCategory.trim()) return true;

  const target = targetCategory.trim().toLowerCase();
  const cat = (bizCategory || '').trim().toLowerCase();
  const type = (bizType || '').trim().toLowerCase();
  const name = (bizName || '').trim().toLowerCase();

  const verticalKeywords: Record<string, string[]> = {
    dental: ['dental', 'dentist', 'orthodont', 'teeth', 'tooth', 'endodont', 'periodont', 'oral care', 'dental clinic'],
    restaurant: ['restaurant', 'cafe', 'bistro', 'eatery', 'dining', 'food', 'bar & grill', 'kitchen', 'pizzeria'],
    ecommerce: ['ecommerce', 'e-commerce', 'online store', 'clothing store', 'retailer', 'apparel', 'boutique', 'shop'],
    healthcare: ['clinic', 'hospital', 'doctor', 'physician', 'medical', 'health', 'healthcare'],
    realestate: ['real estate', 'realtor', 'property', 'properties', 'broker', 'realty'],
  };

  let targetFamily: string | null = null;
  for (const [family, keywords] of Object.entries(verticalKeywords)) {
    if (keywords.some((k) => target.includes(k) || k.includes(target))) {
      targetFamily = family;
      break;
    }
  }

  const explicitRecordCategory = cat || type;
  if (explicitRecordCategory) {
    if (explicitRecordCategory.includes(target) || target.includes(explicitRecordCategory)) {
      return true;
    }

    if (targetFamily && verticalKeywords[targetFamily]) {
      const familyKws = verticalKeywords[targetFamily];
      const matchesFamily = familyKws.some((k) => explicitRecordCategory.includes(k));
      if (matchesFamily) return true;

      for (const [otherFamily, otherKws] of Object.entries(verticalKeywords)) {
        if (otherFamily !== targetFamily) {
          const matchesOther = otherKws.some((k) => explicitRecordCategory.includes(k));
          if (matchesOther) {
            return false;
          }
        }
      }
    }

    const targetTokens = target.split(/[\s,/-]+/).filter((t) => t.length > 2);
    const hasTokenOverlap = targetTokens.some((t) => explicitRecordCategory.includes(t));
    if (hasTokenOverlap) return true;

    return false;
  }

  if (name && targetFamily && verticalKeywords[targetFamily]) {
    const familyKws = verticalKeywords[targetFamily];
    if (familyKws.some((k) => name.includes(k))) {
      return true;
    }
  }

  return false;
}

/**
 * Validates whether a business record matches the configured target location.
 */
export function matchesTargetLocation(
  bizLocation: string | null | undefined,
  bizCity: string | null | undefined,
  bizAddress: string | null | undefined,
  targetLocation: string | null | undefined
): boolean {
  if (!targetLocation || !targetLocation.trim()) return true;

  const target = targetLocation.trim().toLowerCase();
  const loc = (bizLocation || '').trim().toLowerCase();
  const city = (bizCity || '').trim().toLowerCase();
  const addr = (bizAddress || '').trim().toLowerCase();

  if (city.includes(target) || target.includes(city && city.length > 2 ? city : '___not_matched___')) {
    return true;
  }
  if (loc.includes(target) || addr.includes(target)) {
    return true;
  }

  const targetTokens = target.split(/[\s,/-]+/).filter((t) => t.length > 2);
  if (targetTokens.some((t) => city.includes(t) || loc.includes(t) || addr.includes(t))) {
    return true;
  }

  return false;
}

export class LeadSelectionService {
  private static instance: LeadSelectionService;

  public static getInstance(): LeadSelectionService {
    if (!LeadSelectionService.instance) {
      LeadSelectionService.instance = new LeadSelectionService();
    }
    return LeadSelectionService.instance;
  }

  /**
   * Resolves the configured daily outreach target for this tenant/user.
   * Priority: Explicit param > AutosenderConfig.dailyOutreachTarget > DEFAULT_DAILY_LEAD_TARGET (10)
   */
  public async resolveDailyTarget(userId?: number, tenantId?: string): Promise<number> {
    if (userId) {
      try {
        const config = await prisma.autosenderConfig.findUnique({
          where: { userId },
          select: { dailyOutreachTarget: true },
        });
        if (config?.dailyOutreachTarget && config.dailyOutreachTarget > 0) {
          return config.dailyOutreachTarget;
        }
      } catch (err: unknown) {
        logger.warn('TARGET_CONFIG_FETCH_FAILED', `Could not read AutosenderConfig for user ${userId}`, {
          tenantId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return DEFAULT_DAILY_LEAD_TARGET;
  }

  /**
   * Deterministic lead ranking comparator.
   * Preferred selection order (Section 6 & 7):
   * 1. Highest qualification score (businessScore, 0-100)
   * 2. Existing business priority (HIGH > MEDIUM > LOW)
   * 3. Hot lead flag (isHotLead: true first)
   * 4. Strongest opportunity (presence & length of opportunity analysis)
   * 5. Evidence & reputation (reviewCount * rating + seoScore)
   * 6. Deterministic tie-breaker: ID ascending (NEVER RANDOM)
   */
  public compareLeads(a: Business, b: Business): number {
    // 1. Highest qualification score (businessScore)
    const scoreA = a.businessScore ?? 0;
    const scoreB = b.businessScore ?? 0;
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // 2. Existing business priority (HIGH > MEDIUM > LOW)
    const priorityWeights: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
    const prioA = priorityWeights[a.priority?.toUpperCase() || ''] || 0;
    const prioB = priorityWeights[b.priority?.toUpperCase() || ''] || 0;
    if (prioA !== prioB) {
      return prioB - prioA;
    }

    // 3. Hot lead flag
    const hotA = a.isHotLead ? 1 : 0;
    const hotB = b.isHotLead ? 1 : 0;
    if (hotA !== hotB) {
      return hotB - hotA;
    }

    // 4. Strongest opportunity
    const oppLenA = (a.opportunity?.trim() || '').length;
    const oppLenB = (b.opportunity?.trim() || '').length;
    if (oppLenA !== oppLenB) {
      return oppLenB - oppLenA;
    }

    // 5. Evidence & reputation
    const evA = (a.reviewCount ?? 0) * (a.rating ?? 0) + (a.seoScore ?? 0);
    const evB = (b.reviewCount ?? 0) * (b.rating ?? 0) + (b.seoScore ?? 0);
    if (evA !== evB) {
      return evB - evA;
    }

    // 6. Deterministic tie-breaker: ID ascending
    return a.id - b.id;
  }

  /**
   * P5.13: Queries existing eligible qualified leads in the database without performing selection.
   * Reuses canonical qualification, deduplication, contactability, and campaign rules.
   */
  public async getExistingEligibleQualifiedLeads(params: {
    userId: number;
    tenantId: string;
    channel?: string;
    candidateQualifiedBusinessIds?: number[];
    minimumScore?: number;
    requireValidPhone?: boolean;
    excludeDuplicates?: boolean;
    excludeRecentlyContacted?: boolean;
    excludeBlocked?: boolean;
    excludeOptedOut?: boolean;
    excludeAlreadyContacted?: boolean;
    excludeAlreadyReplied?: boolean;
    excludeCustomers?: boolean;
    excludeLost?: boolean;
    category?: string | null;
    businessType?: string | null;
    location?: string | null;
    minRating?: number | null;
    maxRating?: number | null;
    minReviews?: number | null;
    onlyWithWebsite?: boolean | null;
    onlyHotLeads?: boolean | null;
  }): Promise<{
    candidateCount: number;
    eligiblePool: Array<{ business: Business; cleanPhone: string }>;
    excludedRecords: Array<{ business: Business; status: SelectionStatus; reasonCode: SelectionReasonCode; reason: string }>;
  }> {
    const channel = params.channel || 'WHATSAPP';
    const tenantId = pipelineRunService.validateTenant(params.tenantId);
    const userId = params.userId;

    let candidateBusinesses: Business[] = [];
    if (params.candidateQualifiedBusinessIds !== undefined) {
      if (params.candidateQualifiedBusinessIds.length > 0) {
        candidateBusinesses = await prisma.business.findMany({
          where: {
            id: { in: params.candidateQualifiedBusinessIds },
          },
        });
      } else {
        candidateBusinesses = [];
      }
    } else {
      candidateBusinesses = await prisma.business.findMany({
        where: {
          userId,
          OR: [
            { pipelineStage: 'QUALIFIED' },
            { pipelineStage: 'OUTREACH_READY' },
            { leadStatus: 'QUALIFIED' },
          ],
          status: { not: 'CUSTOMER' },
        },
      });
    }

    const candidateCount = candidateBusinesses.length;
    if (candidateCount === 0) {
      return { candidateCount: 0, eligiblePool: [], excludedRecords: [] };
    }

    const candidateIds = candidateBusinesses.map((b) => b.id);
    const recentOutreachLogs = await prisma.autosenderLog.findMany({
      where: {
        businessId: { in: candidateIds },
        status: { in: ['SENT', 'DELIVERED', 'SUCCESS', 'QUEUED'] },
      },
      select: { businessId: true, createdAt: true },
    });
    const contactedBusinessIds = new Set<number>(recentOutreachLogs.map((l) => l.businessId));

    const eligiblePool: { business: Business; cleanPhone: string }[] = [];
    const excludedRecords: { business: Business; status: SelectionStatus; reasonCode: SelectionReasonCode; reason: string }[] = [];

    for (const business of candidateBusinesses) {
      // Tenant Isolation check
      if (userId && business.userId !== userId) {
        excludedRecords.push({
          business,
          status: SelectionStatus.EXCLUDED_BLOCKED,
          reasonCode: SelectionReasonCode.BLOCKED,
          reason: 'Tenant isolation violation: Business belongs to a different tenant.',
        });
        continue;
      }

      // Check A: Minimum score check (if configured)
      if (params.minimumScore !== undefined && params.minimumScore > 0) {
        const score = business.businessScore ?? 0;
        if (score < params.minimumScore) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Qualification score (${score}) is below configured minimum (${params.minimumScore}).`,
          });
          continue;
        }
      }

      // Check B: Ineligible Status / Customers
      if (params.excludeCustomers !== false && (business.status === 'CUSTOMER' || business.leadStatus === 'WON')) {
        excludedRecords.push({
          business,
          status: SelectionStatus.EXCLUDED_INELIGIBLE,
          reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
          reason: 'Business is already a converted customer or won deal.',
        });
        continue;
      }

      // Check C: Blocked / Archived
      if (params.excludeBlocked !== false) {
        if (business.status === 'ARCHIVED') {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_BLOCKED,
            reasonCode: SelectionReasonCode.BLOCKED,
            reason: 'Business is marked as ARCHIVED.',
          });
          continue;
        }

        const isTenantBlocked = deduplicationService.isTenantBlocked(
          tenantId,
          business.phone,
          business.email,
          business.website
        );
        if (isTenantBlocked) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_BLOCKED,
            reasonCode: SelectionReasonCode.BLOCKED,
            reason: 'Business matched tenant blocklist.',
          });
          continue;
        }
      }

      // Check D: Opted Out / Lost
      if (params.excludeOptedOut !== false || params.excludeLost !== false) {
        if (business.leadStatus === 'LOST' || business.lifecycleStatus === 'LOST') {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_OPTED_OUT,
            reasonCode: SelectionReasonCode.OPTED_OUT,
            reason: 'Business is marked as LOST or opted out of outreach.',
          });
          continue;
        }
      }

      // Check E: Previous Outreach / Already Contacted / Already Replied
      const isReplied = business.leadStatus === 'REPLIED' || business.lifecycleStatus === 'REPLIED';
      if (params.excludeAlreadyReplied !== false && isReplied) {
        excludedRecords.push({
          business,
          status: SelectionStatus.EXCLUDED_ALREADY_CONTACTED,
          reasonCode: SelectionReasonCode.ALREADY_CONTACTED,
          reason: 'Business already replied in an existing campaign.',
        });
        continue;
      }

      const shouldExcludeContacted = params.excludeRecentlyContacted !== false || params.excludeAlreadyContacted !== false;
      if (shouldExcludeContacted) {
        const alreadyContacted =
          business.messageSent ||
          business.lastMessageAt !== null ||
          ['CONTACTED', 'PROPOSAL', 'NEGOTIATION', 'WON'].includes(business.leadStatus || '') ||
          ['SENT', 'DELIVERED', 'READ', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(business.lifecycleStatus || '') ||
          contactedBusinessIds.has(business.id);

        if (alreadyContacted) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_ALREADY_CONTACTED,
            reasonCode: SelectionReasonCode.ALREADY_CONTACTED,
            reason: 'Business was previously contacted or received outreach message.',
          });
          continue;
        }
      }

      // Check G: Target Category / Vertical Match
      const targetCategory = params.category || params.businessType;
      if (targetCategory && !matchesTargetCategory(business.category, business.businessType, business.name, targetCategory)) {
        excludedRecords.push({
          business,
          status: SelectionStatus.EXCLUDED_INELIGIBLE,
          reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
          reason: `Business category '${business.category || business.businessType || 'UNKNOWN'}' does not match target category '${targetCategory}'.`,
        });
        continue;
      }

      // Check H: Target Location Match
      if (params.location && !matchesTargetLocation(business.location, business.city, business.address, params.location)) {
        excludedRecords.push({
          business,
          status: SelectionStatus.EXCLUDED_INELIGIBLE,
          reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
          reason: `Business location '${business.city || business.location || 'UNKNOWN'}' does not match target location '${params.location}'.`,
        });
        continue;
      }

      // Check I: Rating Range
      if (params.minRating != null && params.minRating > 0) {
        if (business.rating === null || business.rating === undefined || business.rating < params.minRating) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Business rating (${business.rating ?? 'none'}) is below minimum requirement (${params.minRating}).`,
          });
          continue;
        }
      }
      if (params.maxRating != null && params.maxRating > 0) {
        if (business.rating !== null && business.rating !== undefined && business.rating > params.maxRating) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Business rating (${business.rating}) exceeds maximum limit (${params.maxRating}).`,
          });
          continue;
        }
      }

      // Check J: Review Count
      if (params.minReviews != null && params.minReviews > 0) {
        const reviews = business.reviewCount ?? 0;
        if (reviews < params.minReviews) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Business review count (${reviews}) is below minimum requirement (${params.minReviews}).`,
          });
          continue;
        }
      }

      // Check K: Require Verified Website
      if (params.onlyWithWebsite === true) {
        const hasWebsite = Boolean(business.website && business.website.trim().length > 0 && business.websiteStatus !== 'INVALID');
        if (!hasWebsite) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Business does not have a verified website as required by pipeline configuration.`,
          });
          continue;
        }
      }

      // Check L: Hot Leads Only
      if (params.onlyHotLeads === true) {
        const isHot = Boolean(business.isHotLead || (business.businessScore ?? 0) >= 80);
        if (!isHot) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_INELIGIBLE,
            reasonCode: SelectionReasonCode.INELIGIBLE_STATUS,
            reason: `Business is not classified as a Hot Lead.`,
          });
          continue;
        }
      }

      // Check F: WhatsApp Contactability
      if (channel === 'WHATSAPP') {
        const rawPhone = business.phone?.trim();
        const cleanPhone = rawPhone
          ? normalizePhoneNumberSync(rawPhone, {
              city: business.city || undefined,
              country: business.country || 'India',
            })
          : null;

        const isE164 = Boolean(cleanPhone && /^\+[1-9]\d{6,14}$/.test(cleanPhone));

        // Check F: WhatsApp Contactability & Availability (P6.3)
        if (params.requireValidPhone !== false && (!isE164 || !cleanPhone)) {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_NOT_CONTACTABLE,
            reasonCode: SelectionReasonCode.INVALID_OR_MISSING_PHONE,
            reason: `Lead is qualified but phone '${business.phone || 'MISSING'}' is not a valid WhatsApp-capable E.164 number.`,
          });
          continue;
        }

        if (business.whatsappStatus === 'NOT_AVAILABLE') {
          excludedRecords.push({
            business,
            status: SelectionStatus.EXCLUDED_WHATSAPP_UNAVAILABLE,
            reasonCode: SelectionReasonCode.WHATSAPP_NOT_AVAILABLE,
            reason: `Lead phone '${business.phone}' has been verified as unavailable on WhatsApp.`,
          });
          continue;
        }

        eligiblePool.push({ business, cleanPhone: cleanPhone || business.phone || '' });
      } else {
        eligiblePool.push({ business, cleanPhone: business.phone || '' });
      }
    }

    eligiblePool.sort((a, b) => this.compareLeads(a.business, b.business));
    return { candidateCount, eligiblePool, excludedRecords };
  }

  /**
   * Main entrypoint for P5.6: Daily Lead Selection & Target Control.
   */
  public async executeLeadSelection(params: LeadSelectionParams): Promise<LeadSelectionHandoffPayload> {
    const startTime = Date.now();
    const tenantId = pipelineRunService.validateTenant(params.tenantId);
    const pipelineRunId = params.pipelineRunId;
    const runDate = params.runDate || getCurrentISTDate();
    const channel = params.channel || 'WHATSAPP';
    const userId = params.userId || 1;

    // Resolve configurable target
    const dailyTarget =
      params.dailyLeadTarget !== undefined && params.dailyLeadTarget > 0
        ? params.dailyLeadTarget
        : await this.resolveDailyTarget(userId, tenantId);

    logger.info('LEAD_SELECTION_STARTED', `P5.6 Daily Lead Selection started for run ${pipelineRunId}`, {
      tenantId,
      pipelineRunId,
      runDate,
      dailyTarget,
      channel,
      candidateCount: params.candidateQualifiedBusinessIds?.length ?? 'all_qualified',
    });

    // ─────────────────────────────────────────────────────────────
    // 1. IDEMPOTENCY CHECK (Section 13)
    // ─────────────────────────────────────────────────────────────
    const existingSelections = await prisma.dailyLeadSelection.findMany({
      where: {
        pipelineRunId,
        tenantId,
      },
      include: { business: true },
      orderBy: { rank: 'asc' },
    });

    if (existingSelections.length > 0 && !params.force) {
      logger.info('LEAD_SELECTION_IDEMPOTENT_REUSED', `Returning existing selection for run ${pipelineRunId}`, {
        tenantId,
        pipelineRunId,
        totalExisting: existingSelections.length,
      });

      return this.buildIdempotentHandoff(
        pipelineRunId,
        tenantId,
        runDate,
        dailyTarget,
        existingSelections
      );
    }

    // ─────────────────────────────────────────────────────────────
    // 2. CONCURRENCY PROTECTION — ACQUIRE LOCK (Section 12)
    // ─────────────────────────────────────────────────────────────
    const lockKeySuffix = `select_${runDate}_${pipelineRunId}`;
    let lockAcquired = false;
    let lockResult: { lockKey: string; lockValue?: string; lockType: 'REDIS' | 'MYSQL' | 'MEMORY' } | null = null;

    try {
      const lockRes = await pipelineRunService.acquireLock(tenantId, lockKeySuffix, pipelineRunId, 60000);
      lockAcquired = lockRes.acquired;
      lockResult = lockRes;
    } catch (err: unknown) {
      logger.warn('LEAD_SELECTION_LOCK_FAILED', `Lock acquisition error: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (!lockAcquired) {
      // Another worker is running selection concurrently; wait briefly and check if completed
      logger.warn('LEAD_SELECTION_CONCURRENT_WORKER', `Concurrent selection detected for ${pipelineRunId}. Awaiting completion...`, {
        tenantId,
        pipelineRunId,
      });

      await new Promise((resolve) => setTimeout(resolve, 800));

      const doubleCheck = await prisma.dailyLeadSelection.findMany({
        where: { pipelineRunId, tenantId },
        include: { business: true },
        orderBy: { rank: 'asc' },
      });

      if (doubleCheck.length > 0) {
        return this.buildIdempotentHandoff(
          pipelineRunId,
          tenantId,
          runDate,
          dailyTarget,
          doubleCheck
        );
      }
    }

    try {
      // ─────────────────────────────────────────────────────────────
      // 3, 4 & 5. LOAD QUALIFIED CANDIDATES & EVALUATE ELIGIBILITY (Section 4, 5, 15, 16)
      // ─────────────────────────────────────────────────────────────
      const { candidateCount, eligiblePool, excludedRecords } =
        await this.getExistingEligibleQualifiedLeads({
          userId,
          tenantId,
          channel,
          candidateQualifiedBusinessIds: params.candidateQualifiedBusinessIds,
          category: params.category,
          businessType: params.businessType,
          location: params.location,
          minRating: params.minRating,
          maxRating: params.maxRating,
          minReviews: params.minReviews,
          onlyWithWebsite: params.onlyWithWebsite,
          onlyHotLeads: params.onlyHotLeads,
          minimumScore: params.minimumScore,
          excludeCustomers: params.excludeCustomers,
          excludeBlocked: params.excludeBlocked,
          excludeOptedOut: params.excludeOptedOut,
          excludeLost: params.excludeLost,
          excludeAlreadyContacted: params.excludeAlreadyContacted,
          excludeRecentlyContacted: params.excludeRecentlyContacted,
          excludeAlreadyReplied: params.excludeAlreadyReplied,
          requireValidPhone: params.requireValidPhone,
        });

      const qualifiedPoolCount = candidateCount;

      // ─────────────────────────────────────────────────────────────
      // 4. ZERO QUALIFIED HANDLING (Section 18)
      // ─────────────────────────────────────────────────────────────
      if (qualifiedPoolCount === 0 || eligiblePool.length === 0) {
        logger.info('LEAD_SELECTION_ZERO_QUALIFIED', `Zero qualified leads available for selection in run ${pipelineRunId}`, {
          tenantId,
          pipelineRunId,
          dailyTarget,
          qualifiedPoolCount,
        });

        const zeroMetrics: LeadSelectionMetrics = {
          dailyTarget,
          qualifiedPool: qualifiedPoolCount,
          eligible: 0,
          selected: 0,
          reserve: 0,
          excludedAlreadyContacted: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_ALREADY_CONTACTED).length,
          excludedNotContactable: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_NOT_CONTACTABLE).length,
          excludedOptedOut: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_OPTED_OUT).length,
          excludedBlocked: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_BLOCKED).length,
          selectionRate: 0,
        };

        return {
          pipelineRunId,
          tenantId,
          runDate,
          target: dailyTarget,
          selectedCount: 0,
          leadIds: [],
          selectedLeads: [],
          reserveLeads: [],
          excludedLeads: [],
          metrics: zeroMetrics,
          status: 'ZERO_QUALIFIED',
          handoffTo: 'P5.7_PERSONALIZED_MESSAGE_GENERATION',
          timestamp: new Date().toISOString(),
        };
      }

      // ─────────────────────────────────────────────────────────────
      // 7. ENFORCE DAILY TARGET CAP (Section 3, 8, 9, 11)
      // ─────────────────────────────────────────────────────────────
      const selectedCount = Math.min(eligiblePool.length, dailyTarget);
      const selectedPool = eligiblePool.slice(0, selectedCount);
      const reservePool = eligiblePool.slice(selectedCount);

      const selectedLeads: SelectedLeadRecord[] = [];
      const reserveLeads: SelectedLeadRecord[] = [];
      const excludedLeads: SelectedLeadRecord[] = [];

      const nowIso = new Date().toISOString();

      // Map Selected Leads
      selectedPool.forEach((item, index) => {
        const b = item.business;
        selectedLeads.push({
          businessId: b.id,
          rank: index + 1,
          selectionStatus: SelectionStatus.SELECTED,
          selectionReason: `Selected: Rank #${index + 1} by qualification score (${b.businessScore ?? 0}), priority (${b.priority ?? 'MEDIUM'}), and WhatsApp contactability.`,
          qualificationScore: b.businessScore ?? 0,
          businessName: b.name,
          phone: b.phone || '',
          normalizedPhone: item.cleanPhone,
          website: b.website,
          category: b.category,
          city: b.city,
          opportunity: b.opportunity,
          leadReason: b.leadReason,
          priority: b.priority || 'MEDIUM',
          isHotLead: Boolean(b.isHotLead),
          selectedAt: nowIso,
          pipelineRunId,
          dailyTarget,
        });
      });

      // Map Reserve Leads
      reservePool.forEach((item, index) => {
        const b = item.business;
        reserveLeads.push({
          businessId: b.id,
          rank: selectedCount + index + 1,
          selectionStatus: SelectionStatus.RESERVE,
          selectionReason: `Reserved: Qualified and eligible, but daily outreach target (${dailyTarget}) reached. Preserved for future campaigns.`,
          qualificationScore: b.businessScore ?? 0,
          businessName: b.name,
          phone: b.phone || '',
          normalizedPhone: item.cleanPhone,
          website: b.website,
          category: b.category,
          city: b.city,
          opportunity: b.opportunity,
          leadReason: b.leadReason,
          priority: b.priority || 'MEDIUM',
          isHotLead: Boolean(b.isHotLead),
          selectedAt: nowIso,
          pipelineRunId,
          dailyTarget,
        });
      });

      // Map Excluded Leads
      excludedRecords.forEach((item) => {
        const b = item.business;
        excludedLeads.push({
          businessId: b.id,
          rank: 0,
          selectionStatus: item.status,
          selectionReason: item.reason,
          qualificationScore: b.businessScore ?? 0,
          businessName: b.name,
          phone: b.phone || '',
          normalizedPhone: b.phone || '',
          website: b.website,
          category: b.category,
          city: b.city,
          opportunity: b.opportunity,
          leadReason: b.leadReason,
          priority: b.priority || 'MEDIUM',
          isHotLead: Boolean(b.isHotLead),
          selectedAt: nowIso,
          pipelineRunId,
          dailyTarget,
        });
      });

      // ─────────────────────────────────────────────────────────────
      // 8. DATABASE PERSISTENCE & LIFECYCLE TRANSITION (Section 20 & 21)
      // ─────────────────────────────────────────────────────────────
      await prisma.$transaction(async (tx) => {
        // A. Insert DailyLeadSelection records
        const recordsToInsert = [
          ...selectedLeads.map((s) => ({
            tenantId,
            pipelineRunId,
            businessId: s.businessId,
            campaignId: params.campaignId || null,
            selectionStatus: s.selectionStatus,
            rank: s.rank,
            qualificationScore: s.qualificationScore,
            selectionReason: s.selectionReason,
            channel,
            selectedAt: new Date(s.selectedAt),
            metadata: {
              phone: s.normalizedPhone,
              priority: s.priority,
              isHotLead: s.isHotLead,
              opportunity: s.opportunity,
            },
          })),
          ...reserveLeads.map((r) => ({
            tenantId,
            pipelineRunId,
            businessId: r.businessId,
            campaignId: params.campaignId || null,
            selectionStatus: r.selectionStatus,
            rank: r.rank,
            qualificationScore: r.qualificationScore,
            selectionReason: r.selectionReason,
            channel,
            selectedAt: new Date(r.selectedAt),
            metadata: {
              phone: r.normalizedPhone,
              priority: r.priority,
              isHotLead: r.isHotLead,
            },
          })),
          ...excludedLeads.map((e) => ({
            tenantId,
            pipelineRunId,
            businessId: e.businessId,
            campaignId: params.campaignId || null,
            selectionStatus: e.selectionStatus,
            rank: e.rank,
            qualificationScore: e.qualificationScore,
            selectionReason: e.selectionReason,
            channel,
            selectedAt: new Date(e.selectedAt),
            metadata: Prisma.JsonNull,
          })),
        ];

        // Insert individually with upsert/catch to gracefully handle duplicate constraints
        for (const rec of recordsToInsert) {
          await tx.dailyLeadSelection.upsert({
            where: {
              pipelineRunId_businessId: {
                pipelineRunId: rec.pipelineRunId,
                businessId: rec.businessId,
              },
            },
            create: {
              ...rec,
              metadata: rec.metadata ?? Prisma.JsonNull,
            },
            update: {
              selectionStatus: rec.selectionStatus,
              rank: rec.rank,
              selectionReason: rec.selectionReason,
              metadata: rec.metadata ?? Prisma.JsonNull,
            },
          });
        }

        // B. Update Business status for SELECTED leads -> OUTREACH_READY
        if (selectedLeads.length > 0) {
          await tx.business.updateMany({
            where: { id: { in: selectedLeads.map((l) => l.businessId) } },
            data: {
              pipelineStage: 'OUTREACH_READY',
              leadStatus: 'OUTREACH_READY',
              lifecycleStatus: 'OUTREACH_READY',
            },
          });
        }
      });

      // Record LeadLifecycle events sequentially to avoid write conflicts on timeline
      for (const s of selectedLeads) {
        try {
          await leadLifecycleService.recordLifecycleTransition({
            leadId: s.businessId,
            tenantId,
            targetStatus: 'OUTREACH_READY',
            source: 'EXTRACTLY',
            reason: `Selected for daily outreach (Rank #${s.rank}, Run ${pipelineRunId})`,
            campaignId: params.campaignId,
          });
        } catch (err: unknown) {
          logger.warn('LIFECYCLE_LOG_FAILED', `Failed to log lifecycle transition for #${s.businessId}`, {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }

      // ─────────────────────────────────────────────────────────────
      // 9. METRICS & STATUS DETERMINATION (Section 17, 18, 24)
      // ─────────────────────────────────────────────────────────────
      const metrics: LeadSelectionMetrics = {
        dailyTarget,
        qualifiedPool: qualifiedPoolCount,
        eligible: eligiblePool.length,
        selected: selectedCount,
        reserve: reserveLeads.length,
        excludedAlreadyContacted: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_ALREADY_CONTACTED).length,
        excludedNotContactable: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_NOT_CONTACTABLE).length,
        excludedOptedOut: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_OPTED_OUT).length,
        excludedBlocked: excludedRecords.filter((r) => r.status === SelectionStatus.EXCLUDED_BLOCKED).length,
        selectionRate: qualifiedPoolCount > 0 ? Number((selectedCount / qualifiedPoolCount).toFixed(4)) : 0,
      };

      let status: LeadSelectionPipelineStatus = 'SELECTION_COMPLETED';
      if (selectedCount === 0) {
        status = 'ZERO_QUALIFIED';
      } else if (selectedCount < dailyTarget) {
        status = 'TARGET_FALLBACK';
      }

      logger.info('LEAD_SELECTION_COMPLETED', `P5.6 Lead Selection completed for run ${pipelineRunId} in ${Date.now() - startTime}ms`, {
        tenantId,
        pipelineRunId,
        dailyTarget,
        qualifiedPool: qualifiedPoolCount,
        eligible: eligiblePool.length,
        selected: selectedCount,
        reserve: reserveLeads.length,
        status,
      });

      // ─────────────────────────────────────────────────────────────
      // 10. P5.7 HANDOFF PAYLOAD (Section 22)
      // ─────────────────────────────────────────────────────────────
      return {
        pipelineRunId,
        tenantId,
        runDate,
        target: dailyTarget,
        selectedCount,
        leadIds: selectedLeads.map((s) => s.businessId),
        selectedLeads,
        reserveLeads,
        excludedLeads,
        metrics,
        status,
        handoffTo: 'P5.7_PERSONALIZED_MESSAGE_GENERATION',
        timestamp: new Date().toISOString(),
      };
    } finally {
      // Release lock
      if (lockAcquired && lockResult) {
        try {
          await pipelineRunService.releaseLock(
            lockResult.lockKey,
            lockResult.lockValue || '',
            lockResult.lockType,
            tenantId,
            pipelineRunId,
            runDate
          );
        } catch (releaseErr) {
          logger.warn('LOCK_RELEASE_ERROR', `Error releasing selection lock: ${releaseErr}`);
        }
      }
    }
  }

  /**
   * Helper to build handoff response when reusing an already computed selection.
   */
  private buildIdempotentHandoff(
    pipelineRunId: string,
    tenantId: string,
    runDate: string,
    dailyTarget: number,
    selections: (DailyLeadSelection & { business: Business })[]
  ): LeadSelectionHandoffPayload {
    const selectedRows = selections.filter((s) => s.selectionStatus === SelectionStatus.SELECTED);
    const reserveRows = selections.filter((s) => s.selectionStatus === SelectionStatus.RESERVE);
    const excludedRows = selections.filter((s) => s.selectionStatus.startsWith('EXCLUDED_'));

    const mapToRecord = (s: DailyLeadSelection & { business: Business }): SelectedLeadRecord => {
      const b = s.business;
      const metadata = s.metadata as Record<string, unknown> | null;
      return {
        businessId: s.businessId,
        rank: s.rank,
        selectionStatus: s.selectionStatus as SelectionStatus,
        selectionReason: s.selectionReason || '',
        qualificationScore: s.qualificationScore ?? b.businessScore ?? 0,
        businessName: b.name,
        phone: b.phone || '',
        normalizedPhone: (metadata?.phone as string) || b.phone || '',
        website: b.website,
        category: b.category,
        city: b.city,
        opportunity: b.opportunity,
        leadReason: b.leadReason,
        priority: b.priority || 'MEDIUM',
        isHotLead: Boolean(b.isHotLead),
        selectedAt: s.selectedAt.toISOString(),
        pipelineRunId,
        dailyTarget,
      };
    };

    const selectedLeads = selectedRows.map(mapToRecord);
    const reserveLeads = reserveRows.map(mapToRecord);
    const excludedLeads = excludedRows.map(mapToRecord);

    const metrics: LeadSelectionMetrics = {
      dailyTarget,
      qualifiedPool: selections.length,
      eligible: selectedLeads.length + reserveLeads.length,
      selected: selectedLeads.length,
      reserve: reserveLeads.length,
      excludedAlreadyContacted: excludedRows.filter((r) => r.selectionStatus === SelectionStatus.EXCLUDED_ALREADY_CONTACTED).length,
      excludedNotContactable: excludedRows.filter((r) => r.selectionStatus === SelectionStatus.EXCLUDED_NOT_CONTACTABLE).length,
      excludedOptedOut: excludedRows.filter((r) => r.selectionStatus === SelectionStatus.EXCLUDED_OPTED_OUT).length,
      excludedBlocked: excludedRows.filter((r) => r.selectionStatus === SelectionStatus.EXCLUDED_BLOCKED).length,
      selectionRate: selections.length > 0 ? Number((selectedLeads.length / selections.length).toFixed(4)) : 0,
    };

    return {
      pipelineRunId,
      tenantId,
      runDate,
      target: dailyTarget,
      selectedCount: selectedLeads.length,
      leadIds: selectedLeads.map((s) => s.businessId),
      selectedLeads,
      reserveLeads,
      excludedLeads,
      metrics,
      status: 'SELECTION_IDEMPOTENT_REUSED',
      handoffTo: 'P5.7_PERSONALIZED_MESSAGE_GENERATION',
      timestamp: new Date().toISOString(),
    };
  }
}

export const leadSelectionService = LeadSelectionService.getInstance();
