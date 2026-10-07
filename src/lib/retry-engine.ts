/**
 * Global Daily Target Retry Engine
 *
 * Centralized, shared retry infrastructure for the Daily Outreach Pipeline:
 * - Exponential backoff with jitter
 * - Configurable retryable vs non-retryable error taxonomy
 * - Canonical 14-stage state machine tracking
 * - Stage-level and item-level retry execution
 * - Live checkpointing and recovery tracking
 */

import { logger } from './logger';
import {
  CanonicalStage,
  CanonicalStageType,
  StageExecutionStatus,
  StageExecutionStatusType,
  PipelineCheckpoint,
} from '@/contracts/daily-pipeline-contract';

export interface RetryPolicyConfig {
  maxAttempts: number;          // Default: 3 attempts (1 initial + 2 retries)
  initialBackoffMs: number;     // Default: 1000ms
  maxBackoffMs: number;         // Default: 10000ms
  backoffFactor: number;        // Default: 2.0 (exponential)
  jitter: boolean;              // Default: true (+ 0..200ms random jitter)
  retryableErrorPatterns?: (string | RegExp)[];
  nonRetryableErrorPatterns?: (string | RegExp)[];
}

export const DEFAULT_RETRY_POLICY: RetryPolicyConfig = {
  maxAttempts: 3,
  initialBackoffMs: 1000,
  maxBackoffMs: 10000,
  backoffFactor: 2.0,
  jitter: true,
};

/**
 * Standard retryable error keywords/patterns across network, browser, database, AI, and APIs
 */
export const RETRYABLE_ERROR_PATTERNS: (string | RegExp)[] = [
  // Network & Transport
  'timeout',
  'etimedout',
  'esockettimedout',
  'econnreset',
  'econnrefused',
  'socket hang up',
  'connection reset',
  'network timeout',
  'timeout of',
  'timed out',
  'fetch failed',
  'gateway timeout',
  'bad gateway',

  // HTTP Status Codes
  'http 500',
  'http 502',
  'http 503',
  'http 504',
  'http 429',
  'status code 500',
  'status code 502',
  'status code 503',
  'status code 504',
  'status code 429',
  'too many requests',
  'rate limit',
  'rate_limit',

  // Playwright & Browser
  'playwright timeout',
  'navigation timeout',
  'page.goto: timeout',
  'target closed',
  'browser has disconnected',
  'chromium crashed',
  'page crashed',
  'execution context was destroyed',
  'scraper_timeout',

  // Google & Scraper Anti-bot
  'temporary google failure',
  'google maps temporary error',
  'captcha',
  'cloudflare challenge',

  // Database Connection
  'prismaclientinitializationerror',
  'connection pool timeout',
  "can't reach database server",
  'deadlock found',
  'lock wait timeout exceeded',

  // Sandesh / WhatsApp API
  'sandesh temporary error',
  'temporary sandesh failure',
  'api timeout',
  'check_failed',

  // AI & OpenRouter
  'openrouter timeout',
  'ai provider timeout',
  'ai provider unavailable',
  'model overloaded',

  // Workers & Queues
  'redis timeout',
  'queue connection error',
  'worker exited unexpectedly',
  'transient worker failure',
];

/**
 * Standard non-retryable error keywords/patterns that must NEVER loop
 */
export const NON_RETRYABLE_ERROR_PATTERNS: (string | RegExp)[] = [
  'invalid configuration',
  'unauthorized',
  'forbidden',
  'invalid api key',
  'jwt expired',
  'workspace deleted',
  'workspace not found',
  'bad request',
  'http 400',
  'http 401',
  'http 403',
  'http 404',
  'http 422',
  'validation failed',
  'zoderror',
  'invalid phone number',
  'permanently invalid phone',
  'blocked recipient',
  'opted_out',
  'source disabled',
  'user cancellation',
  'pipeline_cancelled',
  'cancelled by user',
];

/**
 * Returns true if an error is considered retryable based on system patterns or custom policy
 */
export function isRetryableError(error: unknown, policy?: Partial<RetryPolicyConfig>): boolean {
  if (!error) return false;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();

  // First check if explicitly non-retryable
  if (isNonRetryableError(error, policy)) {
    return false;
  }

  // Check custom retryable patterns if provided
  if (policy?.retryableErrorPatterns && policy.retryableErrorPatterns.length > 0) {
    for (const pattern of policy.retryableErrorPatterns) {
      if (typeof pattern === 'string' && msg.includes(pattern.toLowerCase())) return true;
      if (pattern instanceof RegExp && pattern.test(msg)) return true;
    }
  }

  // Check default system retryable patterns
  for (const pattern of RETRYABLE_ERROR_PATTERNS) {
    if (typeof pattern === 'string' && msg.includes(pattern)) return true;
    if (pattern instanceof RegExp && pattern.test(msg)) return true;
  }

  return false;
}

/**
 * Returns true if an error is permanently fatal and must NOT be retried
 */
export function isNonRetryableError(error: unknown, policy?: Partial<RetryPolicyConfig>): boolean {
  if (!error) return false;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();

  // Check custom non-retryable patterns if provided
  if (policy?.nonRetryableErrorPatterns && policy.nonRetryableErrorPatterns.length > 0) {
    for (const pattern of policy.nonRetryableErrorPatterns) {
      if (typeof pattern === 'string' && msg.includes(pattern.toLowerCase())) return true;
      if (pattern instanceof RegExp && pattern.test(msg)) return true;
    }
  }

  // Check default system non-retryable patterns
  for (const pattern of NON_RETRYABLE_ERROR_PATTERNS) {
    if (typeof pattern === 'string' && msg.includes(pattern)) return true;
    if (pattern instanceof RegExp && pattern.test(msg)) return true;
  }

  return false;
}

/**
 * Calculates exponential backoff delay with optional jitter
 */
export function calculateBackoff(attempt: number, policy: Partial<RetryPolicyConfig> = DEFAULT_RETRY_POLICY): number {
  const initial = policy.initialBackoffMs ?? DEFAULT_RETRY_POLICY.initialBackoffMs;
  const max = policy.maxBackoffMs ?? DEFAULT_RETRY_POLICY.maxBackoffMs;
  const factor = policy.backoffFactor ?? DEFAULT_RETRY_POLICY.backoffFactor;
  const useJitter = policy.jitter ?? DEFAULT_RETRY_POLICY.jitter;

  const rawBackoff = initial * Math.pow(factor, Math.max(0, attempt - 1));
  const cappedBackoff = Math.min(rawBackoff, max);
  const jitterMs = useJitter ? Math.floor(Math.random() * 200) : 0;

  return cappedBackoff + jitterMs;
}

export interface ExecuteWithRetryOptions<T> {
  stageName: CanonicalStageType | string;
  unitName?: string;
  policy?: Partial<RetryPolicyConfig>;
  onRetry?: (attempt: number, error: unknown, delayMs: number) => Promise<void> | void;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

export interface ExecuteWithRetryResult<T> {
  success: boolean;
  result?: T;
  attempts: number;
  error?: unknown;
  allErrors: unknown[];
  retried: boolean;
}

/**
 * Executes an async operation with bounded exponential retry, preserving success & recording checkpoints
 */
export async function executeWithRetry<T>(
  operation: (attempt: number) => Promise<T>,
  optionsOrPolicy?: ExecuteWithRetryOptions<T> | Partial<RetryPolicyConfig>,
  onRetryCallback?: (attempt: number, error: any) => Promise<void> | void
): Promise<any> {
  const isOptionsObject = Boolean(
    optionsOrPolicy && typeof optionsOrPolicy === 'object' && ('stageName' in optionsOrPolicy || 'unitName' in optionsOrPolicy)
  );

  const options: ExecuteWithRetryOptions<T> = isOptionsObject
    ? (optionsOrPolicy as ExecuteWithRetryOptions<T>)
    : {
        stageName: 'operation',
        policy: (optionsOrPolicy as Partial<RetryPolicyConfig>) || DEFAULT_RETRY_POLICY,
        onRetry: (attempt, err) => {
          if (onRetryCallback) return onRetryCallback(attempt, err);
        },
      };

  const policy: RetryPolicyConfig = { ...DEFAULT_RETRY_POLICY, ...options.policy };
  const maxAttempts = Math.max(1, policy.maxAttempts);
  const allErrors: unknown[] = [];
  let attempt = 1;

  while (attempt <= maxAttempts) {
    try {
      const result = await operation(attempt);
      if (isOptionsObject) {
        return {
          success: true,
          result,
          attempts: attempt,
          allErrors,
          retried: attempt > 1,
        };
      }
      return result;
    } catch (err: unknown) {
      allErrors.push(err);
      const isRetryable = options.shouldRetry ? options.shouldRetry(err, attempt) : isRetryableError(err, policy);
      const isNonRetryable = isNonRetryableError(err, policy);

      const errMsg = err instanceof Error ? err.message : String(err);
      logger.warn('RETRY_ENGINE_ATTEMPT_FAILED', `Stage [${options.stageName}] attempt ${attempt}/${maxAttempts} failed: ${errMsg}`, {
        stage: options.stageName,
        unit: options.unitName,
        attempt,
        maxAttempts,
        isRetryable,
        isNonRetryable,
      });

      if (!isRetryable || isNonRetryable || attempt >= maxAttempts) {
        if (isOptionsObject) {
          return {
            success: false,
            attempts: attempt,
            error: err,
            allErrors,
            retried: attempt > 1,
          };
        }
        throw err;
      }

      const delayMs = calculateBackoff(attempt, policy);
      if (options.onRetry) {
        try {
          await options.onRetry(attempt, err, delayMs);
        } catch (onRetryErr) {
          logger.warn('RETRY_ENGINE_HOOK_ERROR', `onRetry hook threw: ${onRetryErr}`);
        }
      }

      logger.info('RETRY_ENGINE_WAITING', `Stage [${options.stageName}] backing off for ${delayMs}ms before attempt ${attempt + 1}/${maxAttempts}`, {
        stage: options.stageName,
        nextAttempt: attempt + 1,
        delayMs,
      });

      await new Promise((r) => setTimeout(r, delayMs));
      attempt++;
    }
  }

  const lastErr = allErrors[allErrors.length - 1];
  if (isOptionsObject) {
    return {
      success: false,
      attempts: attempt - 1,
      error: lastErr,
      allErrors,
      retried: true,
    };
  }
  throw lastErr;
}

export async function executeStageWithRetry<T>(
  stage: CanonicalStageType,
  tracker: StageTracker,
  operation: (attempt: number) => Promise<T>,
  options: { policy?: Partial<RetryPolicyConfig>; onRetry?: (attempt: number, err: any) => void } = {}
): Promise<ExecuteWithRetryResult<T>> {
  tracker.setRunning(stage);
  const res = await executeWithRetry(
    operation,
    {
      stageName: stage,
      policy: options.policy,
      onRetry: async (attempt, err, delay) => {
        tracker.setRetrying(stage, attempt + 1, err);
        if (options.onRetry) await options.onRetry(attempt, err);
      },
    }
  );
  if (res.success) {
    tracker.setCompleted(stage);
    const stageRec = tracker.getStage(stage);
    stageRec.attempts = res.attempts;
  } else {
    tracker.setFailed(stage, res.error);
    const stageRec = tracker.getStage(stage);
    stageRec.attempts = res.attempts;
  }
  return res;
}


/**
 * Tracks and manages the status of all 14 canonical stages
 */
export interface StageStatusRecord {
  stage: CanonicalStageType;
  status: StageExecutionStatusType;
  attempts: number;
  maxAttempts: number;
  startedAt?: string;
  completedAt?: string;
  lastError?: string;
  itemsProcessed?: number;
  itemsSucceeded?: number;
  itemsFailed?: number;
  itemsRetried?: number;
  metadata?: Record<string, unknown>;
}

export class StageTracker {
  private readonly stages: Map<CanonicalStageType, StageStatusRecord> = new Map();

  constructor() {
    // Initialize all 14 stages in PENDING state
    const allStages: CanonicalStageType[] = [
      CanonicalStage.CONFIGURATION,
      CanonicalStage.DISCOVERY,
      CanonicalStage.BUSINESS_PERSISTENCE,
      CanonicalStage.ANALYSIS,
      CanonicalStage.QUALIFICATION,
      CanonicalStage.TARGET_CHECK,
      CanonicalStage.WHATSAPP_CONNECTION,
      CanonicalStage.WHATSAPP_AVAILABILITY,
      CanonicalStage.MESSAGE_GENERATION,
      CanonicalStage.MESSAGE_VALIDATION,
      CanonicalStage.OUTREACH_QUEUE,
      CanonicalStage.SEND,
      CanonicalStage.DELIVERY_TRACKING,
      CanonicalStage.REPLY_TRACKING,
    ];

    for (const stage of allStages) {
      this.stages.set(stage, {
        stage,
        status: StageExecutionStatus.PENDING,
        attempts: 0,
        maxAttempts: DEFAULT_RETRY_POLICY.maxAttempts,
      });
    }
  }

  public getStage(stage: CanonicalStageType): StageStatusRecord {
    return (
      this.stages.get(stage) || {
        stage,
        status: StageExecutionStatus.PENDING,
        attempts: 0,
        maxAttempts: DEFAULT_RETRY_POLICY.maxAttempts,
      }
    );
  }

  public setRunning(stage: CanonicalStageType, meta?: Record<string, unknown>): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.RUNNING;
    current.attempts += 1;
    if (!current.startedAt) current.startedAt = new Date().toISOString();
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setRetrying(
    stage: CanonicalStageType,
    attempt: number,
    error: unknown,
    meta?: Record<string, unknown>
  ): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.RETRYING;
    current.attempts = attempt;
    current.lastError = error instanceof Error ? error.message : String(error);
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setCompleted(
    stage: CanonicalStageType,
    items?: { succeeded?: number; processed?: number },
    meta?: Record<string, unknown>
  ): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.COMPLETED;
    current.completedAt = new Date().toISOString();
    if (items?.succeeded !== undefined) current.itemsSucceeded = items.succeeded;
    if (items?.processed !== undefined) current.itemsProcessed = items.processed;
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setPartial(
    stage: CanonicalStageType,
    itemsOrReason?: string | { succeeded?: number; failed?: number; processed?: number },
    meta?: Record<string, unknown>
  ): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.PARTIAL;
    current.completedAt = new Date().toISOString();
    if (typeof itemsOrReason === 'string') {
      current.lastError = itemsOrReason;
    } else if (itemsOrReason) {
      if (itemsOrReason.succeeded !== undefined) current.itemsSucceeded = itemsOrReason.succeeded;
      if (itemsOrReason.failed !== undefined) current.itemsFailed = itemsOrReason.failed;
      if (itemsOrReason.processed !== undefined) current.itemsProcessed = itemsOrReason.processed;
    }
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setWaiting(stage: CanonicalStageType, reason: string, meta?: Record<string, unknown>): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.WAITING;
    current.lastError = reason;
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setFailed(stage: CanonicalStageType, error: unknown, meta?: Record<string, unknown>): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.FAILED;
    current.completedAt = new Date().toISOString();
    current.lastError = error instanceof Error ? error.message : String(error);
    if (meta) current.metadata = { ...current.metadata, ...meta };
    this.stages.set(stage, current);
    return current;
  }

  public setSkipped(stage: CanonicalStageType, reason?: string): StageStatusRecord {
    const current = this.getStage(stage);
    current.status = StageExecutionStatus.SKIPPED;
    current.completedAt = new Date().toISOString();
    if (reason) current.lastError = reason;
    this.stages.set(stage, current);
    return current;
  }

  public getAllStatuses(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, val] of this.stages.entries()) {
      result[key] = val.status;
    }
    return result;
  }

  public getRetryCounts(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, val] of this.stages.entries()) {
      result[key] = Math.max(0, val.attempts - 1);
    }
    return result;
  }

  public toJSON(): Record<string, StageStatusRecord> {
    const result: Record<string, StageStatusRecord> = {};
    for (const [key, val] of this.stages.entries()) {
      result[key] = { ...val };
    }
    return result;
  }
}

