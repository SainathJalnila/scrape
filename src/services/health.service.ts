import { prisma } from '@/lib/prisma';
import { checkRedisHealth, getAnalysisQueue } from './analysis-queue.service';
import { logger } from '@/lib/logger';

export type HealthStatus = 'Healthy' | 'Degraded' | 'Unavailable';

export interface ComponentHealth {
  status: HealthStatus;
  latencyMs: number;
  message?: string;
  details?: Record<string, unknown>;
}

export interface QueueJobCounts {
  active: number;
  waiting: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface SystemHealthReport {
  status: HealthStatus;
  timestamp: string;
  components: {
    database: ComponentHealth;
    redis: ComponentHealth;
    workers: ComponentHealth;
    queues: ComponentHealth;
  };
  metrics: {
    queueCounts?: QueueJobCounts;
    activeExtractionJobs?: number;
    failedExtractionJobs?: number;
  };
}

export async function checkSystemHealth(): Promise<SystemHealthReport> {
  const timestamp = new Date().toISOString();

  // 1. Database Check
  let dbHealth: ComponentHealth = { status: 'Unavailable', latencyMs: 0 };
  const dbStart = Date.now();
  try {
    const rawResult = await Promise.race([
      prisma.$queryRaw`SELECT 1 as ok`,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Database health check timeout (3000ms)')), 3000)
      ),
    ]);
    const latency = Date.now() - dbStart;
    dbHealth = {
      status: latency > 500 ? 'Degraded' : 'Healthy',
      latencyMs: latency,
      message: latency > 500 ? 'High database latency observed' : 'Database responding normally',
      details: { queryResult: Array.isArray(rawResult) ? 'ok' : 'unexpected' },
    };
  } catch (err: unknown) {
    dbHealth = {
      status: 'Unavailable',
      latencyMs: Date.now() - dbStart,
      message: err instanceof Error ? err.message : 'Database connection error',
    };
  }

  // 2. Redis Check
  let redisHealth: ComponentHealth = { status: 'Unavailable', latencyMs: 0 };
  const redisStart = Date.now();
  try {
    const isRedisOk = await checkRedisHealth();
    const latency = Date.now() - redisStart;
    redisHealth = {
      status: isRedisOk ? (latency > 300 ? 'Degraded' : 'Healthy') : 'Unavailable',
      latencyMs: latency,
      message: isRedisOk ? 'Redis responding to PING' : 'Redis PING failed',
    };
  } catch (err: unknown) {
    redisHealth = {
      status: 'Unavailable',
      latencyMs: Date.now() - redisStart,
      message: err instanceof Error ? err.message : 'Redis unreachable',
    };
  }

  // 3. Queue Check & Counts
  let queueHealth: ComponentHealth = { status: 'Unavailable', latencyMs: 0 };
  let jobCounts: QueueJobCounts | undefined = undefined;
  const queueStart = Date.now();
  try {
    const queue = getAnalysisQueue();
    const rawCounts = await Promise.race([
      queue.getJobCounts(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Queue counts check timeout (3000ms)')), 3000)
      ),
    ]);
    const latency = Date.now() - queueStart;
    jobCounts = {
      active: rawCounts.active ?? 0,
      waiting: rawCounts.waiting ?? 0,
      completed: rawCounts.completed ?? 0,
      failed: rawCounts.failed ?? 0,
      delayed: rawCounts.delayed ?? 0,
    };

    const isBacklogged = jobCounts.waiting > 100;
    const highFailures = jobCounts.failed > 20;

    queueHealth = {
      status: isBacklogged || highFailures ? 'Degraded' : 'Healthy',
      latencyMs: latency,
      message: isBacklogged
        ? `Queue backlog high (${jobCounts.waiting} waiting)`
        : 'Queue operational',
      details: { ...jobCounts },
    };
  } catch (err: unknown) {
    queueHealth = {
      status: 'Unavailable',
      latencyMs: Date.now() - queueStart,
      message: err instanceof Error ? err.message : 'Analysis queue unreachable',
    };
  }

  // 4. Workers Check
  let workerHealth: ComponentHealth = {
    status: 'Healthy',
    latencyMs: 0,
    message: 'Worker subsystem initialized (concurrency: 3)',
    details: { concurrency: 3 },
  };
  if (redisHealth.status === 'Unavailable' || queueHealth.status === 'Unavailable') {
    workerHealth = {
      status: 'Unavailable',
      latencyMs: 0,
      message: 'Worker paused due to Redis/Queue connection unavailability',
    };
  }

  // 5. Query active/failed extraction jobs in database
  let activeExtractions = 0;
  let failedExtractions = 0;
  try {
    const [running, failed] = await Promise.all([
      prisma.scrapeJob.count({ where: { status: 'running' } }),
      prisma.scrapeJob.count({ where: { status: 'failed' } }),
    ]);
    activeExtractions = running;
    failedExtractions = failed;
  } catch {
    // Non-blocking for health check
  }

  // Determine overall status
  let overallStatus: HealthStatus = 'Healthy';
  if (dbHealth.status === 'Unavailable' || redisHealth.status === 'Unavailable') {
    overallStatus = 'Unavailable';
  } else if (
    dbHealth.status === 'Degraded' ||
    redisHealth.status === 'Degraded' ||
    queueHealth.status === 'Degraded' ||
    workerHealth.status === 'Degraded'
  ) {
    overallStatus = 'Degraded';
  }

  const report: SystemHealthReport = {
    status: overallStatus,
    timestamp,
    components: {
      database: dbHealth,
      redis: redisHealth,
      workers: workerHealth,
      queues: queueHealth,
    },
    metrics: {
      queueCounts: jobCounts,
      activeExtractionJobs: activeExtractions,
      failedExtractionJobs: failedExtractions,
    },
  };

  logger.debug('SYSTEM_HEALTH_CHECK', `System health evaluated as ${overallStatus}`, {
    overallStatus,
    dbLatency: dbHealth.latencyMs,
    redisLatency: redisHealth.latencyMs,
  });

  return report;
}
