/**
 * P5.2 — Pipeline Run & Distributed Lock Management Service
 *
 * Provides concurrency-safe execution, distributed Redis locking with MySQL fallback,
 * unique run ID generation, heartbeat monitoring, stale run detection, crash recovery,
 * and P5.3 context handoff for the Extractly daily outreach funnel.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  PipelineRunStatus,
  PipelineStage,
  PipelineExecutionOptions,
  PipelineContext,
  DEFAULT_DAILY_LEAD_TARGET,
  DEFAULT_PIPELINE_TIMEZONE,
} from '@/contracts/daily-pipeline-contract';
import type { DailyPipelineRun, Prisma } from '@/generated/client';
import IORedis, { RedisOptions } from 'ioredis';

// Configuration Defaults
export const DEFAULT_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 30 * 1000; // 30 seconds
export const DEFAULT_STALE_THRESHOLD_MINUTES = 15; // 15 minutes without heartbeat = stale

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// In-memory fallback tracking when Redis is unavailable
const memoryLocks = new Map<string, { token: string; expiresAt: number }>();

// Singleton Redis Lock Client
let redisLockClient: IORedis | null = null;
let isRedisAvailable = true;

/**
 * Returns a shared Redis client optimized for distributed locking.
 */
export function getRedisLockClient(): IORedis | null {
  if (redisLockClient) return redisLockClient;

  try {
    const isCloud = REDIS_URL.startsWith('rediss://');
    const options: RedisOptions = {
      connectTimeout: 5000,
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      retryStrategy(times) {
        if (times > 3) {
          isRedisAvailable = false;
          return null;
        }
        return Math.min(times * 100, 1000);
      },
      ...(isCloud && {
        tls: { rejectUnauthorized: false },
      }),
    };

    redisLockClient = new IORedis(REDIS_URL, options);

    redisLockClient.on('connect', () => {
      isRedisAvailable = true;
    });

    redisLockClient.on('error', (err) => {
      // Degrade gracefully to MySQL / memory locking without crashing
      isRedisAvailable = false;
      logger.warn('REDIS_LOCK_OFFLINE', `Redis lock client error: ${err.message}`);
    });

    return redisLockClient;
  } catch (err: unknown) {
    isRedisAvailable = false;
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn('REDIS_LOCK_INIT_FAILED', `Could not initialize Redis lock client: ${msg}`);
    return null;
  }
}

/**
 * Cleanly closes the shared Redis lock client.
 */
export async function closeRedisLockClient(): Promise<void> {
  if (redisLockClient) {
    try {
      await redisLockClient.quit();
    } catch {
      redisLockClient.disconnect();
    }
    redisLockClient = null;
  }
}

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
  return formatter.format(now);
}

export interface LockAcquisitionResult {
  acquired: boolean;
  lockKey: string;
  lockValue?: string;
  lockType: 'REDIS' | 'MYSQL' | 'MEMORY';
  reason?: string;
}

export class PipelineRunService {
  /**
   * Generates canonical lock key:
   * extractly:pipeline:tenant:{tenantId}:daily:{YYYY-MM-DD}
   */
  public getLockKey(tenantId: string, runDate: string): string {
    return `extractly:pipeline:tenant:${tenantId}:daily:${runDate}`;
  }

  /**
   * Generates a unique, human-readable pipelineRunId:
   * e.g., RUN-20260926-001
   */
  public async generatePipelineRunId(tenantId: string, runDate: string): Promise<string> {
    const dateCompact = runDate.replace(/-/g, '');
    const prefix = `RUN-${dateCompact}`;

    // Count runs existing today for this tenant to form sequence
    const existingCount = await prisma.dailyPipelineRun.count({
      where: {
        tenantId,
        date: runDate,
      },
    });

    let seq = existingCount + 1;
    let candidateId = `${prefix}-${seq.toString().padStart(3, '0')}`;

    // Ensure candidate ID does not collide with any existing DB row
    while (await prisma.dailyPipelineRun.findUnique({ where: { id: candidateId } })) {
      seq++;
      candidateId = `${prefix}-${seq.toString().padStart(3, '0')}`;
    }

    return candidateId;
  }

  /**
   * Validates tenant isolation.
   * Throws if tenantId is missing, blank, or invalid.
   */
  public validateTenant(tenantId?: string): string {
    if (!tenantId || typeof tenantId !== 'string' || !tenantId.trim()) {
      throw new Error('Tenant validation failed: tenantId must be a non-empty string.');
    }
    return tenantId.trim();
  }

  /**
   * Step 6: Atomic Distributed Lock Acquisition
   *
   * Priority:
   * 1. Redis atomic SET key token NX PX ttl
   * 2. MySQL GET_LOCK(?, 0)
   * 3. Process-level memory lock
   */
  public async acquireLock(
    tenantId: string,
    runDate: string,
    runId: string,
    ttlMs: number = DEFAULT_LOCK_TTL_MS
  ): Promise<LockAcquisitionResult> {
    const lockKey = this.getLockKey(tenantId, runDate);
    const token = `${runId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

    logger.info('PIPELINE_LOCK_ACQUIRE_STARTED', `Attempting lock acquisition for ${lockKey}`, {
      tenantId,
      runDate,
      pipelineRunId: runId,
      lockKey,
    });

    // 1. Try Redis Distributed Lock
    const redis = getRedisLockClient();
    if (redis && isRedisAvailable) {
      try {
        const result = await redis.set(lockKey, token, 'PX', ttlMs, 'NX');
        if (result === 'OK') {
          logger.info('PIPELINE_LOCK_ACQUIRED', `Acquired Redis distributed lock for ${lockKey}`, {
            tenantId,
            pipelineRunId: runId,
            runDate,
            lockKey,
            lockType: 'REDIS',
          });
          return { acquired: true, lockKey, lockValue: token, lockType: 'REDIS' };
        } else {
          logger.warn('PIPELINE_LOCK_REJECTED', `Redis lock already held for ${lockKey}`, {
            tenantId,
            pipelineRunId: runId,
            runDate,
            lockKey,
            lockType: 'REDIS',
          });
          return {
            acquired: false,
            lockKey,
            lockType: 'REDIS',
            reason: 'LOCKED_BY_ANOTHER_WORKER',
          };
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn('REDIS_LOCK_ERROR', `Redis lock set failed: ${msg}. Falling back to MySQL.`, {
          lockKey,
        });
      }
    }

    // 2. Fallback: MySQL Named Advisory Lock
    try {
      const mysqlLockName = `pipe_${tenantId}_${runDate}`.slice(0, 64);
      const rows = (await prisma.$queryRawUnsafe(
        'SELECT GET_LOCK(?, 0) as lockResult',
        mysqlLockName
      )) as Array<{ lockResult?: number | bigint }>;
      const lockAcquired = rows && rows[0] && Number(rows[0].lockResult) === 1;

      if (lockAcquired) {
        logger.info('PIPELINE_LOCK_ACQUIRED', `Acquired MySQL advisory lock for ${lockKey}`, {
          tenantId,
          pipelineRunId: runId,
          runDate,
          lockKey,
          lockType: 'MYSQL',
        });
        return { acquired: true, lockKey, lockValue: mysqlLockName, lockType: 'MYSQL' };
      } else {
        logger.warn('PIPELINE_LOCK_REJECTED', `MySQL advisory lock already held for ${lockKey}`, {
          tenantId,
          pipelineRunId: runId,
          runDate,
          lockKey,
          lockType: 'MYSQL',
        });
        return {
          acquired: false,
          lockKey,
          lockType: 'MYSQL',
          reason: 'LOCKED_BY_ANOTHER_WORKER_MYSQL',
        };
      }
    } catch (mysqlErr: unknown) {
      const msg = mysqlErr instanceof Error ? mysqlErr.message : String(mysqlErr);
      logger.warn('MYSQL_LOCK_ERROR', `MySQL GET_LOCK failed: ${msg}. Falling back to memory lock.`, {
        lockKey,
      });
    }

    // 3. Fallback: Local Memory Lock
    const now = Date.now();
    const existing = memoryLocks.get(lockKey);
    if (existing && existing.expiresAt > now) {
      logger.warn('PIPELINE_LOCK_REJECTED', `Memory lock already held for ${lockKey}`, {
        tenantId,
        pipelineRunId: runId,
        runDate,
        lockKey,
        lockType: 'MEMORY',
      });
      return {
        acquired: false,
        lockKey,
        lockType: 'MEMORY',
        reason: 'LOCKED_BY_LOCAL_PROCESS',
      };
    }

    memoryLocks.set(lockKey, { token, expiresAt: now + ttlMs });
    logger.info('PIPELINE_LOCK_ACQUIRED', `Acquired local memory lock for ${lockKey}`, {
      tenantId,
      pipelineRunId: runId,
      runDate,
      lockKey,
      lockType: 'MEMORY',
    });
    return { acquired: true, lockKey, lockValue: token, lockType: 'MEMORY' };
  }

  /**
   * Step 22: Concurrency-Safe Lock Release
   * Uses Lua script to atomically delete only if token matches.
   */
  public async releaseLock(
    lockKey: string,
    lockValue: string,
    lockType: 'REDIS' | 'MYSQL' | 'MEMORY' = 'REDIS',
    tenantId?: string,
    pipelineRunId?: string,
    runDate?: string
  ): Promise<boolean> {
    let released = false;

    if (lockType === 'REDIS') {
      const redis = getRedisLockClient();
      if (redis && isRedisAvailable) {
        try {
          const luaReleaseScript = `
            if redis.call('get', KEYS[1]) == ARGV[1] then
              return redis.call('del', KEYS[1])
            else
              return 0
            end
          `;
          const res = await redis.eval(luaReleaseScript, 1, lockKey, lockValue);
          released = res === 1;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          logger.warn('REDIS_LOCK_RELEASE_ERROR', `Redis unlock error: ${msg}`, { lockKey });
        }
      }
    } else if (lockType === 'MYSQL') {
      try {
        const rows = (await prisma.$queryRawUnsafe(
          'SELECT RELEASE_LOCK(?) as releaseResult',
          lockValue
        )) as Array<{ releaseResult?: number | bigint }>;
        released = Boolean(rows && rows[0] && Number(rows[0].releaseResult) === 1);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn('MYSQL_LOCK_RELEASE_ERROR', `MySQL RELEASE_LOCK error: ${msg}`, { lockKey });
      }
    } else {
      const existing = memoryLocks.get(lockKey);
      if (existing && existing.token === lockValue) {
        memoryLocks.delete(lockKey);
        released = true;
      }
    }

    // Always clear memory lock mirror
    memoryLocks.delete(lockKey);

    logger.info('PIPELINE_LOCK_RELEASED', `Distributed lock released for ${lockKey}`, {
      tenantId,
      pipelineRunId,
      runDate,
      lockKey,
      lockType,
      released,
    });

    return released;
  }

  /**
   * Renews lock TTL while pipeline is running.
   */
  public async renewLock(
    lockKey: string,
    lockValue: string,
    ttlMs: number = DEFAULT_LOCK_TTL_MS
  ): Promise<boolean> {
    const redis = getRedisLockClient();
    if (redis && isRedisAvailable) {
      try {
        const luaRenewScript = `
          if redis.call('get', KEYS[1]) == ARGV[1] then
            return redis.call('pexpire', KEYS[1], ARGV[2])
          else
            return 0
          end
        `;
        const res = await redis.eval(luaRenewScript, 1, lockKey, lockValue, ttlMs);
        return res === 1;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn('REDIS_LOCK_RENEW_ERROR', `Failed to renew Redis lock: ${msg}`, { lockKey });
      }
    }

    const existing = memoryLocks.get(lockKey);
    if (existing && existing.token === lockValue) {
      existing.expiresAt = Date.now() + ttlMs;
      return true;
    }

    return false;
  }

  /**
   * Step 9: Heartbeat
   * Updates lastHeartbeatAt in database and extends lock TTL in Redis.
   */
  public async heartbeat(
    pipelineRunId: string,
    lockKey?: string,
    lockValue?: string,
    ttlMs: number = DEFAULT_LOCK_TTL_MS
  ): Promise<void> {
    const now = new Date();

    await prisma.dailyPipelineRun
      .update({
        where: { id: pipelineRunId },
        data: { lastHeartbeatAt: now },
      })
      .catch((err) => {
        logger.warn('PIPELINE_HEARTBEAT_DB_ERROR', `Could not update heartbeat for ${pipelineRunId}: ${err.message}`);
      });

    if (lockKey && lockValue) {
      await this.renewLock(lockKey, lockValue, ttlMs);
    }

    logger.debug('PIPELINE_HEARTBEAT', `Heartbeat emitted for run ${pipelineRunId}`, {
      pipelineRunId,
      timestamp: now.toISOString(),
    });
  }

  /**
   * Starts a background heartbeat timer that pulses every intervalMs.
   * Returns a cleanup function to stop the timer.
   */
  public startHeartbeatTimer(
    pipelineRunId: string,
    lockKey?: string,
    lockValue?: string,
    intervalMs: number = DEFAULT_HEARTBEAT_INTERVAL_MS,
    ttlMs: number = DEFAULT_LOCK_TTL_MS
  ): () => void {
    const timer = setInterval(() => {
      this.heartbeat(pipelineRunId, lockKey, lockValue, ttlMs).catch(() => null);
    }, intervalMs);

    if (typeof timer.unref === 'function') {
      timer.unref(); // Prevent blocking process exit
    }

    return () => clearInterval(timer);
  }

  /**
   * Step 10: Stuck / Stale Run Detection
   * Checks whether a run with status RUNNING has not sent heartbeats within threshold.
   */
  public async detectStaleRun(
    tenantId: string,
    runDate?: string,
    staleThresholdMinutes: number = DEFAULT_STALE_THRESHOLD_MINUTES
  ): Promise<{ isStale: boolean; run: DailyPipelineRun | null; reason?: string }> {
    const where: Prisma.DailyPipelineRunWhereInput = {
      tenantId,
      status: PipelineRunStatus.RUNNING,
    };
    if (runDate) {
      where.date = runDate;
    }

    const runningRun = await prisma.dailyPipelineRun.findFirst({
      where,
      orderBy: { startedAt: 'desc' },
    });

    if (!runningRun) {
      return { isStale: false, run: null };
    }

    const lastActivity = runningRun.lastHeartbeatAt || runningRun.startedAt;
    const elapsedMs = Date.now() - new Date(lastActivity).getTime();
    const elapsedMinutes = elapsedMs / (60 * 1000);

    if (elapsedMinutes >= staleThresholdMinutes) {
      logger.warn(
        'PIPELINE_STALE_DETECTED',
        `Stale run detected for tenant ${tenantId}. Run ${runningRun.id} has no heartbeat for ${elapsedMinutes.toFixed(1)}m.`,
        {
          tenantId,
          pipelineRunId: runningRun.id,
          runDate: runningRun.date,
          elapsedMinutes,
          staleThresholdMinutes,
        }
      );

      return {
        isStale: true,
        run: runningRun,
        reason: `No heartbeat received for ${elapsedMinutes.toFixed(1)} minutes (threshold: ${staleThresholdMinutes}m)`,
      };
    }

    return { isStale: false, run: runningRun };
  }

  /**
   * Step 11 & 12: Safe Crash Recovery
   * Recovers a stale run by marking it FAILED or resuming from checkpoints.
   */
  public async recoverStaleRun(
    pipelineRunId: string,
    action: 'FAIL' | 'RESUME' = 'FAIL',
    reason?: string
  ): Promise<{ recovered: boolean; status: PipelineRunStatus; message: string }> {
    logger.info('PIPELINE_RUN_RECOVERY_STARTED', `Initiating recovery for stale run ${pipelineRunId} (Action: ${action})`, {
      pipelineRunId,
      action,
      reason,
    });

    const run = await prisma.dailyPipelineRun.findUnique({
      where: { id: pipelineRunId },
    });

    if (!run) {
      return { recovered: false, status: PipelineRunStatus.FAILED, message: 'Run not found' };
    }

    if (run.status !== PipelineRunStatus.RUNNING) {
      return {
        recovered: true,
        status: run.status as PipelineRunStatus,
        message: `Run is not running (Current: ${run.status}). No recovery needed.`,
      };
    }

    if (action === 'FAIL') {
      const errorMsg = reason || 'Stale run recovered: previous worker crashed or ceased heartbeats.';
      await prisma.dailyPipelineRun.update({
        where: { id: pipelineRunId },
        data: {
          status: PipelineRunStatus.FAILED,
          error: errorMsg,
          completedAt: new Date(),
        },
      });

      // Clear any remaining locks
      const lockKey = this.getLockKey(run.tenantId, run.date);
      memoryLocks.delete(lockKey);
      const redis = getRedisLockClient();
      if (redis && isRedisAvailable) {
        await redis.del(lockKey).catch(() => null);
      }

      logger.info('PIPELINE_RUN_FAILED', `Stale run ${pipelineRunId} safely marked FAILED`, {
        pipelineRunId,
        tenantId: run.tenantId,
        runDate: run.date,
      });

      return {
        recovered: true,
        status: PipelineRunStatus.FAILED,
        message: errorMsg,
      };
    }

    return {
      recovered: true,
      status: PipelineRunStatus.RUNNING,
      message: 'Run marked for resume from last checkpoint.',
    };
  }

  /**
   * Step 2 & 13: Create or Validate Pipeline Run Record
   * Enforces event idempotency and tenant uniqueness.
   */
  public async createOrGetRun(params: {
    tenantId: string;
    runDate: string;
    target: number;
    userId?: number;
    campaignId?: string;
    eventId?: string;
    force?: boolean;
    dryRun?: boolean;
    testMode?: boolean;
    pipelineRunId?: string;
  }): Promise<{
    run: DailyPipelineRun;
    context: PipelineContext;
    isExisting: boolean;
    alreadyCompleted: boolean;
  }> {
    const tenantId = this.validateTenant(params.tenantId);
    const runDate = params.runDate;

    // Step 13: Event Idempotency Check
    if (params.eventId) {
      const existingByEvent = await prisma.dailyPipelineRun.findFirst({
        where: {
          tenantId,
          date: runDate,
          metadata: {
            path: '$.eventId',
            equals: params.eventId,
          },
        },
      });

      if (existingByEvent) {
        logger.info(
          'PIPELINE_EVENT_DUPLICATE',
          `Duplicate event ${params.eventId} received for tenant ${tenantId}. Returning existing run.`,
          {
            tenantId,
            pipelineRunId: existingByEvent.id,
            eventId: params.eventId,
          }
        );

        return {
          run: existingByEvent,
          context: {
            pipelineRunId: existingByEvent.id,
            tenantId: existingByEvent.tenantId,
            runDate: existingByEvent.date,
            target: existingByEvent.target,
            userId: existingByEvent.userId || undefined,
            campaignId: existingByEvent.campaignId || undefined,
            dryRun: params.dryRun,
            testMode: params.testMode,
            startedAt: existingByEvent.startedAt.toISOString(),
          },
          isExisting: true,
          alreadyCompleted:
            existingByEvent.status === PipelineRunStatus.COMPLETED ||
            existingByEvent.status === PipelineRunStatus.PARTIAL,
        };
      }
    }

    // Check if an existing run is already COMPLETED or PARTIAL today
    const existingRun = await prisma.dailyPipelineRun.findFirst({
      where: { tenantId, date: runDate },
      orderBy: { createdAt: 'desc' },
    });

    if (
      existingRun &&
      (existingRun.status === PipelineRunStatus.COMPLETED ||
        existingRun.status === PipelineRunStatus.PARTIAL) &&
      !params.force
    ) {
      return {
        run: existingRun,
        context: {
          pipelineRunId: existingRun.id,
          tenantId: existingRun.tenantId,
          runDate: existingRun.date,
          target: existingRun.target,
          userId: existingRun.userId || undefined,
          campaignId: existingRun.campaignId || undefined,
          dryRun: params.dryRun,
          testMode: params.testMode,
          startedAt: existingRun.startedAt.toISOString(),
        },
        isExisting: true,
        alreadyCompleted: true,
      };
    }

    // Step 3: Generate Unique Run ID
    const pipelineRunId =
      params.pipelineRunId || (await this.generatePipelineRunId(tenantId, runDate));

    // Create DB Record
    const now = new Date();
    const runRecord = await prisma.dailyPipelineRun.upsert({
      where: { id: pipelineRunId },
      update: {
        status: PipelineRunStatus.RUNNING,
        currentStage: PipelineStage.START,
        target: params.target,
        lastHeartbeatAt: now,
        campaignId: params.campaignId,
      },
      create: {
        id: pipelineRunId,
        tenantId,
        userId: params.userId || 1,
        date: runDate,
        status: PipelineRunStatus.PENDING,
        currentStage: PipelineStage.START,
        target: params.target,
        campaignId: params.campaignId,
        startedAt: now,
        lastHeartbeatAt: now,
        checkpoints: [],
        metadata: {
          eventId: params.eventId,
          dryRun: params.dryRun ?? false,
          testMode: params.testMode ?? false,
        } as Prisma.InputJsonValue,
      },
    });

    logger.info('PIPELINE_RUN_CREATED', `Pipeline run created: ${pipelineRunId}`, {
      tenantId,
      pipelineRunId,
      runDate,
      target: params.target,
      dryRun: params.dryRun,
    });

    const context: PipelineContext = {
      pipelineRunId,
      tenantId,
      runDate,
      target: params.target,
      userId: params.userId || 1,
      campaignId: params.campaignId,
      dryRun: Boolean(params.dryRun),
      testMode: Boolean(params.testMode),
      lockKey: this.getLockKey(tenantId, runDate),
      startedAt: now.toISOString(),
    };

    return {
      run: runRecord,
      context,
      isExisting: false,
      alreadyCompleted: false,
    };
  }

  /**
   * Transitions run status to RUNNING
   */
  public async markRunning(pipelineRunId: string): Promise<DailyPipelineRun> {
    const now = new Date();
    const updated = await prisma.dailyPipelineRun.update({
      where: { id: pipelineRunId },
      data: {
        status: PipelineRunStatus.RUNNING,
        currentStage: PipelineStage.START,
        lastHeartbeatAt: now,
      },
    });

    logger.info('PIPELINE_RUN_STARTED', `Pipeline run ${pipelineRunId} is now RUNNING`, {
      pipelineRunId,
      tenantId: updated.tenantId,
      runDate: updated.date,
    });

    return updated;
  }

  /**
   * Step 18: Prepares and validates context for handoff to P5.3
   */
  public buildPipelineContext(
    run: {
      id: string;
      tenantId: string;
      date: string;
      target?: number;
      userId?: number | null;
      campaignId?: string | null;
      startedAt?: Date | null;
    },
    options: PipelineExecutionOptions
  ): PipelineContext {
    return {
      pipelineRunId: run.id,
      tenantId: run.tenantId,
      runDate: run.date,
      target: run.target || options.dailyLeadTarget || DEFAULT_DAILY_LEAD_TARGET,
      userId: run.userId || options.userId || 1,
      campaignId: run.campaignId || options.campaignId,
      dryRun: Boolean(options.dryRun),
      testMode: Boolean(options.testMode),
      lockKey: this.getLockKey(run.tenantId, run.date),
      startedAt: run.startedAt ? run.startedAt.toISOString() : new Date().toISOString(),
    };
  }
}

export const pipelineRunService = new PipelineRunService();
