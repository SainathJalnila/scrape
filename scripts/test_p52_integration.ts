/**
 * P5.2 Integration Test Script
 * Verifies real end-to-end flow with target=2, lock management, context handoff, and duplicate prevention.
 */

import { prisma } from '../src/lib/prisma';
import { dailyPipelineService, getCurrentISTDate } from '../src/services/daily-pipeline.service';
import { pipelineRunService } from '../src/services/pipeline-run.service';
import { PipelineRunStatus } from '../src/contracts/daily-pipeline-contract';

async function runIntegrationTest() {
  console.log('================================================================');
  console.log('🚀 STARTING P5.2 INTEGRATION TEST (TARGET = 2, DRY RUN = TRUE)');
  console.log('================================================================\n');

  const testTenant = 'tenant_p52_integration_' + Date.now();
  const testDate = getCurrentISTDate();
  const target = 2;

  // Cleanup any old test runs for this tenant
  await prisma.dailyPipelineRun.deleteMany({
    where: { tenantId: testTenant },
  });

  console.log(`[Step 1] Triggering P5.2 Controlled Pipeline Run for Tenant: ${testTenant}, Date: ${testDate}`);
  const result1 = await dailyPipelineService.executeDailyPipeline({
    tenantId: testTenant,
    date: testDate,
    dailyLeadTarget: target,
    dryRun: true,
    testMode: true,
    skipScraping: true,
    eventId: `evt_int_${Date.now()}`,
  });

  console.log('\n[Step 1 Results]');
  console.log(`  Success:        ${result1.success}`);
  console.log(`  Run ID:         ${result1.pipelineRunId}`);
  console.log(`  Status:         ${result1.status}`);
  console.log(`  Stage:          ${result1.currentStage}`);
  console.log(`  Target:         ${result1.target}`);
  console.log(`  Started At:     ${result1.startedAt}`);
  console.log(`  Completed At:   ${result1.completedAt}`);
  console.log(`  Context Passed: ${JSON.stringify(result1.context)}`);

  if (!result1.pipelineRunId.startsWith('RUN-')) {
    throw new Error(`Expected run ID to match RUN-YYYYMMDD-XXX format, got ${result1.pipelineRunId}`);
  }
  if (!result1.context || result1.context.pipelineRunId !== result1.pipelineRunId) {
    throw new Error('Pipeline context was not properly handed off to P5.3!');
  }

  // Verify DB record
  const dbRun = await prisma.dailyPipelineRun.findUnique({
    where: { id: result1.pipelineRunId },
  });
  console.log(`\n[DB Verification]`);
  console.log(`  DB Status:      ${dbRun?.status}`);
  console.log(`  LastHeartbeat:  ${dbRun?.lastHeartbeatAt}`);
  console.log(`  Target:         ${dbRun?.target}`);

  // Step 2: Test duplicate trigger protection
  console.log('\n[Step 2] Testing Duplicate Trigger Protection (Immediate replay)...');
  const result2 = await dailyPipelineService.executeDailyPipeline({
    tenantId: testTenant,
    date: testDate,
    dailyLeadTarget: target,
    dryRun: true,
    testMode: true,
    skipScraping: true,
  });

  console.log(`  Duplicate Result Run ID: ${result2.pipelineRunId} (Matches 1st: ${result2.pipelineRunId === result1.pipelineRunId})`);
  console.log(`  Duplicate Status:        ${result2.status}`);

  const totalRuns = await prisma.dailyPipelineRun.count({
    where: { tenantId: testTenant, date: testDate },
  });
  console.log(`  Total DB Runs for Day:   ${totalRuns}`);

  if (totalRuns !== 1) {
    throw new Error(`Duplicate trigger created extra runs! Total: ${totalRuns}`);
  }

  // Step 3: Verify Lock was released
  console.log('\n[Step 3] Verifying Distributed Lock Release...');
  const probeLock = await pipelineRunService.acquireLock(testTenant, testDate, 'probe-run');
  console.log(`  Probe Lock Acquisition: ${probeLock.acquired ? 'SUCCESS (Lock was cleanly released)' : 'FAILED'}`);
  if (!probeLock.acquired) {
    throw new Error('Lock was not released after pipeline completion!');
  }
  await pipelineRunService.releaseLock(probeLock.lockKey, probeLock.lockValue!, probeLock.lockType);

  console.log('\n================================================================');
  console.log('✅ P5.2 INTEGRATION TEST PASSED SUCCESSFULLY!');
  console.log('================================================================');

  // Clean up
  await prisma.dailyPipelineRun.deleteMany({
    where: { tenantId: testTenant },
  });

  process.exit(0);
}

runIntegrationTest().catch((err) => {
  console.error('\n❌ P5.2 INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
