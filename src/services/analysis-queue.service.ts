import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { runFullAnalysis } from './business-analyzer.service';
import { prisma } from '@/lib/prisma';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_NAME = 'business-analysis';

// Lazy connection — only created when queue/worker is first used
let connection: IORedis | null = null;
let analysisQueue: Queue | null = null;

function getConnection(): IORedis {
  if (!connection) {
    connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
  }
  return connection;
}

export function getAnalysisQueue(): Queue {
  if (!analysisQueue) {
    analysisQueue = new Queue(QUEUE_NAME, {
      connection: getConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return analysisQueue;
}

export async function enqueueAnalysis(
  businessId: number,
  force = false
): Promise<string | null> {
  try {
    const queue = getAnalysisQueue();
    const job = await queue.add(
      'analyze',
      { businessId, force },
      { jobId: `analyze-${businessId}` }
    );
    return job.id ?? null;
  } catch (err) {
    console.error('[Queue] Failed to enqueue business', businessId, err);
    return null;
  }
}

export async function enqueueBatchAnalysis(
  userId: number,
  force = false
): Promise<number> {
  const businesses = await prisma.business.findMany({
    where: { userId },
    select: { id: true },
  });

  let count = 0;
  for (const b of businesses) {
    const queued = await enqueueAnalysis(b.id, force);
    if (queued) count++;
  }
  return count;
}

// ------------------------------------------------------------------
// Worker — call this in a separate long-running process or edge worker
// ------------------------------------------------------------------
let workerInstance: Worker | null = null;

export function startAnalysisWorker(concurrency = 3): Worker {
  if (workerInstance) return workerInstance;

  workerInstance = new Worker(
    QUEUE_NAME,
    async (job: Job) => {
      const { businessId, force } = job.data as {
        businessId: number;
        force: boolean;
      };
      console.log(`[Worker] Analyzing business ${businessId}`);
      const result = await runFullAnalysis(businessId, force);
      if (!result) throw new Error(`Business ${businessId} not found`);
      return result;
    },
    {
      connection: getConnection(),
      concurrency,
    }
  );

  workerInstance.on('completed', (job) => {
    console.log(`[Worker] ✅ Job ${job.id} completed`);
  });

  workerInstance.on('failed', (job, err) => {
    console.error(`[Worker] ❌ Job ${job?.id} failed`, err.message);
  });

  return workerInstance;
}
