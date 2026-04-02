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
    const status = await getRedisConnection().ping();
    return status === 'PONG';
  } catch (err) {
    console.error('[Redis] 💓 Health check failed:', err);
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
  force = false
): Promise<string | null> {
  try {
    const queue = getAnalysisQueue();

    const job = await queue.add(
      'analyze',
      { businessId, force },
      {
        jobId: `analyze-${businessId}`, // Prevents duplicate pending jobs
      }
    );

    console.log(`[Queue] ✅ Enqueued job ${job.id} for business ${businessId}`);
    return job.id ?? null;
  } catch (err) {
    console.error('[Queue] ❌ Failed to enqueue business', businessId, err);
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
      const { businessId, force } = job.data as {
        businessId: number;
        force: boolean;
      };

      console.log(`[Worker] 🚀 Processing Job ${job.id} for business ${businessId}`);

      const result = await runFullAnalysis(businessId, force);

      if (!result) {
        throw new Error(`Business ${businessId} not found or analysis failed`);
      }

      return result;
    },
    {
      connection: createRedisConnection(), // fresh connection — THIS was the bug
      concurrency,
    }
  );

  workerInstance.on('completed', (job) => {
    console.log(`[Worker] ✅ Job ${job.id} completed successfully`);
  });

  workerInstance.on('failed', (job, err) => {
    console.error(`[Worker] ❌ Job ${job?.id} failed:`, err.message);
  });

  workerInstance.on('error', (err) => {
    console.error('[Worker] 🚨 Internal Error:', err);
  });

  return workerInstance;
}

// ---------------------------------------------------------
// Graceful Shutdown
// ---------------------------------------------------------

export async function shutdownQueue(): Promise<void> {
  console.log('[Shutdown] 🛑 Closing BullMQ connections...');

  if (workerInstance) {
    await workerInstance.close();
    workerInstance = null;
  }

  if (analysisQueue) {
    await analysisQueue.close();
    analysisQueue = null;
  }

  if (healthCheckConnection) {
    healthCheckConnection.disconnect();
    healthCheckConnection = null;
  }

  console.log('[Shutdown] ✅ All connections closed');
}