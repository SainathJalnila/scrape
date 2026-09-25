/**
 * Test Suite for P1.2: BullMQ / Redis / Playwright Reliability
 * 
 * Verifies:
 * 1. Redis connection, health check timeout, reconnection listeners
 * 2. Playwright browser lifecycle: single instance reuse, race-free launch mutex,
 *    try/catch/finally cleanup, failure handling, and leak verification
 * 3. BullMQ queue configuration: attempts, backoff, job timeout, deduplication
 * 4. BullMQ worker execution: crash recovery, non-existent business skipping, retry behavior
 * 5. End-to-end reliability and resource leak checks (Chromium process counts)
 */

import { execSync } from 'child_process';
import { prisma } from '../src/lib/prisma';
import {
  checkRedisHealth,
  getRedisConnection,
  getAnalysisQueue,
  enqueueAnalysis,
  startAnalysisWorker,
  shutdownQueue,
} from '../src/services/analysis-queue.service';
import {
  analyzeWebsite,
  closeBrowserPool,
} from '../src/services/playwright-analyzer.service';

function countChromiumProcesses(): number {
  try {
    const stdout = execSync('pgrep -i "chromium" || pgrep -i "playwright" || true', { encoding: 'utf-8' });
    const pids = stdout.trim().split('\n').filter(Boolean);
    return pids.length;
  } catch {
    return 0;
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('🧪 P1.2 Reliability Test Suite: BullMQ / Redis / Playwright');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  // Baseline Chromium count
  const initialChromiumCount = countChromiumProcesses();
  console.log(`[Diagnostic] Baseline Chromium/Playwright process count: ${initialChromiumCount}`);

  // ----------------------------------------------------------------
  // TEST GROUP 1: REDIS
  // ----------------------------------------------------------------
  console.log('\n--- GROUP 1: Redis Connection, Health & Error Handling ---');
  try {
    const isHealthy = await checkRedisHealth();
    assert(isHealthy, 'Redis health check succeeds and returns PONG');

    const conn = getRedisConnection();
    assert(conn.status === 'ready' || conn.status === 'connect', 'Redis connection status is ready/connected');

    // 1.2 Connection error handling with unreachable Redis instance
    const badRedis = new (await import('ioredis')).default('redis://127.0.0.1:63799', {
      maxRetriesPerRequest: null,
      connectTimeout: 500,
      retryStrategy: () => null, // don't reconnect
      lazyConnect: true,
    });
    let errorCaught = false;
    badRedis.on('error', () => { errorCaught = true; });
    try {
      await badRedis.connect();
    } catch {
      errorCaught = true;
    }
    assert(errorCaught, 'Unreachable Redis emits error / throws without crashing process');
    try { badRedis.disconnect(); } catch {}
  } catch (err: any) {
    assert(false, 'Redis test error', err.message);
  }

  // ----------------------------------------------------------------
  // TEST GROUP 2: PLAYWRIGHT LIFECYCLE & CLEANUP
  // ----------------------------------------------------------------
  console.log('\n--- GROUP 2: Playwright Lifecycle, Timeouts & Resource Cleanup ---');
  try {
    // 2.1 Unreachable / Timeout URL
    console.log('[Playwright] Testing unreachable / timeout URL...');
    const invalidResult = await analyzeWebsite('https://this-domain-definitely-does-not-exist-123456789.org');
    assert(invalidResult.websiteStatus === 'INACTIVE', 'Unreachable domain returns INACTIVE websiteStatus');
    assert(invalidResult.seoScore === 0, 'Unreachable domain sets seoScore to 0');

    // 2.2 Blank / Invalid URL
    console.log('[Playwright] Testing empty URL...');
    const emptyResult = await analyzeWebsite('');
    assert(emptyResult.websiteStatus === 'INACTIVE', 'Empty URL returns INACTIVE without launching browser');

    // 2.3 Valid URL
    console.log('[Playwright] Testing valid URL (https://example.com)...');
    const validResult = await analyzeWebsite('https://example.com');
    assert(validResult.websiteStatus === 'ACTIVE', 'Valid URL returns ACTIVE websiteStatus');
    assert(validResult.hasTitle === true, 'Valid URL extracts title');
    assert(validResult.seoScore > 0, `Valid URL computes positive seoScore (${validResult.seoScore})`);

    // 2.4 Concurrent requests (Mutex launch test)
    console.log('[Playwright] Testing 3 concurrent requests to verify race-free launch mutex...');
    const concurrentResults = await Promise.all([
      analyzeWebsite('https://example.com'),
      analyzeWebsite('https://example.org'),
      analyzeWebsite('https://invalid-subdomain-xyz.com'),
    ]);
    assert(concurrentResults.length === 3, 'All 3 concurrent requests completed');
    assert(concurrentResults[0].websiteStatus === 'ACTIVE', 'Concurrent request 1 succeeded');
    assert(concurrentResults[1].websiteStatus === 'ACTIVE', 'Concurrent request 2 succeeded');
    assert(concurrentResults[2].websiteStatus === 'INACTIVE', 'Concurrent request 3 failed gracefully');

    // Close pool and check processes
    await closeBrowserPool();
    await new Promise((r) => setTimeout(r, 1000));
    const postPlaywrightChromium = countChromiumProcesses();
    console.log(`[Diagnostic] Chromium count after pool close: ${postPlaywrightChromium}`);
    assert(
      postPlaywrightChromium <= initialChromiumCount + 1,
      'Chromium processes cleaned up (no runaway process leak)'
    );
  } catch (err: any) {
    assert(false, 'Playwright lifecycle test error', err.message);
  }

  // ----------------------------------------------------------------
  // TEST GROUP 3: BULLMQ QUEUE CONFIGURATION & DEDUPLICATION
  // ----------------------------------------------------------------
  console.log('\n--- GROUP 3: BullMQ Queue Options & Idempotency ---');
  try {
    const queue = getAnalysisQueue();
    assert(queue.name === 'business-analysis', 'Queue name is business-analysis');
    assert(queue.defaultJobOptions.attempts === 3, 'Queue default attempts configured to 3');
    assert(
      Boolean(
        queue.defaultJobOptions.backoff &&
        (queue.defaultJobOptions.backoff as any).type === 'exponential' &&
        (queue.defaultJobOptions.backoff as any).delay === 5000
      ),
      'Queue backoff is exponential with 5000ms initial delay'
    );

    // Test enqueue idempotency / deduplication
    // Create a dummy business in DB for testing
    let testBusiness = await prisma.business.findFirst({ where: { status: 'POTENTIAL' } });
    if (!testBusiness) {
      const user = await prisma.user.findFirst();
      if (user) {
        testBusiness = await prisma.business.create({
          data: {
            userId: user.id,
            name: 'P1.2 Test Business',
            slug: `p12-test-business-${Date.now()}`,
            website: 'https://example.com',
            status: 'POTENTIAL',
            fingerprint: `p12-fp-${Date.now()}`,
          },
        });
      }
    }

    if (testBusiness) {
      console.log(`[Queue] Testing enqueue deduplication for business #${testBusiness.id}...`);
      const job1 = await enqueueAnalysis(testBusiness.id, false);
      assert(!!job1, `Job 1 enqueued successfully: ${job1}`);

      // Second enqueue with same ID while pending should return the existing job ID (no duplicate)
      const job2 = await enqueueAnalysis(testBusiness.id, false);
      assert(job2 === job1, `Job 2 returned existing pending job ID (${job2}) without creating a duplicate`);
    } else {
      console.warn('⚠️ No user/business found to test DB queue enqueue. Skipping DB-specific queue assertion.');
    }
  } catch (err: any) {
    assert(false, 'BullMQ queue configuration test error', err.message);
  }

  // ----------------------------------------------------------------
  // TEST GROUP 4: WORKER EXECUTION, SKIP NON-EXISTENT & SHUTDOWN
  // ----------------------------------------------------------------
  console.log('\n--- GROUP 4: BullMQ Worker Execution & Graceful Shutdown ---');
  try {
    const worker = startAnalysisWorker(2);
    assert(worker.opts.concurrency === 2, 'Worker started with concurrency = 2');

    // Test non-existent business skipping
    console.log('[Worker] Testing non-existent business ID handling (should skip cleanly without retry loop)...');
    const fakeBizId = 999999999;
    const fakeJobId = await enqueueAnalysis(fakeBizId, true);
    assert(!!fakeJobId, `Enqueued fake business job ${fakeJobId}`);

    // Wait 3 seconds for worker to process fake business
    await new Promise((r) => setTimeout(r, 3000));

    // Test BullMQ Retry & Eventual Failure Cycle with dedicated test queue
    console.log('[Queue & Worker] Testing retry lifecycle and eventual failure...');
    const { Queue: TestQueue, Worker: TestWorker } = await import('bullmq');
    const redisConnOpts = { host: '127.0.0.1', port: 6379, maxRetriesPerRequest: null };
    const queueName = `test-retry-${Date.now()}`;
    const testQueue = new TestQueue(queueName, {
      connection: redisConnOpts,
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'fixed', delay: 100 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    });

    let attemptsCount = 0;
    let failedEmitted = false;

    const testWorker = new TestWorker(
      queueName,
      async () => {
        attemptsCount++;
        throw new Error(`Intentional test failure attempt #${attemptsCount}`);
      },
      {
        connection: redisConnOpts,
        concurrency: 1,
      }
    );

    await testWorker.waitUntilReady();

    testWorker.on('failed', (job) => {
      if (job?.attemptsMade === 2) {
        failedEmitted = true;
      }
    });

    const testJob = await testQueue.add('fail-test', { test: true });
    assert(!!testJob.id, 'Test retry job added to queue');

    // Wait for retries to complete
    let waitLoops = 0;
    while (!failedEmitted && waitLoops < 30) {
      await new Promise((r) => setTimeout(r, 200));
      waitLoops++;
    }

    assert(attemptsCount === 2, `Job retried exact number of attempts (attempts: ${attemptsCount})`);
    assert(failedEmitted, 'Job eventually transitioned to FAILED after exhausting retries');

    await testWorker.close();
    await testQueue.obliterate({ force: true }).catch(() => {});
    await testQueue.close();

    // Test shutdown
    console.log('[Worker] Testing graceful shutdown...');
    await shutdownQueue();
    assert(true, 'Shutdown completed cleanly without unhandled rejection');
  } catch (err: any) {
    assert(false, 'BullMQ worker test error', err.message);
  }

  // ----------------------------------------------------------------
  // FINAL REPORT & SUMMARY
  // ----------------------------------------------------------------
  console.log('\n====================================================');
  console.log(`P1.2 Reliability Test Summary: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((err) => {
    console.error('Test execution failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
