/**
 * P5.3 Real End-to-End Test Script
 *
 * Verifies P5.1 -> P5.2 -> P5.3 execution:
 *  - Target: 2 leads
 *  - Controlled test source
 *  - No WhatsApp messages sent (dryRun = true)
 *  - Validates pipelineRunId, tenantId, source attribution, raw data preservation,
 *    and P5.4 handoff checkpoint
 */

import { prisma } from '../src/lib/prisma';
import { dailyPipelineService, getCurrentISTDate } from '../src/services/daily-pipeline.service';
import { automatedDiscoveryService } from '../src/services/automated-discovery.service';
import { pipelineRunService } from '../src/services/pipeline-run.service';

async function runP53RealTest() {
  console.log('================================================================');
  console.log('🚀 STARTING P5.3 REAL DISCOVERY & SCRAPING TEST (TARGET = 2)');
  console.log('================================================================\n');

  const testTenant = 'tenant_p53_real_' + Date.now();
  const testDate = getCurrentISTDate();
  const target = 2;

  // Clean up any old runs for this tenant
  await prisma.dailyPipelineRun.deleteMany({
    where: { tenantId: testTenant },
  });

  // Step 1: Configure controlled test source for this tenant
  console.log(`[Step 1] Configuring controlled test source for Tenant: ${testTenant}`);
  automatedDiscoveryService.setTenantSources(testTenant, [
    {
      sourceId: 'controlled-test-source',
      name: 'Controlled Test Directory',
      type: 'test',
      enabled: true,
      priority: 1,
      maxRecords: target,
    },
  ]);

  // Step 2: Part A — Direct P5.2 -> P5.3 Verification (Raw businesses before subsequent pipeline stages)
  console.log(`\n[Step 2A] Verifying P5.2 -> P5.3 Stage Execution directly...`);
  const lockKey = pipelineRunService.getLockKey(testTenant, testDate);
  const directRunId = await pipelineRunService.generatePipelineRunId(testTenant, testDate);
  const lockAcq = await pipelineRunService.acquireLock(testTenant, testDate, directRunId);
  if (!lockAcq.acquired) {
    throw new Error('Could not acquire lock for direct run');
  }

  const { run: directRun, context: directCtx } = await pipelineRunService.createOrGetRun({
    tenantId: testTenant,
    runDate: testDate,
    target,
    pipelineRunId: directRunId,
  });

  await pipelineRunService.markRunning(directRun.id);

  console.log(`  Executing P5.3 automated discovery for Run ID: ${directRun.id}...`);
  const discoveryHandoff = await automatedDiscoveryService.executeDiscoveryPipeline(directCtx, {
    testMode: true,
    category: 'restaurant',
    location: 'Pune',
    dailyLeadTarget: target,
  });

  console.log('\n[Direct P5.3 Discovery Results]');
  console.log(`  Pipeline Run ID:     ${discoveryHandoff.pipelineRunId}`);
  console.log(`  Tenant ID:           ${discoveryHandoff.tenantId}`);
  console.log(`  Records Discovered:  ${discoveryHandoff.recordsDiscovered}`);
  console.log(`  Records Stored:      ${discoveryHandoff.recordsStored}`);
  console.log(`  Discovery Status:    ${discoveryHandoff.status}`);
  console.log(`  Handoff To:          ${discoveryHandoff.handoffTo}`);

  // Direct Verifications on Raw Business Data
  const expectedDirectJobId = `${directRun.id}_controlled_test_source`;
  const rawBusinesses = await prisma.business.findMany({
    where: { jobId: expectedDirectJobId },
  });

  if (rawBusinesses.length !== target) {
    throw new Error(`Expected exactly ${target} raw businesses in DB for direct run, found ${rawBusinesses.length}`);
  }

  const sample = rawBusinesses[0];
  console.log(`\n[Raw Business Verification]`);
  console.log(`  ✓ Businesses stored: ${rawBusinesses.length}`);
  console.log(`    Name:              "${sample.name}"`);
  console.log(`    Phone:             ${sample.phone}`);
  console.log(`    Source:            ${sample.source}`);
  console.log(`    Source URL:        ${sample.sourceUrl}`);
  console.log(`    Job ID:            ${sample.jobId}`);
  console.log(`    Lifecycle:         ${sample.lifecycleStatus}`);
  console.log(`    Pipeline Stage:    ${sample.pipelineStage}`);
  console.log(`    Status:            ${sample.status}`);

  if (sample.lifecycleStatus !== 'DISCOVERED') {
    throw new Error(`Expected lifecycleStatus 'DISCOVERED', got '${sample.lifecycleStatus}'`);
  }
  if (sample.pipelineStage !== 'BUSINESS') {
    throw new Error(`Expected pipelineStage 'BUSINESS', got '${sample.pipelineStage}'`);
  }
  if (sample.status !== 'POTENTIAL') {
    throw new Error(`Expected status 'POTENTIAL', got '${sample.status}'`);
  }
  if (sample.source !== 'controlled-test-source') {
    throw new Error(`Source attribution incorrect: ${sample.source}`);
  }
  console.log('  ✓ Raw data preserved without premature qualification');

  // Verify ScrapeJob in DB
  const dbDirectJob = await prisma.scrapeJob.findUnique({
    where: { id: expectedDirectJobId },
  });
  if (!dbDirectJob || dbDirectJob.status !== 'done' || dbDirectJob.saved !== target) {
    throw new Error(`ScrapeJob verification failed for direct run`);
  }
  console.log(`  ✓ ScrapeJob verified: status=${dbDirectJob.status}, saved=${dbDirectJob.saved}`);

  // Release direct lock
  await pipelineRunService.releaseLock(lockAcq.lockKey, lockAcq.lockValue!, lockAcq.lockType);

  // Step 2: Part B — Full Pipeline Orchestration (P5.1 -> P5.2 -> P5.3 -> P5.4)
  console.log(`\n[Step 2B] Executing Full Daily Pipeline Orchestrator with Target = ${target}...`);
  const fullResult = await dailyPipelineService.executeDailyPipeline({
    tenantId: testTenant,
    date: testDate,
    dailyLeadTarget: target,
    dryRun: true,
    testMode: true,
    category: 'restaurant',
    location: 'Pune',
    force: true, // force because earlier run was on same date for same tenant
    eventId: `evt_p53_full_${Date.now()}`,
  });

  console.log('\n[Full Pipeline Run Results]');
  console.log(`  Pipeline Run ID:     ${fullResult.pipelineRunId}`);
  console.log(`  Tenant ID:           ${fullResult.tenantId}`);
  console.log(`  Status:              ${fullResult.status}`);
  console.log(`  Current Stage:       ${fullResult.currentStage}`);
  console.log(`  Records Scraped:     ${fullResult.metrics.scraped}`);
  console.log(`  Records Discovered:  ${fullResult.metrics.discovered}`);

  // Verify DB DailyPipelineRun record
  const dbRun = await prisma.dailyPipelineRun.findUnique({
    where: { id: fullResult.pipelineRunId },
  });
  if (!dbRun || dbRun.scraped < target) {
    throw new Error(`DB DailyPipelineRun record verification failed`);
  }
  console.log(`  ✓ DB DailyPipelineRun record verified: scraped=${dbRun.scraped}, discovered=${dbRun.discovered}`);

  // Verify SCRAPING_COMPLETED Checkpoint
  const checkpoints = dbRun.checkpoints as any[];
  const scrapingCheckpoint = checkpoints?.find((c: any) => c.checkpoint === 'SCRAPING_COMPLETED');
  if (!scrapingCheckpoint) {
    throw new Error('SCRAPING_COMPLETED checkpoint missing in pipeline run record!');
  }
  console.log(`  ✓ SCRAPING_COMPLETED checkpoint recorded with status: ${scrapingCheckpoint.metadata?.status}`);

  // Verify Distributed Lock was released
  const lockProbe = await pipelineRunService.acquireLock(testTenant, testDate, 'probe-run');
  if (!lockProbe.acquired) {
    throw new Error('Lock was not released after pipeline run completed!');
  }
  await pipelineRunService.releaseLock(lockProbe.lockKey, lockProbe.lockValue!, lockProbe.lockType);
  console.log('  ✓ Concurrency lock cleanly released');

  console.log('\n================================================================');
  console.log('✅ P5.3 REAL END-TO-END TEST PASSED SUCCESSFULLY!');
  console.log('================================================================');

  // Clean up test data
  await prisma.dailyPipelineRun.deleteMany({
    where: { tenantId: testTenant },
  });
  await prisma.business.deleteMany({
    where: { source: 'controlled-test-source' },
  });
  await prisma.scrapeJob.deleteMany({
    where: { id: { contains: 'controlled_test_source' } },
  });
  automatedDiscoveryService.resetTenantSources();

  process.exit(0);
}

runP53RealTest().catch((err) => {
  console.error('\n❌ P5.3 REAL TEST FAILED:', err);
  process.exit(1);
});
