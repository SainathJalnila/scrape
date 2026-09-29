/**
 * P4.7 — Revenue & Conversion Analytics Contract
 *
 * Defines the canonical types, schemas, funnel stages, rates,
 * and data consistency rules for the Extractly -> Sandesh -> WhatsApp outreach funnel.
 */

import { z } from 'zod';

export const ANALYTICS_CONTRACT_VERSION = '1.0' as const;

// ─────────────────────────────────────────────────────────────
// 1. CANONICAL FUNNEL STAGES
// ─────────────────────────────────────────────────────────────

export const CanonicalFunnelStage = {
  QUALIFIED: 'QUALIFIED',
  OUTREACH_READY: 'OUTREACH_READY',
  SENT: 'SENT',
  DELIVERED: 'DELIVERED',
  READ: 'READ',
  REPLIED: 'REPLIED',
  INTERESTED: 'INTERESTED',
  OPPORTUNITY: 'OPPORTUNITY',
  CUSTOMER: 'CUSTOMER',
} as const;

export type CanonicalFunnelStage =
  (typeof CanonicalFunnelStage)[keyof typeof CanonicalFunnelStage];

export const CANONICAL_FUNNEL_ORDER: CanonicalFunnelStage[] = [
  CanonicalFunnelStage.QUALIFIED,
  CanonicalFunnelStage.OUTREACH_READY,
  CanonicalFunnelStage.SENT,
  CanonicalFunnelStage.DELIVERED,
  CanonicalFunnelStage.READ,
  CanonicalFunnelStage.REPLIED,
  CanonicalFunnelStage.INTERESTED,
  CanonicalFunnelStage.OPPORTUNITY,
  CanonicalFunnelStage.CUSTOMER,
];

// ─────────────────────────────────────────────────────────────
// 2. RATE & DIVISION CALCULATORS (Zero-safe)
// ─────────────────────────────────────────────────────────────

/**
 * Safely computes rate percentage (numerator / denominator * 100).
 * Never returns NaN or Infinity. Returns 0 for zero/invalid denominators.
 */
export function safeRate(numerator: number | null | undefined, denominator: number | null | undefined): number {
  const num = Number(numerator);
  const den = Number(denominator);
  if (!isFinite(num) || !isFinite(den) || den <= 0 || num <= 0) {
    return 0;
  }
  const rate = (num / den) * 100;
  return isFinite(rate) ? Math.round(rate * 100) / 100 : 0;
}

/**
 * Safely divides numerator by denominator. Returns 0 on zero/invalid denominator.
 */
export function safeDivision(numerator: number | null | undefined, denominator: number | null | undefined): number {
  const num = Number(numerator);
  const den = Number(denominator);
  if (!isFinite(num) || !isFinite(den) || den <= 0 || num <= 0) {
    return 0;
  }
  const res = num / den;
  return isFinite(res) ? Math.round(res * 100) / 100 : 0;
}

// ─────────────────────────────────────────────────────────────
// 3. CORE METRICS INTERFACES
// ─────────────────────────────────────────────────────────────

export interface LeadMetrics {
  totalLeads: number;
  qualifiedLeads: number;
  outreachReady: number;
}

export interface WhatsAppMetrics {
  messagesQueued: number;
  messagesSent: number;
  messagesDelivered: number;
  messagesRead: number;
  messagesFailed: number;
}

export interface EngagementMetrics {
  replies: number;
  uniqueRepliers: number;
  interestedLeads: number;
}

export interface SalesMetrics {
  opportunities: number;
  customers: number;
  lostLeads: number;
  revenue: number;
  revenueDisplay: string | number;
  isRevenueTracked: boolean;
}

export interface ConversionRates {
  sendRate: number;              // Sent / Qualified * 100
  deliveryRate: number;          // Delivered / Sent * 100
  readRate: number;              // Read / Delivered * 100
  replyRate: number;             // Replies / Sent * 100
  interestRate: number;          // Interested / Replies * 100
  opportunityRate: number;       // Opportunities / Qualified * 100
  customerRate: number;          // Customers / Qualified * 100
  replyToCustomerRate: number;   // Customers / Unique Repliers * 100
}

export interface RevenueMetrics {
  totalRevenue: number | 'NOT_TRACKED';
  isRevenueTracked: boolean;
  revenuePerQualifiedLead: number | 'NOT_TRACKED';
  revenuePerCustomer: number | 'NOT_TRACKED';
  revenuePerOpportunity: number | 'NOT_TRACKED';
  revenuePerReply: number | 'NOT_TRACKED';
}

export interface CostMetrics {
  whatsAppCost: number | 'NOT_TRACKED';
  aiCost: number | 'NOT_TRACKED';
  scrapingCost: number | 'NOT_TRACKED';
  campaignCost: number | 'NOT_TRACKED';
  totalCampaignCost: number | 'NOT_TRACKED';
  costPerQualifiedLead: number | 'NOT_TRACKED';
  costPerReply: number | 'NOT_TRACKED';
  costPerOpportunity: number | 'NOT_TRACKED';
  customerAcquisitionCost: number | 'NOT_TRACKED';
  roi: number | 'NOT_TRACKED';
  isCostTracked: boolean;
}

export interface DailyTargetProgress {
  target: number;
  processed: number;
  remaining: number;
  isCompleted: boolean;
  completionRate: number;
}

export interface FunnelStageItem {
  stage: CanonicalFunnelStage;
  label: string;
  count: number;
  conversionRateFromPrevious: number; // % retained from previous stage
  conversionRateFromTop: number;      // % retained from Qualified
  dropOffCount: number;
}

export interface CampaignPerformance {
  campaignId: string;
  campaignName: string;
  startDate: string | null;
  endDate: string | null;
  qualifiedLeads: number;
  sent: number;
  delivered: number;
  read: number;
  replies: number;
  interested: number;
  opportunities: number;
  customers: number;
  revenue: number | 'NOT_TRACKED';
  replyRate: number;
  opportunityRate: number;
  customerRate: number;
  revenuePerQualifiedLead: number | 'NOT_TRACKED';
}

export interface DailyTrendPoint {
  date: string;
  qualified: number;
  sent: number;
  delivered: number;
  read: number;
  replies: number;
  opportunities: number;
  customers: number;
  revenue: number;
}

export interface LeadAttributionStep {
  step: string;
  timestamp: string | null;
  identifier?: string | null;
  details?: string | null;
  amount?: number | null;
}

export interface LeadAttributionTrail {
  leadId: number;
  leadName: string;
  phone: string | null;
  city: string | null;
  category: string | null;
  businessScore: number | null;
  currentStatus: string;
  campaignId: string | null;
  campaignName: string | null;
  firstMessageId: string | null;
  firstReplyId: string | null;
  opportunityAt: string | null;
  customerAt: string | null;
  revenue: number | null;
  trail: LeadAttributionStep[];
}

export interface DataConsistencyReport {
  isValid: boolean;
  issues: string[];
}

export interface AnalyticsFilterParams {
  tenantId?: string;
  userId?: number;
  campaignId?: string;
  timeRange?: 'today' | 'yesterday' | '7d' | '30d' | 'all' | 'custom';
  startDate?: string;
  endDate?: string;
  source?: string;
  industry?: string;
  location?: string;
  minScore?: number;
  maxScore?: number;
}

// ─────────────────────────────────────────────────────────────
// 4. DATA CONSISTENCY VALIDATION (Step 19)
// ─────────────────────────────────────────────────────────────

/**
 * Validates funnel ordering:
 * Customers <= Opportunities <= Interested <= Replies <= Sent
 * Read <= Delivered <= Sent
 */
export function validateDataConsistency(metrics: {
  sent: number;
  delivered: number;
  read: number;
  replies: number;
  interested: number;
  opportunities: number;
  customers: number;
}): DataConsistencyReport {
  const issues: string[] = [];

  if (metrics.delivered > metrics.sent) {
    issues.push(`Delivered (${metrics.delivered}) exceeds Sent (${metrics.sent})`);
  }
  if (metrics.read > metrics.delivered) {
    issues.push(`Read (${metrics.read}) exceeds Delivered (${metrics.delivered})`);
  }
  if (metrics.replies > metrics.sent) {
    issues.push(`Replies (${metrics.replies}) exceeds Sent (${metrics.sent})`);
  }
  if (metrics.interested > metrics.replies) {
    issues.push(`Interested (${metrics.interested}) exceeds Replies (${metrics.replies})`);
  }
  if (metrics.opportunities > metrics.interested) {
    issues.push(`Opportunities (${metrics.opportunities}) exceeds Interested (${metrics.interested})`);
  }
  if (metrics.customers > metrics.opportunities) {
    issues.push(`Customers (${metrics.customers}) exceeds Opportunities (${metrics.opportunities})`);
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}
