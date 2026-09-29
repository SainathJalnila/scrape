/**
 * P4.7 — Real Data Integration & Verification Test Script
 *
 * Verifies that actual database records generate exact, matching analytics
 * across the entire lifecycle:
 * QUALIFIED -> OUTREACH_READY -> SENT -> DELIVERED -> READ -> REPLIED -> INTERESTED -> OPPORTUNITY -> CUSTOMER -> REVENUE
 */

import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { leadLifecycleService } from '../src/services/lead-lifecycle.service';
import { revenueAnalyticsService } from '../src/services/revenue-analytics.service';
import { LeadLifecycleStatus } from '../src/contracts/lead-lifecycle-contract';

async function runRealDataTest() {
  console.log('\n======================================================');
  console.log('🚀 P4.7: REAL DATA TEST EXECUTION');
  console.log('======================================================\n');

  const tenantId = process.env.SANDESH_TENANT_ID || 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const campaignId = `pune_outreach_${Date.now()}`;
  const createdIds: number[] = [];

  try {
    console.log(`[1] Creating 10 real qualified leads in campaign '${campaignId}'...`);
    const leads = [];
    for (let i = 1; i <= 10; i++) {
      const b = await prisma.business.create({
        data: {
          userId: 1,
          name: `Dr. Kulkarni Clinic #${i}`,
          phone: `+91982200${i.toString().padStart(4, '0')}`,
          city: 'Pune',
          category: 'Dental Clinic',
          businessScore: 82 + (i % 15),
          fingerprint: `fp_pune_real_${i}_${Date.now()}`,
          jobId: campaignId,
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          lifecycleStatus: LeadLifecycleStatus.QUALIFIED,
        },
      });
      leads.push(b);
      createdIds.push(b.id);
    }
    console.log(`   ✓ 10 qualified leads created in database.`);

    console.log('[2] Transitioning 10 leads to OUTREACH_READY...');
    for (let i = 0; i < 10; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        targetStatus: LeadLifecycleStatus.OUTREACH_READY,
        source: 'EXTRACTLY',
      });
    }

    console.log('[3] Transitioning 10 leads to SENT (Outbound WhatsApp dispatched)...');
    for (let i = 0; i < 10; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        messageId: `wamid_pune_msg_${i}`,
        targetStatus: LeadLifecycleStatus.SENT,
        source: 'WHATSAPP',
      });
    }

    console.log('[4] Transitioning 8 leads to DELIVERED...');
    for (let i = 0; i < 8; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        messageId: `wamid_pune_msg_${i}`,
        targetStatus: LeadLifecycleStatus.DELIVERED,
        source: 'WHATSAPP',
      });
    }

    console.log('[5] Transitioning 6 leads to READ...');
    for (let i = 0; i < 6; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        messageId: `wamid_pune_msg_${i}`,
        targetStatus: LeadLifecycleStatus.READ,
        source: 'WHATSAPP',
      });
    }

    console.log('[6] Transitioning 3 leads to REPLIED (Inbound WhatsApp engagement)...');
    for (let i = 0; i < 3; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        messageId: `wamid_reply_${i}`,
        targetStatus: LeadLifecycleStatus.REPLIED,
        source: 'WHATSAPP_INBOUND',
        reason: 'Customer requested consultation pricing',
      });
    }

    console.log('[7] Transitioning 2 leads to INTERESTED...');
    for (let i = 0; i < 2; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId,
        campaignId,
        targetStatus: LeadLifecycleStatus.INTERESTED,
        source: 'SALES',
        reason: 'Requested product walkthrough',
      });
    }

    console.log('[8] Transitioning 1 lead to OPPORTUNITY...');
    await leadLifecycleService.recordLifecycleTransition({
      leadId: leads[0].id,
      tenantId,
      campaignId,
      targetStatus: LeadLifecycleStatus.OPPORTUNITY,
      source: 'SALES',
      reason: 'Contract proposal sent',
    });

    console.log('[9] Transitioning 1 lead to CUSTOMER with ₹25,000 revenue...');
    await leadLifecycleService.recordLifecycleTransition({
      leadId: leads[0].id,
      tenantId,
      campaignId,
      targetStatus: LeadLifecycleStatus.CUSTOMER,
      source: 'SALES',
      metadata: { revenue: 25000, leadValue: 25000 },
      reason: 'Annual subscription activated',
    });

    console.log('\n[10] Aggregating analytics from database...');
    const overview = await revenueAnalyticsService.getOverviewMetrics({
      campaignId,
      tenantId,
    });

    const funnel = await revenueAnalyticsService.getCanonicalFunnel({
      campaignId,
      tenantId,
    });

    const attribution = await revenueAnalyticsService.getLeadAttribution(leads[0].id, tenantId);

    console.log('\n📊 DATABASE-BACKED FUNNEL RESULTS:');
    console.log('------------------------------------------------------');
    console.log(`Qualified Leads:     ${overview.kpiCards.qualifiedLeads} (expected: 10)`);
    console.log(`Outreach Ready:      ${overview.leadMetrics.outreachReady} (expected: 10)`);
    console.log(`Messages Sent:        ${overview.kpiCards.sent} (expected: 10)`);
    console.log(`Messages Delivered:   ${overview.kpiCards.delivered} (expected: 8)`);
    console.log(`Messages Read:        ${overview.kpiCards.read} (expected: 6)`);
    console.log(`Replies:             ${overview.kpiCards.replies} (expected: 3)`);
    console.log(`Interested:          ${overview.engagementMetrics.interestedLeads} (expected: 2)`);
    console.log(`Opportunities:       ${overview.kpiCards.opportunities} (expected: 1)`);
    console.log(`Customers:           ${overview.kpiCards.customers} (expected: 1)`);
    console.log(`Total Revenue:       ₹${Number(overview.kpiCards.revenue).toLocaleString()} (expected: ₹25,000)`);
    console.log('------------------------------------------------------');
    console.log('📈 CONVERSION RATES:');
    console.log(`Send Rate:           ${overview.rates.sendRate}% (10/10)`);
    console.log(`Delivery Rate:       ${overview.rates.deliveryRate}% (8/10)`);
    console.log(`Read Rate:           ${overview.rates.readRate}% (6/8)`);
    console.log(`Reply Rate:          ${overview.rates.replyRate}% (3/10)`);
    console.log(`Interest Rate:       ${overview.rates.interestRate}% (2/3)`);
    console.log(`Opportunity Rate:    ${overview.rates.opportunityRate}% (1/10)`);
    console.log(`Customer Rate:       ${overview.rates.customerRate}% (1/10)`);
    console.log(`Reply -> Customer:   ${overview.rates.replyToCustomerRate}% (1/3)`);
    console.log('------------------------------------------------------');
    console.log('💰 UNIT ECONOMICS:');
    console.log(`Revenue / Qualified: ₹${overview.revenueMetrics.revenuePerQualifiedLead}`);
    console.log(`Revenue / Customer:  ₹${overview.revenueMetrics.revenuePerCustomer}`);
    console.log(`Revenue / Opp:       ₹${overview.revenueMetrics.revenuePerOpportunity}`);
    console.log(`Revenue / Reply:     ₹${overview.revenueMetrics.revenuePerReply}`);
    console.log('------------------------------------------------------');
    console.log('🔍 LEAD ATTRIBUTION TRAIL (Lead #1):');
    attribution?.trail.forEach((step, idx) => {
      console.log(`  ${idx + 1}. [${step.step}] ${step.timestamp} - ${step.details || step.identifier || ''} ${step.amount ? `(₹${step.amount})` : ''}`);
    });

    console.log('\nData Consistency Status:', overview.consistency.isValid ? '✅ VALID (Consistent)' : '❌ INCONSISTENT');

    // Assertions
    if (
      overview.kpiCards.qualifiedLeads === 10 &&
      overview.kpiCards.sent === 10 &&
      overview.kpiCards.delivered === 8 &&
      overview.kpiCards.read === 6 &&
      overview.kpiCards.replies === 3 &&
      overview.kpiCards.opportunities === 1 &&
      overview.kpiCards.customers === 1 &&
      overview.kpiCards.revenue === 25000 &&
      attribution?.revenue === 25000
    ) {
      console.log('\n🎉 ALL REAL DATA CHECKS PASSED WITH 100% ACCURACY!\n');
    } else {
      console.error('\n❌ Discrepancy detected in real data metrics.');
      process.exitCode = 1;
    }
  } finally {
    console.log('🧹 Cleaning up real test records...');
    if (createdIds.length > 0) {
      await prisma.leadLifecycleEvent.deleteMany({ where: { leadId: { in: createdIds } } });
      await prisma.timeline.deleteMany({ where: { businessId: { in: createdIds } } });
      await prisma.business.deleteMany({ where: { id: { in: createdIds } } });
    }
    console.log('   ✓ Cleanup complete.\n');
  }
}

runRealDataTest().catch((err) => {
  console.error('Real data test failed with error:', err);
  process.exit(1);
});
