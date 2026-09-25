import { Queue, Worker, Job } from 'bullmq';
import IORedis, { RedisOptions } from 'ioredis';
import { runFullAnalysis } from './business-analyzer.service';
import { prisma } from '@/lib/prisma';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_NAME = 'business-analysis';

// Singleton instances
let analysisQueue: Queue | null = null;
let workerInstance: Worker | null = null;
let healthCheckConnection: IORedis | null = null;

// ---------------------------------------------------------
// Redis Connection Factory
// Creates a FRESH connection every time — required by BullMQ
// so that internal duplicate() calls inherit TLS config correctly
// ---------------------------------------------------------

function createRedisConnection(): IORedis {
  const isCloud = REDIS_URL.startsWith('rediss://');

  const options: RedisOptions = {
    maxRetriesPerRequest: null,   // BullMQ mandatory
    enableReadyCheck: false,      // BullMQ mandatory
    connectTimeout: 10000,        // 10s connection timeout
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    reconnectOnError(err) {
      if (err.message.includes('READONLY')) return true;
      return false;
    },
    ...(isCloud && {
      tls: {
        rejectUnauthorized: false, // Required for Redis Cloud TLS cert
      },
    }),
  };

  const conn = new IORedis(REDIS_URL, options);

  conn.on('connect', () => console.log('[Redis] ✅ Connected'));
  conn.on('ready', () => console.log('[Redis] 🚀 Ready'));
  conn.on('reconnecting', (delay: number) => console.log(`[Redis] 🔄 Reconnecting in ${delay}ms...`));
  conn.on('close', () => console.log('[Redis] 🔌 Connection closed'));
  conn.on('error', (err) => console.error('[Redis] ❌ Error:', err.message));

  return conn;
}

// ---------------------------------------------------------
// Health Check
// Uses its own singleton connection (not shared with BullMQ)
// ---------------------------------------------------------

export function getRedisConnection(): IORedis {
  if (!healthCheckConnection) {
    console.log('[Redis] 🔌 Creating health-check connection...');
    healthCheckConnection = createRedisConnection();
  }
  return healthCheckConnection;
}

export async function checkRedisHealth(): Promise<boolean> {
  try {
    const conn = getRedisConnection();
    const pong = await Promise.race([
      conn.ping(),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error('Redis ping timeout (5000ms)')), 5000)
      ),
    ]);
    return pong === 'PONG';
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Redis] 💓 Health check failed:', message);
    return false;
  }
}

// ---------------------------------------------------------
// Queue
// Gets its own fresh Redis connection
// ---------------------------------------------------------

export function getAnalysisQueue(): Queue {
  if (!analysisQueue) {
    console.log('[Queue] 📦 Initializing analysis queue...');
    analysisQueue = new Queue(QUEUE_NAME, {
      connection: createRedisConnection(), // fresh connection
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });

    analysisQueue.on('error', (err) => {
      console.error('[Queue] ❌ Queue error:', err.message);
    });
  }

  return analysisQueue;
}

// ---------------------------------------------------------
// Job Operations
// ---------------------------------------------------------

export async function enqueueAnalysis(
  businessId: number,
  force = false,
  campaignId?: number
): Promise<string | null> {
  const timeoutMs = 8000;
  try {
    const enqueuePromise = (async () => {
      const queue = getAnalysisQueue();
      const jobId = `analyze-${businessId}`;

      // Check for existing job to prevent duplicate pending execution
      try {
        const existingJob = await queue.getJob(jobId);
        if (existingJob) {
          const state = await existingJob.getState();
          if (state === 'active' || state === 'waiting' || state === 'delayed') {
            console.log(`[Queue] ℹ️ Job ${jobId} is already pending (state: ${state}). Skipping duplicate enqueue.`);
            return existingJob.id ?? null;
          }
          // If completed or failed, remove old job so fresh execution can proceed
          await existingJob.remove().catch(() => {});
        }
      } catch (checkErr) {
        const msg = checkErr instanceof Error ? checkErr.message : String(checkErr);
        console.warn(`[Queue] ⚠️ Could not inspect existing job ${jobId}:`, msg);
      }

      const job = await queue.add(
        'analyze',
        { businessId, force, campaignId },
        {
          jobId,
        }
      );

      console.log(`[Queue] ✅ Enqueued job ${job.id} for business ${businessId}${campaignId ? ` (campaign: ${campaignId})` : ''}`);
      return job.id ?? null;
    })();

    return await Promise.race([
      enqueuePromise,
      new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error('Enqueue operation timed out')), timeoutMs)
      ),
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Queue] ❌ Failed to enqueue business', businessId, msg);
    return null;
  }
}

export async function enqueueBatchAnalysis(
  userId: number,
  force = false
): Promise<number> {
  const businesses = await prisma.business.findMany({
    where: {
      userId,
      ...(force ? {} : { lastAnalyzedAt: null }), // Only un-analyzed unless forced
    },
    select: { id: true },
  });

  let count = 0;
  for (const b of businesses) {
    const queued = await enqueueAnalysis(b.id, force);
    if (queued) count++;
  }

  console.log(`[Queue] 📊 Enqueued ${count}/${businesses.length} businesses for user ${userId}`);
  return count;
}

// ---------------------------------------------------------
// Worker
// Gets its own fresh Redis connection
// ---------------------------------------------------------

export function startAnalysisWorker(concurrency = 3): Worker {
  if (workerInstance) return workerInstance;

  console.log(`[Worker] 👷 Starting worker with concurrency: ${concurrency}`);

  workerInstance = new Worker(
    QUEUE_NAME,
    async (job: Job) => {
      const { businessId, force, campaignId } = job.data as {
        businessId: number;
        force: boolean;
        campaignId?: number;
      };

      const start = Date.now();
      console.log(`[Worker] 🚀 Processing Job ${job.id} (Attempt ${job.attemptsMade + 1}/${job.opts.attempts || 3}) for business ${businessId}`);

      try {
        const timeoutMs = 120000; // 2-minute maximum execution timeout per job
        const result = await Promise.race([
          runFullAnalysis(businessId, force),
          new Promise<null>((_, reject) =>
            setTimeout(() => reject(new Error(`Analysis job timed out after ${timeoutMs}ms`)), timeoutMs)
          ),
        ]);

        if (!result) {
          console.warn(`[Worker] ⚠️ Business ${businessId} not found in database. Skipping without failing/retrying.`);
          return { skipped: true, reason: 'business_not_found', businessId };
        }

        const duration = Date.now() - start;
        console.log(`[Worker] ✨ Analysis finished for business ${businessId} in ${duration}ms`);
        return result;
      } catch (err) {
        const duration = Date.now() - start;
        const errObj = err instanceof Error ? err : new Error(String(err));
        console.error(`[Worker] 💥 Error in runFullAnalysis for business ${businessId} after ${duration}ms:`, {
          jobId: job.id,
          queue: QUEUE_NAME,
          businessId,
          campaignId: campaignId ?? null,
          errorType: errObj.name || 'Error',
          errorMessage: errObj.message,
          attempt: job.attemptsMade + 1,
        });
        throw err;
      }
    },
    {
      connection: createRedisConnection(),
      concurrency,
    }
  );

  workerInstance.on('completed', (job: Job) => {
    const duration = job.processedOn ? Date.now() - job.processedOn : undefined;
    console.log(`[Worker] ✅ Job ${job.id} (Business #${job.data?.businessId}) completed successfully (${duration ? `${duration}ms` : 'done'})`);
  });

  workerInstance.on('failed', (job: Job | undefined, err: Error) => {
    const duration = job?.processedOn ? Date.now() - job.processedOn : undefined;
    console.error('[Worker] ❌ Job execution failed:', {
      jobId: job?.id,
      queue: QUEUE_NAME,
      jobType: job?.name,
      businessId: job?.data?.businessId,
      campaignId: job?.data?.campaignId ?? null,
      errorType: err?.name || 'Error',
      errorMessage: err?.message,
      durationMs: duration,
      attemptNumber: (job?.attemptsMade ?? 0) + 1,
      maxAttempts: job?.opts?.attempts ?? 3,
    });
  });

  workerInstance.on('error', (err: Error) => {
    console.error('[Worker] 🚨 Internal Worker Error:', {
      errorType: err?.name || 'Error',
      errorMessage: err?.message,
    });
  });

  return workerInstance;
}

// ---------------------------------------------------------
// Graceful Shutdown
// ---------------------------------------------------------

export async function shutdownQueue(): Promise<void> {
  console.log('[Shutdown] 🛑 Closing BullMQ connections and browser pool...');

  if (workerInstance) {
    try {
      await workerInstance.close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Shutdown] Worker close error:', msg);
    }
    workerInstance = null;
  }

  if (analysisQueue) {
    try {
      await analysisQueue.close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Shutdown] Queue close error:', msg);
    }
    analysisQueue = null;
  }

  if (healthCheckConnection) {
    try {
      healthCheckConnection.disconnect();
    } catch {}
    healthCheckConnection = null;
  }

  try {
    const { closeBrowserPool } = await import('./playwright-analyzer.service');
    await closeBrowserPool();
  } catch {}

  console.log('[Shutdown] ✅ All connections closed');
}