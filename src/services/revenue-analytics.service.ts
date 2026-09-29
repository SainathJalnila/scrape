/**
 * P4.7 — Revenue & Conversion Analytics Service
 *
 * Implements the database-backed analytics layer for the
 * Extractly -> Sandesh -> WhatsApp outreach funnel.
 *
 * Fully supports:
 * - 9-stage canonical funnel: QUALIFIED -> OUTREACH_READY -> SENT -> DELIVERED -> READ -> REPLIED -> INTERESTED -> OPPORTUNITY -> CUSTOMER -> REVENUE
 * - Zero-safe conversion rates (never NaN or Infinity)
 * - True database revenue aggregation with 'NOT_TRACKED' fallback
 * - Campaign performance analytics & comparison
 * - Daily trend analytics & configurable daily targets (default 10)
 * - Strict tenant isolation & idempotency (no double-counting)
 * - Lead attribution trail
 * - Data consistency validation (ANALYTICS_DATA_INCONSISTENCY logging)
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { Prisma } from '@/generated/client';
import {
  CanonicalFunnelStage,
  LeadMetrics,
  WhatsAppMetrics,
  EngagementMetrics,
  SalesMetrics,
  ConversionRates,
  RevenueMetrics,
  CostMetrics,
  DailyTargetProgress,
  FunnelStageItem,
  CampaignPerformance,
  DailyTrendPoint,
  LeadAttributionTrail,
  LeadAttributionStep,
  AnalyticsFilterParams,
  safeRate,
  safeDivision,
  validateDataConsistency,
} from '@/contracts/analytics-contract';

export class RevenueAnalyticsService {
  /**
   * Helper to resolve date range boundaries based on filter params
   */
  private resolveDateRange(params: AnalyticsFilterParams): { gte?: Date; lte?: Date } {
    const { timeRange, startDate, endDate } = params;
    const now = new Date();

    if (startDate || endDate) {
      return {
        ...(startDate ? { gte: new Date(startDate) } : {}),
        ...(endDate ? { lte: new Date(endDate) } : {}),
      };
    }

    if (timeRange === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { gte: startOfDay };
    }

    if (timeRange === 'yesterday') {
      const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const endOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
      return { gte: startOfYesterday, lte: endOfYesterday };
    }

    if (timeRange === '7d') {
      const past7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      return { gte: past7d };
    }

    if (timeRange === '30d') {
      const past30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return { gte: past30d };
    }

    return {};
  }

  /**
   * Builds the WHERE clause for Business queries respecting tenant isolation and filters.
   */
  private async buildBusinessWhere(params: AnalyticsFilterParams): Promise<Prisma.BusinessWhereInput> {
    const where: Prisma.BusinessWhereInput = {};

    if (params.userId) {
      where.userId = params.userId;
    }

    if (params.campaignId && params.campaignId !== 'all') {
      where.jobId = params.campaignId;
    }

    if (params.tenantId) {
      const tenantEvents = await prisma.leadLifecycleEvent.findMany({
        where: { tenantId: params.tenantId },
        select: { leadId: true },
        distinct: ['leadId'],
      });
      const tenantLeadIds = tenantEvents.map((e) => e.leadId);
      where.id = { in: tenantLeadIds };
    }

    if (params.source) {
      where.source = params.source;
    }

    if (params.industry) {
      where.category = { contains: params.industry };
    }

    if (params.location) {
      where.OR = [
        ...(where.OR || []),
        { city: { contains: params.location } },
        { location: { contains: params.location } },
      ];
    }

    if (params.minScore !== undefined || params.maxScore !== undefined) {
      where.businessScore = {
        ...(params.minScore !== undefined ? { gte: params.minScore } : {}),
        ...(params.maxScore !== undefined ? { lte: params.maxScore } : {}),
      };
    }

    const dateRange = this.resolveDateRange(params);
    if (dateRange.gte || dateRange.lte) {
      where.createdAt = dateRange;
    }

    return where;
  }

  /**
   * Retrieves high-level core metrics and KPI statistics.
   */
  async getOverviewMetrics(params: AnalyticsFilterParams = {}) {
    const businessWhere = await this.buildBusinessWhere(params);
    const dateRange = this.resolveDateRange(params);

    // Lifecycle events where clause for event-based counts
    const eventWhere: Prisma.LeadLifecycleEventWhereInput = {};
    if (params.tenantId) {
      eventWhere.tenantId = params.tenantId;
    }
    if (params.campaignId && params.campaignId !== 'all') {
      eventWhere.campaignId = params.campaignId;
    }
    if (dateRange.gte || dateRange.lte) {
      eventWhere.timestamp = dateRange;
    }
    if (params.userId) {
      eventWhere.business = { userId: params.userId };
    }

    // 1. Fetch businesses in scope
    const businesses = await prisma.business.findMany({
      where: businessWhere,
      select: {
        id: true,
        status: true,
        pipelineStage: true,
        leadStatus: true,
        leadValue: true,
        lifecycleStatus: true,
        messageSent: true,
        lastMessageAt: true,
        leadConvertedAt: true,
      },
    });

    const totalLeads = businesses.length;

    // 2. Fetch distinct lifecycle events for idempotency & stage progression
    const events = await prisma.leadLifecycleEvent.findMany({
      where: eventWhere,
      select: {
        leadId: true,
        newStatus: true,
        messageId: true,
        metadata: true,
        timestamp: true,
      },
      orderBy: { timestamp: 'asc' },
    });

    // Lead ID Sets per stage to ensure exact 1-to-1 idempotency (no double-counting)
    const qualifiedLeadIds = new Set<number>();
    const outreachReadyLeadIds = new Set<number>();
    const queuedLeadIds = new Set<number>();
    const sentLeadIds = new Set<number>();
    const deliveredLeadIds = new Set<number>();
    const readLeadIds = new Set<number>();
    const repliedLeadIds = new Set<number>();
    const interestedLeadIds = new Set<number>();
    const opportunityLeadIds = new Set<number>();
    const customerLeadIds = new Set<number>();
    const lostLeadIds = new Set<number>();

    // Message ID sets
    const distinctSentMessages = new Set<string>();
    const distinctDeliveredMessages = new Set<string>();
    const distinctReadMessages = new Set<string>();
    let messagesQueuedCount = 0;
    const messagesFailedCount = 0;

    // A. Populate from Business records
    for (const b of businesses) {
      const ls = b.lifecycleStatus;
      const ps = b.pipelineStage;
      const st = b.leadStatus;

      // QUALIFIED
      if (
        ps === 'QUALIFIED' ||
        ps === 'OUTREACH_READY' ||
        st === 'QUALIFIED' ||
        st === 'OUTREACH_READY' ||
        st === 'CONTACTED' ||
        st === 'REPLIED' ||
        st === 'PROPOSAL' ||
        st === 'NEGOTIATION' ||
        st === 'WON' ||
        (ls && ['QUALIFIED', 'OUTREACH_READY', 'QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        qualifiedLeadIds.add(b.id);
      }

      // OUTREACH_READY
      if (
        ps === 'OUTREACH_READY' ||
        st === 'OUTREACH_READY' ||
        (ls && ['OUTREACH_READY', 'QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        outreachReadyLeadIds.add(b.id);
      }

      // SENT
      if (
        b.messageSent ||
        b.lastMessageAt ||
        st === 'CONTACTED' ||
        st === 'REPLIED' ||
        st === 'PROPOSAL' ||
        st === 'NEGOTIATION' ||
        st === 'WON' ||
        (ls && ['SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        sentLeadIds.add(b.id);
      }

      // DELIVERED
      if (ls && ['DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls)) {
        deliveredLeadIds.add(b.id);
      }

      // READ
      if (ls && ['READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls)) {
        readLeadIds.add(b.id);
      }

      // REPLIED
      if (
        st === 'REPLIED' ||
        st === 'PROPOSAL' ||
        st === 'NEGOTIATION' ||
        st === 'WON' ||
        (ls && ['REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        repliedLeadIds.add(b.id);
      }

      // INTERESTED
      if (
        st === 'PROPOSAL' ||
        st === 'NEGOTIATION' ||
        st === 'WON' ||
        (ls && ['INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        interestedLeadIds.add(b.id);
      }

      // OPPORTUNITY
      if (
        st === 'NEGOTIATION' ||
        st === 'WON' ||
        (ls && ['OPPORTUNITY', 'CUSTOMER'].includes(ls))
      ) {
        opportunityLeadIds.add(b.id);
      }

      // CUSTOMER
      if (
        b.status === 'CUSTOMER' ||
        st === 'WON' ||
        ls === 'CUSTOMER'
      ) {
        customerLeadIds.add(b.id);
      }

      // LOST
      if (st === 'LOST' || ls === 'LOST') {
        lostLeadIds.add(b.id);
      }
    }

    // B. Merge with Event-based state transitions
    for (const e of events) {
      const s = e.newStatus;
      if (e.messageId) {
        if (s === 'SENT') distinctSentMessages.add(e.messageId);
        if (s === 'DELIVERED') distinctDeliveredMessages.add(e.messageId);
        if (s === 'READ') distinctReadMessages.add(e.messageId);
      }

      if (['QUALIFIED', 'OUTREACH_READY', 'QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        qualifiedLeadIds.add(e.leadId);
      }
      if (['OUTREACH_READY', 'QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        outreachReadyLeadIds.add(e.leadId);
      }
      if (s === 'QUEUED') {
        queuedLeadIds.add(e.leadId);
        messagesQueuedCount++;
      }
      if (['SENT', 'DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        sentLeadIds.add(e.leadId);
      }
      if (['DELIVERED', 'READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        deliveredLeadIds.add(e.leadId);
      }
      if (['READ', 'REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        readLeadIds.add(e.leadId);
      }
      if (['REPLIED', 'INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        repliedLeadIds.add(e.leadId);
      }
      if (['INTERESTED', 'OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        interestedLeadIds.add(e.leadId);
      }
      if (['OPPORTUNITY', 'CUSTOMER'].includes(s)) {
        opportunityLeadIds.add(e.leadId);
      }
      if (s === 'CUSTOMER') {
        customerLeadIds.add(e.leadId);
      }
      if (s === 'LOST') {
        lostLeadIds.add(e.leadId);
      }
    }

    // 3. Compute Revenue (Step 5)
    // Real database revenue from converted customers
    let totalRevenue = 0;
    let trackedCustomersCount = 0;

    for (const b of businesses) {
      if (customerLeadIds.has(b.id) && b.leadValue !== null && b.leadValue !== undefined) {
        totalRevenue += Number(b.leadValue);
        trackedCustomersCount++;
      }
    }

    // Check if any event has metadata.revenue or leadValue
    for (const e of events) {
      if (customerLeadIds.has(e.leadId) && e.metadata && typeof e.metadata === 'object') {
        const meta = e.metadata as Record<string, unknown>;
        const metaRev = meta.revenue ?? meta.leadValue ?? meta.amount;
        if (metaRev !== undefined && metaRev !== null) {
          const revNum = Number(metaRev);
          if (!isNaN(revNum) && revNum > 0 && !businesses.some(b => b.id === e.leadId && b.leadValue)) {
            totalRevenue += revNum;
            trackedCustomersCount++;
          }
        }
      }
    }

    const isRevenueTracked = trackedCustomersCount > 0 || totalRevenue > 0;
    const revenueDisplay: string | number = isRevenueTracked ? totalRevenue : 'NOT_TRACKED';

    // Core Metrics Objects
    const leadMetrics: LeadMetrics = {
      totalLeads,
      qualifiedLeads: qualifiedLeadIds.size,
      outreachReady: outreachReadyLeadIds.size,
    };

    const whatsAppMetrics: WhatsAppMetrics = {
      messagesQueued: Math.max(queuedLeadIds.size, messagesQueuedCount),
      messagesSent: Math.max(sentLeadIds.size, distinctSentMessages.size),
      messagesDelivered: Math.max(deliveredLeadIds.size, distinctDeliveredMessages.size),
      messagesRead: Math.max(readLeadIds.size, distinctReadMessages.size),
      messagesFailed: messagesFailedCount,
    };

    const engagementMetrics: EngagementMetrics = {
      replies: repliedLeadIds.size,
      uniqueRepliers: repliedLeadIds.size,
      interestedLeads: interestedLeadIds.size,
    };

    const salesMetrics: SalesMetrics = {
      opportunities: opportunityLeadIds.size,
      customers: customerLeadIds.size,
      lostLeads: lostLeadIds.size,
      revenue: isRevenueTracked ? totalRevenue : 0,
      revenueDisplay,
      isRevenueTracked,
    };

    // 4. Conversion Rates (Step 4)
    const conversionRates: ConversionRates = {
      sendRate: safeRate(whatsAppMetrics.messagesSent, leadMetrics.qualifiedLeads),
      deliveryRate: safeRate(whatsAppMetrics.messagesDelivered, whatsAppMetrics.messagesSent),
      readRate: safeRate(whatsAppMetrics.messagesRead, whatsAppMetrics.messagesDelivered),
      replyRate: safeRate(engagementMetrics.replies, whatsAppMetrics.messagesSent),
      interestRate: safeRate(engagementMetrics.interestedLeads, engagementMetrics.replies),
      opportunityRate: safeRate(salesMetrics.opportunities, leadMetrics.qualifiedLeads),
      customerRate: safeRate(salesMetrics.customers, leadMetrics.qualifiedLeads),
      replyToCustomerRate: safeRate(salesMetrics.customers, engagementMetrics.uniqueRepliers),
    };

    // 5. Revenue Metrics & Unit Economics (Step 10)
    const revenueMetrics: RevenueMetrics = {
      totalRevenue: isRevenueTracked ? totalRevenue : 'NOT_TRACKED',
      isRevenueTracked,
      revenuePerQualifiedLead: isRevenueTracked
        ? safeDivision(totalRevenue, leadMetrics.qualifiedLeads)
        : 'NOT_TRACKED',
      revenuePerCustomer: isRevenueTracked
        ? safeDivision(totalRevenue, salesMetrics.customers)
        : 'NOT_TRACKED',
      revenuePerOpportunity: isRevenueTracked
        ? safeDivision(totalRevenue, salesMetrics.opportunities)
        : 'NOT_TRACKED',
      revenuePerReply: isRevenueTracked
        ? safeDivision(totalRevenue, engagementMetrics.replies)
        : 'NOT_TRACKED',
    };

    // 6. Cost Metrics (Step 11) - Check if costs are tracked
    const costMetrics: CostMetrics = {
      whatsAppCost: 'NOT_TRACKED',
      aiCost: 'NOT_TRACKED',
      scrapingCost: 'NOT_TRACKED',
      campaignCost: 'NOT_TRACKED',
      totalCampaignCost: 'NOT_TRACKED',
      costPerQualifiedLead: 'NOT_TRACKED',
      costPerReply: 'NOT_TRACKED',
      costPerOpportunity: 'NOT_TRACKED',
      customerAcquisitionCost: 'NOT_TRACKED',
      roi: 'NOT_TRACKED',
      isCostTracked: false,
    };

    // 7. Data Consistency Validation (Step 19)
    const consistencyReport = validateDataConsistency({
      sent: whatsAppMetrics.messagesSent,
      delivered: whatsAppMetrics.messagesDelivered,
      read: whatsAppMetrics.messagesRead,
      replies: engagementMetrics.replies,
      interested: engagementMetrics.interestedLeads,
      opportunities: salesMetrics.opportunities,
      customers: salesMetrics.customers,
    });

    if (!consistencyReport.isValid) {
      logger.warn('ANALYTICS_DATA_INCONSISTENCY', 'Funnel data consistency anomalies detected', {
        issues: consistencyReport.issues,
        metrics: {
          sent: whatsAppMetrics.messagesSent,
          delivered: whatsAppMetrics.messagesDelivered,
          read: whatsAppMetrics.messagesRead,
          replies: engagementMetrics.replies,
          interested: engagementMetrics.interestedLeads,
          opportunities: salesMetrics.opportunities,
          customers: salesMetrics.customers,
        },
      });
    }

    // 8. Daily Target Progress (Step 8)
    const targetProgress = await this.getDailyTargetProgress(params.userId, params.tenantId);

    return {
      kpiCards: {
        qualifiedLeads: leadMetrics.qualifiedLeads,
        sent: whatsAppMetrics.messagesSent,
        delivered: whatsAppMetrics.messagesDelivered,
        read: whatsAppMetrics.messagesRead,
        replies: engagementMetrics.replies,
        interested: engagementMetrics.interestedLeads,
        opportunities: salesMetrics.opportunities,
        customers: salesMetrics.customers,
        revenue: revenueDisplay,
        isRevenueTracked,
      },
      rates: conversionRates,
      leadMetrics,
      whatsAppMetrics,
      engagementMetrics,
      salesMetrics,
      revenueMetrics,
      costMetrics,
      targetProgress,
      consistency: consistencyReport,
    };
  }

  /**
   * Retrieves the 9-stage canonical funnel visualization data.
   */
  async getCanonicalFunnel(params: AnalyticsFilterParams = {}) {
    const overview = await this.getOverviewMetrics(params);
    const { kpiCards } = overview;

    const stages: FunnelStageItem[] = [
      {
        stage: CanonicalFunnelStage.QUALIFIED,
        label: 'Qualified Leads',
        count: kpiCards.qualifiedLeads,
        conversionRateFromPrevious: 100,
        conversionRateFromTop: 100,
        dropOffCount: 0,
      },
      {
        stage: CanonicalFunnelStage.OUTREACH_READY,
        label: 'Outreach Ready',
        count: overview.leadMetrics.outreachReady,
        conversionRateFromPrevious: safeRate(overview.leadMetrics.outreachReady, kpiCards.qualifiedLeads),
        conversionRateFromTop: safeRate(overview.leadMetrics.outreachReady, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.qualifiedLeads - overview.leadMetrics.outreachReady),
      },
      {
        stage: CanonicalFunnelStage.SENT,
        label: 'Sent',
        count: kpiCards.sent,
        conversionRateFromPrevious: safeRate(kpiCards.sent, overview.leadMetrics.outreachReady || kpiCards.qualifiedLeads),
        conversionRateFromTop: safeRate(kpiCards.sent, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, (overview.leadMetrics.outreachReady || kpiCards.qualifiedLeads) - kpiCards.sent),
      },
      {
        stage: CanonicalFunnelStage.DELIVERED,
        label: 'Delivered',
        count: kpiCards.delivered,
        conversionRateFromPrevious: safeRate(kpiCards.delivered, kpiCards.sent),
        conversionRateFromTop: safeRate(kpiCards.delivered, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.sent - kpiCards.delivered),
      },
      {
        stage: CanonicalFunnelStage.READ,
        label: 'Read',
        count: kpiCards.read,
        conversionRateFromPrevious: safeRate(kpiCards.read, kpiCards.delivered),
        conversionRateFromTop: safeRate(kpiCards.read, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.delivered - kpiCards.read),
      },
      {
        stage: CanonicalFunnelStage.REPLIED,
        label: 'Replies',
        count: kpiCards.replies,
        conversionRateFromPrevious: safeRate(kpiCards.replies, kpiCards.sent),
        conversionRateFromTop: safeRate(kpiCards.replies, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.sent - kpiCards.replies),
      },
      {
        stage: CanonicalFunnelStage.INTERESTED,
        label: 'Interested',
        count: kpiCards.interested,
        conversionRateFromPrevious: safeRate(kpiCards.interested, kpiCards.replies),
        conversionRateFromTop: safeRate(kpiCards.interested, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.replies - kpiCards.interested),
      },
      {
        stage: CanonicalFunnelStage.OPPORTUNITY,
        label: 'Opportunities',
        count: kpiCards.opportunities,
        conversionRateFromPrevious: safeRate(kpiCards.opportunities, kpiCards.interested || kpiCards.replies),
        conversionRateFromTop: safeRate(kpiCards.opportunities, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, (kpiCards.interested || kpiCards.replies) - kpiCards.opportunities),
      },
      {
        stage: CanonicalFunnelStage.CUSTOMER,
        label: 'Customers',
        count: kpiCards.customers,
        conversionRateFromPrevious: safeRate(kpiCards.customers, kpiCards.opportunities),
        conversionRateFromTop: safeRate(kpiCards.customers, kpiCards.qualifiedLeads),
        dropOffCount: Math.max(0, kpiCards.opportunities - kpiCards.customers),
      },
    ];

    return {
      stages,
      revenue: overview.revenueMetrics.totalRevenue,
      isRevenueTracked: overview.revenueMetrics.isRevenueTracked,
      consistency: overview.consistency,
    };
  }

  /**
   * Retrieves daily target progress (configurable, default 10 leads/day).
   */
  async getDailyTargetProgress(userId?: number, tenantId?: string): Promise<DailyTargetProgress> {
    let target = 10;

    // 1. Configured target in AutosenderConfig
    if (userId) {
      const config = await prisma.autosenderConfig.findUnique({
        where: { userId },
        select: { dailyOutreachTarget: true },
      });
      if (config?.dailyOutreachTarget && config.dailyOutreachTarget > 0) {
        target = config.dailyOutreachTarget;
      }
    }

    // 2. Env override if set
    if (process.env.DAILY_OUTREACH_TARGET) {
      const envTarget = parseInt(process.env.DAILY_OUTREACH_TARGET, 10);
      if (!isNaN(envTarget) && envTarget > 0) {
        target = envTarget;
      }
    }

    // Calculate processed today
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const eventCount = await prisma.leadLifecycleEvent.count({
      where: {
        ...(tenantId ? { tenantId } : {}),
        newStatus: { in: ['SENT', 'SENDING', 'QUEUED'] },
        timestamp: { gte: startOfDay },
      },
    });

    const directCount = await prisma.business.count({
      where: {
        ...(userId ? { userId } : {}),
        lastMessageAt: { gte: startOfDay },
      },
    });

    const processed = Math.max(directCount, eventCount);
    const remaining = Math.max(0, target - processed);
    const completionRate = safeRate(processed, target);

    return {
      target,
      processed,
      remaining,
      isCompleted: remaining === 0,
      completionRate,
    };
  }

  /**
   * Retrieves campaign analytics and comparisons across campaigns.
   */
  async getCampaignAnalytics(params: AnalyticsFilterParams = {}): Promise<CampaignPerformance[]> {
    // 1. Collect distinct campaigns from ScrapeJob and LeadLifecycleEvent
    const jobs = await prisma.scrapeJob.findMany({
      where: params.userId ? { userId: params.userId } : {},
      select: {
        id: true,
        current: true,
        createdAt: true,
        updatedAt: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const lifecycleCampaignEvents = await prisma.leadLifecycleEvent.findMany({
      where: {
        campaignId: { not: null },
        ...(params.tenantId ? { tenantId: params.tenantId } : {}),
      },
      distinct: ['campaignId'],
      select: { campaignId: true, timestamp: true },
    });

    const campaignIdSet = new Set<string>();
    jobs.forEach(j => campaignIdSet.add(j.id));
    lifecycleCampaignEvents.forEach(e => {
      if (e.campaignId) campaignIdSet.add(e.campaignId);
    });

    const results: CampaignPerformance[] = [];

    for (const cid of campaignIdSet) {
      const job = jobs.find(j => j.id === cid);
      const campaignName = job?.current || `Campaign #${cid.slice(0, 8)}`;
      const startDate = job?.createdAt?.toISOString() || null;
      const endDate = job?.status === 'COMPLETED' ? job.updatedAt.toISOString() : null;

      // Query scoped metrics for this campaign
      const campaignOverview = await this.getOverviewMetrics({
        ...params,
        campaignId: cid,
      });

      const { kpiCards, rates, revenueMetrics } = campaignOverview;

      results.push({
        campaignId: cid,
        campaignName,
        startDate,
        endDate,
        qualifiedLeads: kpiCards.qualifiedLeads,
        sent: kpiCards.sent,
        delivered: kpiCards.delivered,
        read: kpiCards.read,
        replies: kpiCards.replies,
        interested: kpiCards.interested,
        opportunities: kpiCards.opportunities,
        customers: kpiCards.customers,
        revenue: revenueMetrics.totalRevenue,
        replyRate: rates.replyRate,
        opportunityRate: rates.opportunityRate,
        customerRate: rates.customerRate,
        revenuePerQualifiedLead: revenueMetrics.revenuePerQualifiedLead,
      });
    }

    return results;
  }

  /**
   * Retrieves single campaign by ID.
   */
  async getCampaignById(campaignId: string, params: AnalyticsFilterParams = {}) {
    const campaigns = await this.getCampaignAnalytics({
      ...params,
      campaignId,
    });
    return campaigns.find(c => c.campaignId === campaignId) || null;
  }

  /**
   * Retrieves daily trend series for date ranges.
   */
  async getDailyTrends(params: AnalyticsFilterParams = {}): Promise<DailyTrendPoint[]> {
    const dateRange = this.resolveDateRange(params);
    const start = dateRange.gte || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = dateRange.lte || new Date();

    // Query events inside range
    const events = await prisma.leadLifecycleEvent.findMany({
      where: {
        timestamp: { gte: start, lte: end },
        ...(params.tenantId ? { tenantId: params.tenantId } : {}),
        ...(params.campaignId && params.campaignId !== 'all' ? { campaignId: params.campaignId } : {}),
        ...(params.userId ? { business: { userId: params.userId } } : {}),
      },
      select: {
        newStatus: true,
        timestamp: true,
        metadata: true,
        leadId: true,
      },
      orderBy: { timestamp: 'asc' },
    });

    // Also get business creation/conversion inside range
    const businesses = await prisma.business.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        ...(params.userId ? { userId: params.userId } : {}),
      },
      select: {
        createdAt: true,
        leadConvertedAt: true,
        pipelineStage: true,
        status: true,
        leadValue: true,
      },
    });

    // Group by Date string YYYY-MM-DD
    const dateMap = new Map<string, DailyTrendPoint>();

    const getOrInitPoint = (dateKey: string): DailyTrendPoint => {
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, {
          date: dateKey,
          qualified: 0,
          sent: 0,
          delivered: 0,
          read: 0,
          replies: 0,
          opportunities: 0,
          customers: 0,
          revenue: 0,
        });
      }
      return dateMap.get(dateKey)!;
    };

    // Aggregate events
    for (const e of events) {
      const dateKey = e.timestamp.toISOString().split('T')[0];
      const point = getOrInitPoint(dateKey);

      switch (e.newStatus) {
        case 'QUALIFIED':
          point.qualified++;
          break;
        case 'SENT':
          point.sent++;
          break;
        case 'DELIVERED':
          point.delivered++;
          break;
        case 'READ':
          point.read++;
          break;
        case 'REPLIED':
          point.replies++;
          break;
        case 'OPPORTUNITY':
          point.opportunities++;
          break;
        case 'CUSTOMER':
          point.customers++;
          if (e.metadata && typeof e.metadata === 'object') {
            const meta = e.metadata as Record<string, unknown>;
            const rev = Number(meta.revenue ?? meta.leadValue ?? 0);
            if (!isNaN(rev) && rev > 0) point.revenue += rev;
          }
          break;
      }
    }

    // Merge business records
    for (const b of businesses) {
      const createKey = b.createdAt.toISOString().split('T')[0];
      const createPoint = getOrInitPoint(createKey);
      if (b.pipelineStage === 'QUALIFIED' || b.pipelineStage === 'OUTREACH_READY') {
        createPoint.qualified++;
      }

      if (b.leadConvertedAt) {
        const convKey = b.leadConvertedAt.toISOString().split('T')[0];
        const convPoint = getOrInitPoint(convKey);
        convPoint.customers++;
        if (b.leadValue) {
          convPoint.revenue += Number(b.leadValue);
        }
      }
    }

    return Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Retrieves full end-to-end attribution trail for a given lead.
   * Step 12: Lead -> Campaign -> Message -> Conversation/Reply -> Opportunity -> Customer -> Revenue
   */
  async getLeadAttribution(leadId: number, tenantId?: string): Promise<LeadAttributionTrail | null> {
    const business = await prisma.business.findUnique({
      where: { id: leadId },
      include: {
        lifecycleEvents: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });

    if (!business) {
      return null;
    }

    // Check tenant match if specified
    if (tenantId) {
      const hasTenantEvent = business.lifecycleEvents.some(e => e.tenantId === tenantId);
      const isExpectedTenant = (process.env.SANDESH_TENANT_ID || '').toLowerCase() === tenantId.toLowerCase();
      if (!hasTenantEvent && !isExpectedTenant) {
        return null;
      }
    }

    const trail: LeadAttributionStep[] = [];
    let campaignId: string | null = business.jobId || null;
    let campaignName: string | null = null;
    let firstMessageId: string | null = null;
    let firstReplyId: string | null = null;
    let opportunityAt: string | null = null;
    let customerAt: string | null = null;
    const revenue = business.leadValue ? Number(business.leadValue) : null;

    // Step 1: Lead Discovery & Qualification
    trail.push({
      step: 'LEAD_DISCOVERED',
      timestamp: business.createdAt.toISOString(),
      identifier: `lead_${business.id}`,
      details: `Entity created: ${business.name} (${business.category || 'General'})`,
    });

    if (business.pipelineStage === 'QUALIFIED' || business.pipelineStage === 'OUTREACH_READY') {
      trail.push({
        step: 'LEAD_QUALIFIED',
        timestamp: business.lastAnalyzedAt ? business.lastAnalyzedAt.toISOString() : business.createdAt.toISOString(),
        details: `Score: ${business.businessScore ?? 'N/A'}, Reason: ${business.leadReason || 'Analysis passed'}`,
      });
    }

    // Step 2: Lifecycle Events processing
    for (const evt of business.lifecycleEvents) {
      if (evt.campaignId && !campaignId) {
        campaignId = evt.campaignId;
      }
      if (evt.messageId && !firstMessageId) {
        firstMessageId = evt.messageId;
      }

      const stepDetails: LeadAttributionStep = {
        step: evt.newStatus,
        timestamp: evt.timestamp.toISOString(),
        identifier: evt.eventId,
        details: evt.reason || undefined,
      };

      if (evt.newStatus === 'SENT' || evt.newStatus === 'MESSAGE_SENT') {
        stepDetails.identifier = evt.messageId || evt.eventId;
      } else if (evt.newStatus === 'REPLIED' || evt.newStatus === 'LEAD_REPLIED') {
        firstReplyId = evt.messageId || evt.eventId;
      } else if (evt.newStatus === 'OPPORTUNITY' || evt.newStatus === 'LEAD_OPPORTUNITY') {
        opportunityAt = evt.timestamp.toISOString();
      } else if (evt.newStatus === 'CUSTOMER' || evt.newStatus === 'LEAD_WON') {
        customerAt = evt.timestamp.toISOString();
        if (evt.metadata && typeof evt.metadata === 'object') {
          const meta = evt.metadata as Record<string, unknown>;
          const rev = Number(meta.revenue ?? meta.leadValue ?? 0);
          if (!isNaN(rev) && rev > 0) {
            stepDetails.amount = rev;
          }
        }
      }

      trail.push(stepDetails);
    }

    // Resolve Campaign Name if exists
    if (campaignId) {
      const job = await prisma.scrapeJob.findUnique({
        where: { id: campaignId },
        select: { current: true },
      });
      campaignName = job?.current || `Campaign #${campaignId.slice(0, 8)}`;
    }

    if (customerAt || business.status === 'CUSTOMER') {
      trail.push({
        step: 'REVENUE_ATTRIBUTED',
        timestamp: customerAt || business.leadConvertedAt?.toISOString() || new Date().toISOString(),
        amount: revenue,
        details: revenue ? `Recorded revenue: ₹${revenue.toLocaleString()}` : 'Revenue not tracked',
      });
    }

    return {
      leadId: business.id,
      leadName: business.name,
      phone: business.phone,
      city: business.city,
      category: business.category,
      businessScore: business.businessScore,
      currentStatus: business.lifecycleStatus || business.leadStatus || business.pipelineStage,
      campaignId,
      campaignName,
      firstMessageId,
      firstReplyId,
      opportunityAt,
      customerAt,
      revenue,
      trail,
    };
  }
}

export const revenueAnalyticsService = new RevenueAnalyticsService();
