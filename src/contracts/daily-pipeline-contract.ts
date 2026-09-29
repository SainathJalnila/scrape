/**
 * P5 — Automated Daily Outreach Pipeline Contract
 *
 * Defines canonical pipeline states, stages, checkpoints, alert codes,
 * and data structures for orchestrating the Extractly -> Sandesh outreach funnel.
 */

import { z } from 'zod';

export const PIPELINE_CONTRACT_VERSION = '1.0' as const;
export const DEFAULT_PIPELINE_TIMEZONE = 'Asia/Kolkata' as const;
export const DEFAULT_DAILY_LEAD_TARGET = 10;

// ─────────────────────────────────────────────────────────────
// 1. PIPELINE RUN STATUS & STAGES
// ─────────────────────────────────────────────────────────────

export const PipelineRunStatus = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  PARTIAL: 'PARTIAL',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  BLOCKED: 'BLOCKED',
} as const;

export type PipelineRunStatus = (typeof PipelineRunStatus)[keyof typeof PipelineRunStatus];

export const PipelineStage = {
  START: 'START',
  CONFIG_CHECK: 'CONFIG_CHECK',
  SOURCE_DISCOVERY: 'SOURCE_DISCOVERY',
  SCRAPING: 'SCRAPING',
  DEDUPLICATION: 'DEDUPLICATION',
  ANALYSIS: 'ANALYSIS',
  QUALIFICATION: 'QUALIFICATION',
  SELECTION: 'SELECTION',
  MESSAGE_GENERATION: 'MESSAGE_GENERATION',
  MESSAGE_VALIDATION: 'MESSAGE_VALIDATION',
  WHATSAPP_CHECK: 'WHATSAPP_CHECK',
  SENDING: 'SENDING',
  LIFECYCLE_UPDATE: 'LIFECYCLE_UPDATE',
  ANALYTICS_UPDATE: 'ANALYTICS_UPDATE',
  COMPLETE: 'COMPLETE',
} as const;

export type PipelineStage = (typeof PipelineStage)[keyof typeof PipelineStage];

// ─────────────────────────────────────────────────────────────
// 2. STAGE CHECKPOINTS (Step 23)
// ─────────────────────────────────────────────────────────────

export const PipelineCheckpoint = {
  START: 'START',
  CONFIG_CHECKED: 'CONFIG_CHECKED',
  DISCOVERY_COMPLETED: 'DISCOVERY_COMPLETED',
  SCRAPING_COMPLETED: 'SCRAPING_COMPLETED',
  DEDUPLICATION_COMPLETED: 'DEDUPLICATION_COMPLETED',
  ANALYSIS_COMPLETED: 'ANALYSIS_COMPLETED',
  QUALIFICATION_COMPLETED: 'QUALIFICATION_COMPLETED',
  SELECTION_COMPLETED: 'SELECTION_COMPLETED',
  MESSAGE_GENERATION_COMPLETED: 'MESSAGE_GENERATION_COMPLETED',
  MESSAGE_VALIDATION_COMPLETED: 'MESSAGE_VALIDATION_COMPLETED',
  WHATSAPP_VERIFIED: 'WHATSAPP_VERIFIED',
  SEND_QUEUED: 'SEND_QUEUED',
  SEND_COMPLETED: 'SEND_COMPLETED',
  LIFECYCLE_SYNCHRONIZED: 'LIFECYCLE_SYNCHRONIZED',
  ANALYTICS_COMPLETED: 'ANALYTICS_COMPLETED',
} as const;

export type PipelineCheckpoint = (typeof PipelineCheckpoint)[keyof typeof PipelineCheckpoint];

export interface StageCheckpointRecord {
  checkpoint: PipelineCheckpoint;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// ─────────────────────────────────────────────────────────────
// 3. FAILURE ALERT EVENTS (Step 28)
// ─────────────────────────────────────────────────────────────

export const PipelineAlertCode = {
  SCRAPER_FAILURE: 'SCRAPER_FAILURE',
  INSUFFICIENT_LEADS: 'INSUFFICIENT_LEADS',
  ANALYSIS_FAILURE: 'ANALYSIS_FAILURE',
  MESSAGE_GENERATION_FAILURE: 'MESSAGE_GENERATION_FAILURE',
  WHATSAPP_DISCONNECTED: 'WHATSAPP_DISCONNECTED',
  SEND_FAILURE: 'SEND_FAILURE',
  PIPELINE_FAILURE: 'PIPELINE_FAILURE',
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
  category?: string;
  location?: string;
  sources?: string[];        // ['google-maps', 'yellowpages.in']
  requireWebsite?: boolean;
  enableDailyBackfill?: boolean;
  testMode?: boolean;
  dryRun?: boolean;
  skipScraping?: boolean;
  force?: boolean;           // Bypass concurrent active lock if stuck
  resumeFromCheckpoint?: PipelineCheckpoint;
  apiUrl?: string;
  apiKey?: string;
  campaignId?: string;
  messageTemplate?: string;
  eventId?: string;          // Idempotency event identifier (Step 13)
  staleThresholdMinutes?: number;
}

export interface PipelineContext {
  pipelineRunId: string;
  tenantId: string;
  runDate: string; // YYYY-MM-DD
  target: number;
  userId?: number;
  campaignId?: string;
  dryRun?: boolean;
  testMode?: boolean;
  lockKey?: string;
  startedAt: string;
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
}

export interface DailyPipelineMetrics {
  target: number;
  discovered: number;
  scraped: number;
  analyzed: number;
  qualified: number;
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
}

export interface DailyPipelineRunResult {
  success: boolean;
  pipelineRunId: string;
  date: string;
  tenantId: string;
  status: PipelineRunStatus;
  currentStage: PipelineStage;
  target: number;
  metrics: DailyPipelineMetrics;
  checkpoints: StageCheckpointRecord[];
  alerts: PipelineAlert[];
  campaignId?: string;
  startedAt: string;
  completedAt?: string;
  summaryText: string;
  errors?: string[];
  context?: PipelineContext;
}
