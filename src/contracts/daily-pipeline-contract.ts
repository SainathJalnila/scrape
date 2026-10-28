/**
 * P5 — Automated Daily Outreach Pipeline Contract
 *
 * Defines canonical pipeline states, stages, checkpoints, alert codes,
 * and data structures for orchestrating the Extractly -> Sandesh outreach funnel.
 */

import { z } from 'zod';

export const PIPELINE_CONTRACT_VERSION = '1.1' as const;
export const DEFAULT_PIPELINE_TIMEZONE = 'Asia/Kolkata' as const;
export const DEFAULT_DAILY_LEAD_TARGET = 10;

// P5.13 Safety Defaults
export const DEFAULT_MAX_BUSINESSES_TO_SCRAPE_PER_RUN = 500;
export const DEFAULT_MAX_PAGES_PER_RUN = 20;
export const DEFAULT_MAX_SOURCES_PER_RUN = 10;
export const DEFAULT_MAX_PIPELINE_RUNTIME_MINUTES = 60;
export const DEFAULT_MAX_SCRAPE_ATTEMPTS_PER_SOURCE = 3;
export const DEFAULT_ALLOW_PARTIAL_OUTREACH = false;

// P5.14 Configuration Defaults
export const DEFAULT_MINIMUM_QUALIFICATION_SCORE = 40;
export const DEFAULT_SCRAPE_BATCH_SIZE = 20;
export const DEFAULT_MAX_AI_ANALYSES = 200;
export const DEFAULT_DAILY_SEND_LIMIT = 10;
export const DEFAULT_SCHEDULE_TIME = '10:00';
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// ─────────────────────────────────────────────────────────────
// 1. PIPELINE RUN STATUS, TARGET STATUS, & STAGES
// ─────────────────────────────────────────────────────────────

export const PipelineRunStatus = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  PARTIAL: 'PARTIAL',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  BLOCKED: 'BLOCKED',
  WAITING: 'WAITING',
} as const;

export type PipelineRunStatus = (typeof PipelineRunStatus)[keyof typeof PipelineRunStatus];

export const TargetFulfillmentStatus = {
  REACHED: 'REACHED',
  NOT_REACHED: 'NOT_REACHED',
  PARTIAL: 'PARTIAL',
  BLOCKED: 'BLOCKED',
} as const;

export type TargetFulfillmentStatus = (typeof TargetFulfillmentStatus)[keyof typeof TargetFulfillmentStatus];

export const PipelineStopReason = {
  TARGET_REACHED: 'TARGET_REACHED',
  MAX_BUSINESSES_REACHED: 'MAX_BUSINESSES_REACHED',
  MAX_PAGES_REACHED: 'MAX_PAGES_REACHED',
  MAX_RUNTIME_REACHED: 'MAX_RUNTIME_REACHED',
  NO_MORE_CONFIGURED_SOURCES: 'NO_MORE_CONFIGURED_SOURCES',
  SCRAPER_FAILED: 'SCRAPER_FAILED',
  WHATSAPP_UNAVAILABLE: 'WHATSAPP_UNAVAILABLE',
  WAITING_FOR_WHATSAPP: 'WAITING_FOR_WHATSAPP',
  ZERO_QUALIFIED_LEADS: 'ZERO_QUALIFIED_LEADS',
  CANCELLED: 'CANCELLED',
} as const;

export type PipelineStopReason = (typeof PipelineStopReason)[keyof typeof PipelineStopReason];

/**
 * The 14 Canonical Stages of the Global Daily Target Engine
 */
export const CanonicalStage = {
  CONFIGURATION: 'CONFIGURATION',
  DISCOVERY: 'DISCOVERY',
  BUSINESS_PERSISTENCE: 'BUSINESS_PERSISTENCE',
  ANALYSIS: 'ANALYSIS',
  QUALIFICATION: 'QUALIFICATION',
  TARGET_CHECK: 'TARGET_CHECK',
  WHATSAPP_CONNECTION: 'WHATSAPP_CONNECTION',
  WHATSAPP_AVAILABILITY: 'WHATSAPP_AVAILABILITY',
  MESSAGE_GENERATION: 'MESSAGE_GENERATION',
  MESSAGE_VALIDATION: 'MESSAGE_VALIDATION',
  OUTREACH_QUEUE: 'OUTREACH_QUEUE',
  SEND: 'SEND',
  DELIVERY_TRACKING: 'DELIVERY_TRACKING',
  REPLY_TRACKING: 'REPLY_TRACKING',
} as const;

export type CanonicalStageType = (typeof CanonicalStage)[keyof typeof CanonicalStage];

/**
 * Canonical Stage Execution Statuses (Section 2)
 */
export const StageExecutionStatus = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  RETRYING: 'RETRYING',
  COMPLETED: 'COMPLETED',
  PARTIAL: 'PARTIAL',
  WAITING: 'WAITING',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;

export type StageExecutionStatusType = (typeof StageExecutionStatus)[keyof typeof StageExecutionStatus];

export const PipelineStage = {
  START: 'START',
  CONFIG_CHECK: 'CONFIG_CHECK',
  SOURCE_DISCOVERY: 'SOURCE_DISCOVERY',
  SCRAPING: 'SCRAPING',
  SCRAPING_FAILED: 'SCRAPING_FAILED',
  DEDUPLICATION: 'DEDUPLICATION',
  ANALYSIS: 'ANALYSIS',
  ANALYSIS_FAILED: 'ANALYSIS_FAILED',
  QUALIFICATION: 'QUALIFICATION',
  QUALIFICATION_FAILED: 'QUALIFICATION_FAILED',
  WHATSAPP_AVAILABILITY_CHECK: 'WHATSAPP_AVAILABILITY_CHECK',
  FULFILLING_TARGET: 'FULFILLING_TARGET',
  TARGET_REACHED: 'TARGET_REACHED',
  SELECTION: 'SELECTION',
  PROCESSING_OUTREACH: 'PROCESSING_OUTREACH',
  MESSAGE_GENERATION: 'MESSAGE_GENERATION',
  MESSAGE_GENERATION_FAILED: 'MESSAGE_GENERATION_FAILED',
  MESSAGE_VALIDATION: 'MESSAGE_VALIDATION',
  WHATSAPP_CHECK: 'WHATSAPP_CHECK',
  WHATSAPP_FAILED: 'WHATSAPP_FAILED',
  SENDING: 'SENDING',
  OUTREACH_FAILED: 'OUTREACH_FAILED',
  LIFECYCLE_UPDATE: 'LIFECYCLE_UPDATE',
  ANALYTICS_UPDATE: 'ANALYTICS_UPDATE',
  COMPLETE: 'COMPLETE',
  // Canonical 14 aliases
  CONFIGURATION: 'CONFIGURATION',
  DISCOVERY: 'DISCOVERY',
  BUSINESS_PERSISTENCE: 'BUSINESS_PERSISTENCE',
  TARGET_CHECK: 'TARGET_CHECK',
  WHATSAPP_CONNECTION: 'WHATSAPP_CONNECTION',
  WHATSAPP_AVAILABILITY: 'WHATSAPP_AVAILABILITY',
  OUTREACH_QUEUE: 'OUTREACH_QUEUE',
  SEND: 'SEND',
  DELIVERY_TRACKING: 'DELIVERY_TRACKING',
  REPLY_TRACKING: 'REPLY_TRACKING',
} as const;

export type PipelineStage = (typeof PipelineStage)[keyof typeof PipelineStage];

// ─────────────────────────────────────────────────────────────
// 2. STAGE CHECKPOINTS (P5.13 Checkpoints & Global Retry Engine)
// ─────────────────────────────────────────────────────────────

export const PipelineCheckpoint = {
  START: 'START',
  CONFIG_CHECKED: 'CONFIG_CHECKED',
  TARGET_CHECK_STARTED: 'TARGET_CHECK_STARTED',
  EXISTING_LEADS_COUNTED: 'EXISTING_LEADS_COUNTED',
  DISCOVERY_COMPLETED: 'DISCOVERY_COMPLETED',
  SCRAPING_STARTED: 'SCRAPING_STARTED',
  SCRAPING_COMPLETED: 'SCRAPING_COMPLETED',
  SCRAPING_BATCH_STARTED: 'SCRAPING_BATCH_STARTED',
  SCRAPING_BATCH_COMPLETED: 'SCRAPING_BATCH_COMPLETED',
  BUSINESSES_PERSISTED: 'BUSINESSES_PERSISTED',
  DEDUPLICATION_COMPLETED: 'DEDUPLICATION_COMPLETED',
  ANALYSIS_STARTED: 'ANALYSIS_STARTED',
  ANALYSIS_COMPLETED: 'ANALYSIS_COMPLETED',
  ANALYSIS_BATCH_COMPLETED: 'ANALYSIS_BATCH_COMPLETED',
  QUALIFICATION_STARTED: 'QUALIFICATION_STARTED',
  QUALIFICATION_COMPLETED: 'QUALIFICATION_COMPLETED',
  QUALIFICATION_BATCH_COMPLETED: 'QUALIFICATION_BATCH_COMPLETED',
  QUALIFIED_LEADS_SAVED: 'QUALIFIED_LEADS_SAVED',
  WHATSAPP_AVAILABILITY_CHECK_STARTED: 'WHATSAPP_AVAILABILITY_CHECK_STARTED',
  WHATSAPP_AVAILABILITY_CHECK_COMPLETED: 'WHATSAPP_AVAILABILITY_CHECK_COMPLETED',
  TARGET_RECALCULATED: 'TARGET_RECALCULATED',
  TARGET_REACHED: 'TARGET_REACHED',
  TARGET_NOT_REACHED: 'TARGET_NOT_REACHED',
  ACQUISITION_COMPLETED: 'ACQUISITION_COMPLETED',
  OUTREACH_WAITING_FOR_WHATSAPP: 'OUTREACH_WAITING_FOR_WHATSAPP',
  SELECTION_COMPLETED: 'SELECTION_COMPLETED',
  OUTREACH_STARTED: 'OUTREACH_STARTED',
  MESSAGE_GENERATION_COMPLETED: 'MESSAGE_GENERATION_COMPLETED',
  MESSAGE_VALIDATION_COMPLETED: 'MESSAGE_VALIDATION_COMPLETED',
  WHATSAPP_VERIFIED: 'WHATSAPP_VERIFIED',
  SEND_QUEUED: 'SEND_QUEUED',
  SEND_COMPLETED: 'SEND_COMPLETED',
  LIFECYCLE_SYNCHRONIZED: 'LIFECYCLE_SYNCHRONIZED',
  ANALYTICS_COMPLETED: 'ANALYTICS_COMPLETED',
  // Retry & Recovery Checkpoints (Sections 2..26)
  STAGE_RETRYING: 'STAGE_RETRYING',
  STAGE_RESUMED: 'STAGE_RESUMED',
  DISCOVERY_RETRY_ATTEMPT: 'DISCOVERY_RETRY_ATTEMPT',
  DISCOVERY_RESUMED: 'DISCOVERY_RESUMED',
  PERSISTENCE_RETRY_ATTEMPT: 'PERSISTENCE_RETRY_ATTEMPT',
  ANALYSIS_RETRY_ATTEMPT: 'ANALYSIS_RETRY_ATTEMPT',
  QUALIFICATION_RETRY_ATTEMPT: 'QUALIFICATION_RETRY_ATTEMPT',
  WHATSAPP_CONNECTION_WAITING: 'WHATSAPP_CONNECTION_WAITING',
  WHATSAPP_AVAILABILITY_RETRY: 'WHATSAPP_AVAILABILITY_RETRY',
  MESSAGE_GENERATION_RETRY: 'MESSAGE_GENERATION_RETRY',
  MESSAGE_VALIDATION_RETRY: 'MESSAGE_VALIDATION_RETRY',
  QUEUE_RETRY_ATTEMPT: 'QUEUE_RETRY_ATTEMPT',
  SEND_RETRY_ATTEMPT: 'SEND_RETRY_ATTEMPT',
  LEAD_REPLACEMENT_SELECTED: 'LEAD_REPLACEMENT_SELECTED',
} as const;

export type PipelineCheckpoint = (typeof PipelineCheckpoint)[keyof typeof PipelineCheckpoint];

export interface StageCheckpointRecord {
  checkpoint: PipelineCheckpoint;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// ─────────────────────────────────────────────────────────────
// 3. FAILURE ALERT EVENTS
// ─────────────────────────────────────────────────────────────

export const PipelineAlertCode = {
  SCRAPER_FAILURE: 'SCRAPER_FAILURE',
  INSUFFICIENT_LEADS: 'INSUFFICIENT_LEADS',
  ANALYSIS_FAILURE: 'ANALYSIS_FAILURE',
  QUALIFICATION_FAILURE: 'QUALIFICATION_FAILURE',
  MESSAGE_GENERATION_FAILURE: 'MESSAGE_GENERATION_FAILURE',
  WHATSAPP_DISCONNECTED: 'WHATSAPP_DISCONNECTED',
  WHATSAPP_UNAVAILABLE: 'WHATSAPP_UNAVAILABLE',
  WHATSAPP_FAILED: 'WHATSAPP_FAILED',
  SEND_FAILURE: 'SEND_FAILURE',
  OUTREACH_FAILED: 'OUTREACH_FAILED',
  PIPELINE_FAILURE: 'PIPELINE_FAILURE',
  SAFETY_LIMIT_REACHED: 'SAFETY_LIMIT_REACHED',
} as const;

export type PipelineAlertCode = (typeof PipelineAlertCode)[keyof typeof PipelineAlertCode];

export interface PipelineAlert {
  code: PipelineAlertCode;
  message: string;
  timestamp: string;
  stage: string;
  details?: unknown;
}

// ─────────────────────────────────────────────────────────────
// 4. PIPELINE CONFIGURATION & RUN OPTIONS
// ─────────────────────────────────────────────────────────────

export interface PipelineExecutionOptions {
  pipelineRunId?: string;
  date?: string;             // YYYY-MM-DD
  tenantId?: string;
  userId?: number;
  dailyLeadTarget?: number;
  dailyQualifiedLeadTarget?: number;
  dailySendLimit?: number;
  scrapeUntilTarget?: boolean;
  minimumQualificationScore?: number;
  requireValidPhone?: boolean;
  excludeDuplicates?: boolean;
  excludeRecentlyContacted?: boolean;
  excludeBlocked?: boolean;
  excludeOptedOut?: boolean;
  excludeAlreadyContacted?: boolean;
  excludeAlreadyReplied?: boolean;
  excludeCustomers?: boolean;
  excludeLost?: boolean;
  scrapeBatchSize?: number;
  maxBusinessesToScrapePerRun?: number;
  maxPagesPerRun?: number;
  maxSourcesPerRun?: number;
  maxPipelineRuntimeMinutes?: number;
  maxScrapeAttemptsPerSource?: number;
  maxAIAnalyses?: number;
  allowPartialOutreach?: boolean;
  preventDuplicateRun?: boolean;
  outreachSelectLeads?: boolean;
  outreachGenerateMessages?: boolean;
  outreachQueueWhatsApp?: boolean;
  outreachSendMessages?: boolean;
  outreachTrackAnalytics?: boolean;
  category?: string;
  businessType?: string;
  location?: string;
  sources?: string[];        // ['google-maps', 'yellowpages.in']
  requireWebsite?: boolean;
  minRating?: number | null;
  maxRating?: number | null;
  minReviews?: number | null;
  onlyHotLeads?: boolean;
  enableDailyBackfill?: boolean;
  testMode?: boolean;
  dryRun?: boolean;
  skipScraping?: boolean;
  leadIds?: number[];        // Specific business IDs to target for outreach
  force?: boolean;           // Bypass concurrent active lock if stuck
  resumeFromCheckpoint?: PipelineCheckpoint;
  apiUrl?: string;
  apiKey?: string;
  campaignId?: string;
  messageTemplate?: string;
  eventId?: string;          // Idempotency event identifier
  staleThresholdMinutes?: number;
}

export interface PipelineConfigData {
  dailyQualifiedLeadTarget: number;
  dailySendLimit: number;
  scrapeUntilTarget: boolean;
  minimumQualificationScore: number;
  requireValidPhone: boolean;
  excludeDuplicates: boolean;
  excludeRecentlyContacted: boolean;
  excludeBlocked: boolean;
  excludeOptedOut: boolean;
  excludeAlreadyContacted: boolean;
  excludeAlreadyReplied: boolean;
  excludeCustomers: boolean;
  excludeLost: boolean;
  scrapeBatchSize: number;
  maxPages: number;
  maxBusinesses: number;
  maxRuntime: number;
  maxScrapeAttempts: number;
  maxSources: number;
  maxAIAnalyses: number;
  allowPartialOutreach: boolean;
  enabled: boolean;
  scheduleTime: string;
  timezone: string;
  preventDuplicateRun: boolean;
  resumeFromCheckpoint: boolean;
  sources: string[];
  businessType?: string | null;
  location?: string | null;
  outreachSelectLeads: boolean;
  outreachGenerateMessages: boolean;
  outreachQueueWhatsApp: boolean;
  outreachSendMessages: boolean;
  outreachTrackAnalytics: boolean;
  nextScheduledRun?: string;
}

export interface PipelineTargetStatusResponse {
  target: number;
  qualified: number;
  sendable?: number;
  whatsappChecked?: number;
  whatsappAvailable?: number;
  whatsappUnavailable?: number;
  remaining: number;
  progress: number;
  status: 'TARGET_REACHED' | 'FINDING_MORE_LEADS' | 'TARGET_NOT_REACHED' | 'PIPELINE_NOT_RUNNING' | 'PARTIAL';
  pipelineRunning: boolean;
  activeRunId?: string;
  currentStage?: string;
  existingQualified: number;
  newQualified: number;
  qualificationRate: number;
  stopReason?: string;
  scraped?: number;
  analyzed?: number;
  safetyLimits?: {
    maxBusinesses: number;
    maxPages: number;
    maxRuntime: number;
    allowPartialOutreach: boolean;
  };
  stageStatuses?: Record<string, string>;
  retryCounts?: Record<string, number>;
  runStatus?: string;
}

export interface PipelineContext {
  pipelineRunId: string;
  tenantId: string;
  runDate: string; // YYYY-MM-DD
  target: number;
  dailySendLimit?: number;
  userId?: number;
  campaignId?: string;
  dryRun?: boolean;
  testMode?: boolean;
  lockKey?: string;
  startedAt: string;
  maxBusinesses?: number;
  maxPages?: number;
  maxSources?: number;
  maxRuntime?: number;
  allowPartialOutreach?: boolean;
  minimumQualificationScore?: number;
  scrapeBatchSize?: number;
  maxAIAnalyses?: number;
}

export interface PipelineLeadItem {
  id: number;
  name: string;
  phone: string;
  normalizedPhone: string;
  website?: string | null;
  category?: string | null;
  city?: string | null;
  opportunity?: string | null;
  businessScore?: number | null;
  pipelineStage?: string | null;
  isHotLead?: boolean;
  message?: string | null;
  valid?: boolean;
  validationError?: string;
  jobId?: string;
  sent?: boolean;
  whatsappStatus?: string;
  whatsappCheckedAt?: string;
  whatsappCheckError?: string;
  whatsappJid?: string;
}

export interface SourceProgressSummary {
  sourceId: string;
  sourceName: string;
  page: number;
  businessesDiscovered: number;
  businessesNew: number;
  businessesDuplicates: number;
  businessesAnalyzed: number;
  businessesQualified: number;
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED' | 'EXHAUSTED' | 'TIMEOUT';
  attempts: number;
  error?: string;
}

export interface DailyPipelineMetrics {
  target: number;
  existingQualified: number;
  newQualified: number;
  remainingRequired: number;
  qualificationRate: number;
  discovered: number;
  scraped: number;
  analyzed: number;
  qualified: number;
  whatsappChecked: number;
  whatsappAvailable: number;
  whatsappUnavailable: number;
  sendable: number;
  selected: number;
  generated: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  opportunities: number;
  customers: number;
  revenue: number;
  failed: number;
  blocked: number;
  skipped: number;
  targetStatus?: string;
  stopReason?: string;
  maxBusinesses?: number;
  maxPages?: number;
  maxSources?: number;
  maxRuntime?: number;
  allowPartialOutreach?: boolean;
  sourceSummaries?: SourceProgressSummary[];
  stageStatuses?: Record<string, any>;
  retryCounts?: Record<string, number>;
  retriedStages?: number;
  totalRetryAttempts?: number;
}

export interface DailyPipelineRunResult {
  success: boolean;
  pipelineRunId: string;
  date: string;
  tenantId: string;
  status: PipelineRunStatus;
  currentStage: PipelineStage;
  target: number;
  targetStatus?: TargetFulfillmentStatus | string;
  stopReason?: PipelineStopReason | string;
  qualificationRate?: number;
  metrics: DailyPipelineMetrics;
  checkpoints: StageCheckpointRecord[];
  alerts: PipelineAlert[];
  campaignId?: string;
  startedAt: string;
  completedAt?: string;
  summaryText: string;
  errors?: string[];
  context?: PipelineContext;
  sourceSummaries?: SourceProgressSummary[];
  stageStatuses?: Record<string, any>;
  retryCounts?: Record<string, number>;
}
