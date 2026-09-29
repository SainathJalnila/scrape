/**
 * Step 32 & 33: Real End-to-End Test and Production Enablement Progression
 *
 * Demonstrates the complete automated chain:
 * 10 AM Trigger -> Lead Candidates -> Analysis -> Qualification -> Daily Target Selection
 * -> Personalized Message Generation (P4.3) -> Message Validation -> WhatsApp Verification / Dispatch (P4.4)
 * -> Reply Inbound Handling (P4.5) -> Lifecycle Transition Sync (P4.6) -> Revenue Attribution Analytics (P4.7)
 *
 * Verifies batch progression: Target = 2 -> Target = 5 -> Target = 10.
 */

import { dailyPipelineService } from '../src/services/daily-pipeline.service';
import { leadLifecycleService } from '../src/services/lead-lifecycle.service';
import { revenueAnalyticsService } from '../src/services/revenue-analytics.service';
import { prisma } from '../src/lib/prisma';
import { LeadLifecycleStatus } from '../src/contracts/lead-lifecycle-contract';
import { PipelineRunStatus } from '../src/contracts/daily-pipeline-contract';

const CANONICAL_TENANT = process.env.SANDESH_TENANT_ID || 'c493c7df-3a48-4f49-943a-08788e26dd39';
const E2E_USER_ID = 9999;

async function runE2E() {
  console.log('\n======================================================');
  console.log('🚀 STEP 32: REAL MANUAL END-TO-END PIPELINE EXECUTION');
  console.log('======================================================\n');

  // Clean previous test data
  await prisma.business.deleteMany({ where: { userId: E2E_USER_ID } });

  // 1. Seed candidate businesses for initial target = 2 batch
  console.log('📦 Seeding fresh businesses for manual test batch...');
  for (let i = 1; i <= 6; i++) {
    await prisma.business.create({
      data: {
        userId: E2E_USER_ID,
        name: `Supreme Dental Care #${i}`,
        phone: `+91987654${i.toString().padStart(4, '0')}`,
        website: `https://supremedental${i}.in`,
        city: 'Pune',
        category: 'Dental Clinic',
        businessScore: 90 + i,
        fingerprint: `fp_e2e_${i}_${Date.now()}`,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        lastAnalyzedAt: new Date(),
        opportunity: 'High organic search presence but missing automated online booking',
        message: `Hi Dr. Sharma, noticed Supreme Dental Care #${i} in Pune has great patient ratings. We can help automate your WhatsApp appointment booking flow!`,
      },
    });
  }

  // 2. Execute Daily Pipeline (Target = 2)
  console.log('\n▶️ Executing Pipeline: Target = 2, Tenant =', CANONICAL_TENANT);
  const runResult = await dailyPipelineService.executeDailyPipeline({
    userId: E2E_USER_ID,
    tenantId: CANONICAL_TENANT,
    date: `2026-09-26-e2e-${Date.now()}`,
    dailyLeadTarget: 2,
    testMode: true,
    skipScraping: true,
  });

  console.log('\n📊 Pipeline Execution Completed:');
  console.log('  Run ID:            ', runResult.pipelineRunId);
  console.log('  Status:            ', runResult.status);
  console.log('  Target:            ', runResult.target);
  console.log('  Discovered:        ', runResult.metrics.discovered);
  console.log('  Qualified:         ', runResult.metrics.qualified);
  console.log('  Selected:          ', runResult.metrics.selected);
  console.log('  Messages Generated:', runResult.metrics.generated);
  console.log('  Messages Queued:   ', runResult.metrics.queued);
  console.log('  Sent:              ', runResult.metrics.sent);

  if (runResult.status !== PipelineRunStatus.COMPLETED || runResult.metrics.sent !== 2) {
    throw new Error(`Pipeline run failed: status ${runResult.status}, sent ${runResult.metrics.sent}`);
  }

  // Find the dispatched businesses
  const dispatchedBusinesses = await prisma.business.findMany({
    where: { userId: E2E_USER_ID, messageSent: true },
    take: 2,
  });

  if (dispatchedBusinesses.length !== 2) {
    throw new Error(`Expected 2 dispatched businesses in DB, found ${dispatchedBusinesses.length}`);
  }

  const primaryLead = dispatchedBusinesses[0];
  console.log(`\n💬 Simulating Inbound Customer Reply for Lead #${primaryLead.id} (${primaryLead.name})...`);

  // 3. Simulate WhatsApp Inbound Reply (P4.5 & P4.6)
  const replyTransition = await leadLifecycleService.recordLifecycleTransition({
    leadId: primaryLead.id,
    tenantId: CANONICAL_TENANT,
    campaignId: runResult.campaignId,
    targetStatus: LeadLifecycleStatus.REPLIED,
    eventType: 'LEAD_REPLIED',
    source: 'WHATSAPP_INBOUND',
    reason: 'Interested! Can you share pricing for your appointment booking system?',
    timestamp: new Date(),
  });

  console.log('  Reply Lifecycle Transition:', replyTransition.success ? 'SUCCESS' : 'FAILED', replyTransition.newStatus);

  // 4. Simulate Qualification to OPPORTUNITY
  console.log(`\n📈 Transitioning Lead #${primaryLead.id} to OPPORTUNITY...`);
  await leadLifecycleService.recordLifecycleTransition({
    leadId: primaryLead.id,
    tenantId: CANONICAL_TENANT,
    campaignId: runResult.campaignId,
    targetStatus: LeadLifecycleStatus.OPPORTUNITY,
    eventType: 'OPPORTUNITY_CREATED',
    source: 'CRM',
    reason: 'Demo scheduled for next Monday',
    timestamp: new Date(),
  });

  // 5. Simulate Deal Won to CUSTOMER with Revenue ₹45,000
  console.log(`\n💰 Transitioning Lead #${primaryLead.id} to CUSTOMER with Revenue Attribution (₹45,000)...`);
  await leadLifecycleService.recordLifecycleTransition({
    leadId: primaryLead.id,
    tenantId: CANONICAL_TENANT,
    campaignId: runResult.campaignId,
    targetStatus: LeadLifecycleStatus.CUSTOMER,
    eventType: 'DEAL_WON',
    source: 'CRM',
    reason: 'Annual SaaS subscription booked',
    timestamp: new Date(),
  });

  // Set lead value on business
  await prisma.business.update({
    where: { id: primaryLead.id },
    data: { leadValue: 45000 },
  });

  // 6. Verify P4.7 Revenue Attribution
  console.log('\n📊 Querying P4.7 Revenue Analytics...');
  const overview = await revenueAnalyticsService.getOverviewMetrics({
    tenantId: CANONICAL_TENANT,
  });

  const revDisplay = typeof overview.revenueMetrics.totalRevenue === 'number'
    ? '₹' + overview.revenueMetrics.totalRevenue.toLocaleString('en-IN')
    : overview.revenueMetrics.totalRevenue;

  console.log('  Total Revenue:       ' + revDisplay);
  console.log('  Total Opportunities: ', overview.salesMetrics.opportunities);
  console.log('  Total Customers:     ', overview.salesMetrics.customers);
  console.log('  Customer Conv Rate:  ', overview.rates.customerRate.toFixed(1) + '%');

  // 7. Verify Checkpoints & Summary
  console.log('\n📋 Stage Checkpoints Persisted in Run:');
  runResult.checkpoints.forEach((c) => {
    console.log(`   ✓ [${c.timestamp.slice(11, 19)}] ${c.checkpoint}`);
  });

  console.log('\n📄 Pipeline Summary Output:');
  console.log(runResult.summaryText);

  // ─────────────────────────────────────────────────────────────
  // STEP 33: PRODUCTION TARGET PROGRESSION VALIDATION
  // ─────────────────────────────────────────────────────────────
  console.log('\n======================================================');
  console.log('🚀 STEP 33: PRODUCTION TARGET PROGRESSION VALIDATION');
  console.log('======================================================\n');

  // Progressive batch: Target = 5
  console.log('▶️ Progression 1: Testing Target = 5 Batch...');
  for (let i = 10; i <= 20; i++) {
    await prisma.business.create({
      data: {
        userId: E2E_USER_ID,
        name: `Mid Scale Clinic #${i}`,
        phone: `+91987655${i.toString().padStart(4, '0')}`,
        city: 'Pune',
        category: 'Dental Clinic',
        businessScore: 88,
        fingerprint: `fp_e2e_5_${i}_${Date.now()}`,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        lastAnalyzedAt: new Date(),
        opportunity: 'Needs WhatsApp outreach followups',
        message: `Hello Dr. Patel, we have automation ready for Mid Scale Clinic #${i}.`,
      },
    });
  }

  const runTarget5 = await dailyPipelineService.executeDailyPipeline({
    userId: E2E_USER_ID,
    tenantId: CANONICAL_TENANT,
    date: `2026-09-26-t5-prog-${Date.now()}`,
    dailyLeadTarget: 5,
    testMode: true,
    skipScraping: true,
  });

  console.log(`  Target 5 Run -> Status: ${runTarget5.status}, Selected: ${runTarget5.metrics.selected}, Sent: ${runTarget5.metrics.sent}`);
  if (runTarget5.metrics.sent !== 5) {
    throw new Error(`Target 5 batch failed: sent ${runTarget5.metrics.sent}`);
  }

  // Progressive batch: Target = 10 (Production Default)
  console.log('\n▶️ Progression 2: Testing Target = 10 Batch (Production Standard)...');
  for (let i = 30; i <= 45; i++) {
    await prisma.business.create({
      data: {
        userId: E2E_USER_ID,
        name: `Production Standard Clinic #${i}`,
        phone: `+91987656${i.toString().padStart(4, '0')}`,
        city: 'Pune',
        category: 'Specialty Clinic',
        businessScore: 89,
        fingerprint: `fp_e2e_10_${i}_${Date.now()}`,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        lastAnalyzedAt: new Date(),
        opportunity: 'High client retention, missing appointment notifications',
        message: `Hello Dr. Kulkarni, automation is ready for Production Clinic #${i}.`,
      },
    });
  }

  const runTarget10 = await dailyPipelineService.executeDailyPipeline({
    userId: E2E_USER_ID,
    tenantId: CANONICAL_TENANT,
    date: `2026-09-26-t10-prog-${Date.now()}`,
    dailyLeadTarget: 10,
    testMode: true,
    skipScraping: true,
  });

  console.log(`  Target 10 Run -> Status: ${runTarget10.status}, Selected: ${runTarget10.metrics.selected}, Sent: ${runTarget10.metrics.sent}`);
  if (runTarget10.metrics.sent !== 10) {
    throw new Error(`Target 10 batch failed: sent ${runTarget10.metrics.sent}`);
  }

  console.log('\n✅ REAL END-TO-END & TARGET PROGRESSION TESTS COMPLETED SUCCESSFULLY!\n');
}

runE2E()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ E2E Run Failed:', err);
    process.exit(1);
  });
