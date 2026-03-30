import { Queue, Worker, Job } from 'bullmq';
import IORedis, { RedisOptions } from 'ioredis';
import { runFullAnalysis } from './business-analyzer.service';
import { prisma } from '@/lib/prisma';

/**
 * REDIS CONFIGURATION FOR PRODUCTION (BullMQ + Redis Cloud)
 * 
 * Redis Cloud requires TLS (rediss://). BullMQ requires strict Redis settings
 * like maxRetriesPerRequest = null to handle job scheduling correctly.
 */

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_NAME = 'business-analysis';

// Singleton instances to prevent memory leaks and connection limit issues
let redisConnection: IORedis | null = null;
let analysisQueue: Queue | null = null;
let workerInstance: Worker | null = null;

/**
 * Generates the Redis configuration object.
 * Support for both URL-based and object-based config is handled by IORedis.
 */
function getRedisConfig(): RedisOptions {
  const isCloud = REDIS_URL.startsWith('rediss://');

  const config: RedisOptions = {
    // BullMQ mandatory settings
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    
    // Stability settings
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    reconnectOnError(err) {
      const targetError = 'READONLY';
      if (err.message.includes(targetError)) {
        return true;
      }
      return false;
    },
    // TLS Configuration for Redis Cloud
    ...(isCloud && {
      tls: {
        rejectUnauthorized: false, // Necessary for most cloud providers unless you provide a CA
      },
    }),
  };

  return config;
}

/**
 * Lazy-initialized singleton connection to Redis.
 */
export function getRedisConnection(): IORedis {
  if (!redisConnection) {
    try {
      console.log(`[Redis] 🔌 Connecting to Redis...`);
      
      // IORedis handles both URL string or options object
      redisConnection = new IORedis(REDIS_URL, getRedisConfig());

      redisConnection.on('connect', () => {
        console.log('[Redis] ✅ Connected successfully');
      });

      redisConnection.on('error', (err) => {
        console.error('[Redis] ❌ Error:', err.message);
        if (err.message.includes('ERR_SSL_WRONG_VERSION_NUMBER')) {
          console.error('[Redis] 💡 SSL Version Error: Ensure your REDIS_URL uses "rediss://" for TLS or check your port.');
        }
      });

      redisConnection.on('ready', () => {
        console.log('[Redis] 🚀 Connection is ready for BullMQ');
      });

    } catch (error) {
      console.error('[Redis] 💥 Critical connection failure:', error);
      throw error;
    }
  }

  return redisConnection;
}

/**
 * Health check to verify Redis connectivity at runtime.
 */
export async function checkRedisHealth(): Promise<boolean> {
  const conn = getRedisConnection();
  try {
    const status = await conn.ping();
    return status === 'PONG';
  } catch (err) {
    console.error('[Redis] 💓 Health check failed:', err);
    return false;
  }
}

// ---------------------------------------------------------
// Queue Setup
// ---------------------------------------------------------

export function getAnalysisQueue(): Queue {
  if (!analysisQueue) {
    analysisQueue = new Queue(QUEUE_NAME, {
      connection: getRedisConnection(),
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
        jobId: `analyze-${businessId}`, // Prevent duplicate pending jobs for the same business
      }
    );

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
      ...(force ? {} : { lastAnalyzedAt: null }) // 🔥 Only analyze "remaining" (un-analyzed) unless forced
    },
    select: { id: true },
  });

  let count = 0;
  for (const b of businesses) {
    const queued = await enqueueAnalysis(b.id, force);
    if (queued) count++;
  }

  return count;
}


// ---------------------------------------------------------
// Worker Setup
// ---------------------------------------------------------

export function startAnalysisWorker(concurrency = 3): Worker {
  if (workerInstance) return workerInstance;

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
      connection: getRedisConnection(),
      concurrency,
    }
  );

  // Lifecycle Logging
  workerInstance.on('completed', (job) => {
    console.log(`[Worker] ✅ Job ${job.id} completed successfully`);
  });

  workerInstance.on('failed', (job, err) => {
    console.error(`[Worker] ❌ Job ${job?.id} failed:`, err.message);
  });

  workerInstance.on('error', (err) => {
    console.error('[Worker] 🚨 Internal Error:', err);
  });

  console.log(`[Worker] 👷 Started with concurrency: ${concurrency}`);

  return workerInstance;
}