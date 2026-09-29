import 'dotenv/config';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { revenueAnalyticsService } from '../../../src/services/revenue-analytics.service';
import {
  safeRate,
  safeDivision,
  validateDataConsistency,
} from '../../../src/contracts/analytics-contract';
import { leadLifecycleService } from '../../../src/services/lead-lifecycle.service';
import { LeadLifecycleStatus } from '../../../src/contracts/lead-lifecycle-contract';

describe('P4.7: Revenue & Conversion Analytics Tests', () => {
  const TENANT_A = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const TENANT_B = 'b9821a11-5555-4444-9999-000000000002';
  const createdBusinessIds: number[] = [];

  const cleanupLeads = async () => {
    if (createdBusinessIds.length > 0) {
      await prisma.leadLifecycleEvent.deleteMany({
        where: { leadId: { in: createdBusinessIds } },
      });
      await prisma.timeline.deleteMany({
        where: { businessId: { in: createdBusinessIds } },
      });
      await prisma.business.deleteMany({
        where: { id: { in: createdBusinessIds } },
      });
      createdBusinessIds.length = 0;
    }
  };

  beforeEach(async () => {
    await cleanupLeads();
  });

  afterEach(async () => {
    await cleanupLeads();
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 1: 10-Lead Funnel Calculation Test
  // 10 qualified, 10 sent, 8 delivered, 6 read, 2 replies, 1 opportunity, 1 customer, ₹20,000 revenue
  // ─────────────────────────────────────────────────────────────
  it('Test 1: 10-lead funnel end-to-end calculations & rates', async () => {
    const campaignId = `test_camp_${Date.now()}`;
    const leads: { id: number }[] = [];

    // Create 10 qualified leads
    for (let i = 1; i <= 10; i++) {
      const b = await prisma.business.create({
        data: {
          userId: 1,
          name: `P4.7 Funnel Lead ${i}`,
          phone: `+9198765432${i.toString().padStart(2, '0')}`,
          fingerprint: `fp_p47_t1_${i}_${Date.now()}`,
          jobId: campaignId,
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          leadStatus: 'QUALIFIED',
          lifecycleStatus: LeadLifecycleStatus.QUALIFIED,
          businessScore: 85,
        },
      });
      leads.push(b);
      createdBusinessIds.push(b.id);
    }

    // All 10 to OUTREACH_READY
    for (let i = 0; i < 10; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId: TENANT_A,
        campaignId,
        targetStatus: LeadLifecycleStatus.OUTREACH_READY,
        source: 'EXTRACTLY',
      });
    }

    // All 10 sent
    for (let i = 0; i < 10; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId: TENANT_A,
        campaignId,
        messageId: `wamid_t1_${i}`,
        targetStatus: LeadLifecycleStatus.SENT,
        source: 'WHATSAPP',
      });
    }

    // 8 delivered (leads 0 to 7)
    for (let i = 0; i < 8; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId: TENANT_A,
        campaignId,
        messageId: `wamid_t1_${i}`,
        targetStatus: LeadLifecycleStatus.DELIVERED,
        source: 'WHATSAPP',
      });
    }

    // 6 read (leads 0 to 5)
    for (let i = 0; i < 6; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId: TENANT_A,
        campaignId,
        messageId: `wamid_t1_${i}`,
        targetStatus: LeadLifecycleStatus.READ,
        source: 'WHATSAPP',
      });
    }

    // 2 replies (leads 0 and 1)
    for (let i = 0; i < 2; i++) {
      await leadLifecycleService.recordLifecycleTransition({
        leadId: leads[i].id,
        tenantId: TENANT_A,
        campaignId,
        messageId: `wamid_reply_${i}`,
        targetStatus: LeadLifecycleStatus.REPLIED,
        source: 'WHATSAPP_INBOUND',
      });
    }

    // 1 interested (lead 0)
    await leadLifecycleService.recordLifecycleTransition({
      leadId: leads[0].id,
      tenantId: TENANT_A,
      campaignId,
      targetStatus: LeadLifecycleStatus.INTERESTED,
      source: 'SALES',
    });

    // 1 opportunity (lead 0)
    await leadLifecycleService.recordLifecycleTransition({
      leadId: leads[0].id,
      tenantId: TENANT_A,
      campaignId,
      targetStatus: LeadLifecycleStatus.OPPORTUNITY,
      source: 'SALES',
    });

    // 1 customer with ₹20,000 revenue (lead 0)
    await leadLifecycleService.recordLifecycleTransition({
      leadId: leads[0].id,
      tenantId: TENANT_A,
      campaignId,
      targetStatus: LeadLifecycleStatus.CUSTOMER,
      source: 'SALES',
      metadata: { revenue: 20000, leadValue: 20000 },
    });

    const overview = await revenueAnalyticsService.getOverviewMetrics({
      campaignId,
      tenantId: TENANT_A,
    });

    // Assert KPI counts
    assert.equal(overview.kpiCards.qualifiedLeads, 10, 'Qualified leads count must be 10');
    assert.equal(overview.kpiCards.sent, 10, 'Sent count must be 10');
    assert.equal(overview.kpiCards.delivered, 8, 'Delivered count must be 8');
    assert.equal(overview.kpiCards.read, 6, 'Read count must be 6');
    assert.equal(overview.kpiCards.replies, 2, 'Replies count must be 2');
    assert.equal(overview.kpiCards.opportunities, 1, 'Opportunities count must be 1');
    assert.equal(overview.kpiCards.customers, 1, 'Customers count must be 1');
    assert.equal(overview.kpiCards.revenue, 20000, 'Revenue must be 20000');

    // Assert Rates (Step 4)
    // Send Rate: 10 / 10 * 100 = 100%
    assert.equal(overview.rates.sendRate, 100);
    // Delivery Rate: 8 / 10 * 100 = 80%
    assert.equal(overview.rates.deliveryRate, 80);
    // Read Rate: 6 / 8 * 100 = 75%
    assert.equal(overview.rates.readRate, 75);
    // Reply Rate: 2 / 10 * 100 = 20%
    assert.equal(overview.rates.replyRate, 20);
    // Interest Rate: 1 / 2 * 100 = 50%
    assert.equal(overview.rates.interestRate, 50);
    // Opportunity Rate: 1 / 10 * 100 = 10%
    assert.equal(overview.rates.opportunityRate, 10);
    // Customer Conversion: 1 / 10 * 100 = 10%
    assert.equal(overview.rates.customerRate, 10);
    // Reply -> Customer Conversion: 1 / 2 * 100 = 50%
    assert.equal(overview.rates.replyToCustomerRate, 50);

    // Revenue unit metrics (Step 10)
    // Revenue per Qualified Lead: 20000 / 10 = 2000
    assert.equal(overview.revenueMetrics.revenuePerQualifiedLead, 2000);
    // Revenue per Customer: 20000 / 1 = 20000
    assert.equal(overview.revenueMetrics.revenuePerCustomer, 20000);
    // Revenue per Opportunity: 20000 / 1 = 20000
    assert.equal(overview.revenueMetrics.revenuePerOpportunity, 20000);
    // Revenue per Reply: 20000 / 2 = 10000
    assert.equal(overview.revenueMetrics.revenuePerReply, 10000);

    // Canonical Funnel (Step 16)
    const funnel = await revenueAnalyticsService.getCanonicalFunnel({
      campaignId,
      tenantId: TENANT_A,
    });
    assert.equal(funnel.stages.length, 9);
    assert.equal(funnel.stages[0].count, 10); // Qualified
    assert.equal(funnel.stages[2].count, 10); // Sent
    assert.equal(funnel.stages[3].count, 8);  // Delivered
    assert.equal(funnel.stages[4].count, 6);  // Read
    assert.equal(funnel.stages[5].count, 2);  // Replies
    assert.equal(funnel.stages[6].count, 1);  // Interested
    assert.equal(funnel.stages[7].count, 1);  // Opportunities
    assert.equal(funnel.stages[8].count, 1);  // Customers

    // Data Consistency (Step 19)
    assert.equal(overview.consistency.isValid, true);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 2: Zero Leads Test
  // Rates must be 0, never NaN or Infinity
  // ─────────────────────────────────────────────────────────────
  it('Test 2: Zero leads returns rates = 0 without NaN or Infinity', async () => {
    // Pure function checks
    assert.equal(safeRate(0, 0), 0);
    assert.equal(safeRate(10, 0), 0);
    assert.equal(safeDivision(100, 0), 0);
    assert.equal(safeDivision(0, 0), 0);
    assert.equal(Number.isNaN(safeRate(0, 0)), false);
    assert.equal(isFinite(safeRate(0, 0)), true);

    const nonExistentCampaign = `empty_camp_${Date.now()}`;
    const overview = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: nonExistentCampaign,
      tenantId: TENANT_A,
    });

    assert.equal(overview.kpiCards.qualifiedLeads, 0);
    assert.equal(overview.kpiCards.sent, 0);
    assert.equal(overview.rates.sendRate, 0);
    assert.equal(overview.rates.deliveryRate, 0);
    assert.equal(overview.rates.readRate, 0);
    assert.equal(overview.rates.replyRate, 0);
    assert.equal(overview.rates.opportunityRate, 0);
    assert.equal(overview.rates.customerRate, 0);
    assert.equal(overview.rates.replyToCustomerRate, 0);
    assert.equal(Number.isNaN(overview.rates.sendRate), false);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 3: Duplicate Events Test (Idempotency)
  // Sent count must be +1 not +2
  // ─────────────────────────────────────────────────────────────
  it('Test 3: Duplicate event does not double-count metrics (Idempotency)', async () => {
    const campaignId = `idempotency_camp_${Date.now()}`;
    const lead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'Idempotent Lead',
        fingerprint: `fp_idem_${Date.now()}`,
        jobId: campaignId,
        status: 'LEAD',
        pipelineStage: 'OUTREACH_READY',
        leadStatus: 'OUTREACH_READY',
        lifecycleStatus: LeadLifecycleStatus.OUTREACH_READY,
      },
    });
    createdBusinessIds.push(lead.id);

    const eventId = `evt_dup_test_${Date.now()}`;
    const messageId = `wamid_dup_${Date.now()}`;

    // First arrival of MESSAGE_SENT
    const res1 = await leadLifecycleService.recordLifecycleTransition({
      leadId: lead.id,
      tenantId: TENANT_A,
      campaignId,
      messageId,
      eventId,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });
    assert.equal(res1.success, true);
    assert.equal(res1.isDuplicate, undefined);

    // Second arrival of duplicate MESSAGE_SENT with identical eventId
    const res2 = await leadLifecycleService.recordLifecycleTransition({
      leadId: lead.id,
      tenantId: TENANT_A,
      campaignId,
      messageId,
      eventId,
      targetStatus: LeadLifecycleStatus.SENT,
      source: 'WHATSAPP',
    });
    assert.equal(res2.success, true);
    assert.equal(res2.isDuplicate, true);

    const overview = await revenueAnalyticsService.getOverviewMetrics({
      campaignId,
      tenantId: TENANT_A,
    });

    // Metric must be strictly 1, not 2
    assert.equal(overview.kpiCards.sent, 1, 'Sent count must be 1, not double-counted');
    assert.equal(overview.whatsAppMetrics.messagesSent, 1);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 4: Multi-Tenant Isolation Test
  // Tenant A analytics != Tenant B analytics
  // ─────────────────────────────────────────────────────────────
  it('Test 4: Strict tenant isolation - no cross-tenant leakage', async () => {
    const campaignA = `camp_tenantA_${Date.now()}`;
    const campaignB = `camp_tenantB_${Date.now()}`;

    // Create 3 leads for Tenant A
    for (let i = 1; i <= 3; i++) {
      const b = await prisma.business.create({
        data: {
          userId: 1,
          name: `Tenant A Lead ${i}`,
          fingerprint: `fp_ta_${i}_${Date.now()}`,
          jobId: campaignA,
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          lifecycleStatus: LeadLifecycleStatus.SENT,
          messageSent: true,
          lastMessageAt: new Date(),
        },
      });
      createdBusinessIds.push(b.id);
      await prisma.leadLifecycleEvent.create({
        data: {
          eventId: `evt_ta_${b.id}_${Date.now()}`,
          leadId: b.id,
          tenantId: TENANT_A,
          campaignId: campaignA,
          newStatus: 'SENT',
          source: 'WHATSAPP',
        },
      });
    }

    // Create 2 leads for Tenant B
    for (let i = 1; i <= 2; i++) {
      const b = await prisma.business.create({
        data: {
          userId: 1,
          name: `Tenant B Lead ${i}`,
          fingerprint: `fp_tb_${i}_${Date.now()}`,
          jobId: campaignB,
          status: 'LEAD',
          pipelineStage: 'QUALIFIED',
          lifecycleStatus: LeadLifecycleStatus.SENT,
          messageSent: true,
          lastMessageAt: new Date(),
        },
      });
      createdBusinessIds.push(b.id);
      await prisma.leadLifecycleEvent.create({
        data: {
          eventId: `evt_tb_${b.id}_${Date.now()}`,
          leadId: b.id,
          tenantId: TENANT_B,
          campaignId: campaignB,
          newStatus: 'SENT',
          source: 'WHATSAPP',
        },
      });
    }

    const metricsA = await revenueAnalyticsService.getOverviewMetrics({
      tenantId: TENANT_A,
      campaignId: campaignA,
    });

    const metricsB = await revenueAnalyticsService.getOverviewMetrics({
      tenantId: TENANT_B,
      campaignId: campaignB,
    });

    assert.equal(metricsA.kpiCards.sent, 3, 'Tenant A must show 3 sent leads');
    assert.equal(metricsB.kpiCards.sent, 2, 'Tenant B must show 2 sent leads');
    assert.notEqual(metricsA.kpiCards.sent, metricsB.kpiCards.sent);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 5: Two Campaigns Attribution Test
  // ─────────────────────────────────────────────────────────────
  it('Test 5: Two campaigns are accurately separated and attributed', async () => {
    const campPune = `camp_pune_${Date.now()}`;
    const campMumbai = `camp_mumbai_${Date.now()}`;

    // Pune Campaign: 5 leads, 2 replies, 1 customer ₹15,000
    const puneLead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'Pune Lead 1',
        fingerprint: `fp_pune_${Date.now()}`,
        jobId: campPune,
        status: 'CUSTOMER',
        leadStatus: 'WON',
        pipelineStage: 'QUALIFIED',
        lifecycleStatus: LeadLifecycleStatus.CUSTOMER,
        leadValue: 15000,
        leadConvertedAt: new Date(),
      },
    });
    createdBusinessIds.push(puneLead.id);

    await prisma.leadLifecycleEvent.create({
      data: {
        eventId: `evt_pune_${puneLead.id}`,
        leadId: puneLead.id,
        tenantId: TENANT_A,
        campaignId: campPune,
        newStatus: 'CUSTOMER',
        source: 'SALES',
        metadata: { revenue: 15000 },
      },
    });

    // Mumbai Campaign: 3 leads, 0 customer ₹0
    const mumbaiLead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'Mumbai Lead 1',
        fingerprint: `fp_mum_${Date.now()}`,
        jobId: campMumbai,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        lifecycleStatus: LeadLifecycleStatus.SENT,
        messageSent: true,
      },
    });
    createdBusinessIds.push(mumbaiLead.id);

    await prisma.leadLifecycleEvent.create({
      data: {
        eventId: `evt_mum_${mumbaiLead.id}`,
        leadId: mumbaiLead.id,
        tenantId: TENANT_A,
        campaignId: campMumbai,
        newStatus: 'SENT',
        source: 'WHATSAPP',
      },
    });

    const puneMetrics = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: campPune,
      tenantId: TENANT_A,
    });

    const mumbaiMetrics = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: campMumbai,
      tenantId: TENANT_A,
    });

    assert.equal(puneMetrics.kpiCards.customers, 1);
    assert.equal(puneMetrics.kpiCards.revenue, 15000);

    assert.equal(mumbaiMetrics.kpiCards.customers, 0);
    assert.equal(mumbaiMetrics.kpiCards.revenue, 'NOT_TRACKED');

    // Attribution trail verification (Step 12)
    const attribution = await revenueAnalyticsService.getLeadAttribution(puneLead.id, TENANT_A);
    assert.notEqual(attribution, null);
    assert.equal(attribution?.campaignId, campPune);
    assert.equal(attribution?.revenue, 15000);
    assert.equal(attribution?.trail.some(t => t.step === 'CUSTOMER'), true);
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 6: No Revenue Data Test
  // Must return NOT_TRACKED, not fake 0
  // ─────────────────────────────────────────────────────────────
  it('Test 6: When revenue data is unavailable, returns NOT_TRACKED', async () => {
    const campNoRev = `camp_norev_${Date.now()}`;
    const lead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'No Revenue Lead',
        fingerprint: `fp_norev_${Date.now()}`,
        jobId: campNoRev,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        lifecycleStatus: LeadLifecycleStatus.SENT,
        leadValue: null,
      },
    });
    createdBusinessIds.push(lead.id);

    const metrics = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: campNoRev,
      tenantId: TENANT_A,
    });

    assert.equal(metrics.kpiCards.revenue, 'NOT_TRACKED');
    assert.equal(metrics.revenueMetrics.totalRevenue, 'NOT_TRACKED');
    assert.equal(metrics.revenueMetrics.isRevenueTracked, false);
    assert.equal(metrics.revenueMetrics.revenuePerQualifiedLead, 'NOT_TRACKED');
    assert.equal(metrics.revenueMetrics.revenuePerCustomer, 'NOT_TRACKED');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 7: Historical Date Range Filtering Test
  // ─────────────────────────────────────────────────────────────
  it('Test 7: Only events inside the selected date range are counted', async () => {
    const campDate = `camp_date_${Date.now()}`;

    // Lead created 40 days ago
    const past40d = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    const oldLead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'Old Lead 40d ago',
        fingerprint: `fp_old_${Date.now()}`,
        jobId: campDate,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        createdAt: past40d,
        lifecycleStatus: LeadLifecycleStatus.SENT,
      },
    });
    createdBusinessIds.push(oldLead.id);

    await prisma.leadLifecycleEvent.create({
      data: {
        eventId: `evt_old_${oldLead.id}`,
        leadId: oldLead.id,
        tenantId: TENANT_A,
        campaignId: campDate,
        newStatus: 'SENT',
        source: 'WHATSAPP',
        timestamp: past40d,
      },
    });

    // Lead created today
    const recentLead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'Recent Lead Today',
        fingerprint: `fp_rec_${Date.now()}`,
        jobId: campDate,
        status: 'LEAD',
        pipelineStage: 'QUALIFIED',
        createdAt: new Date(),
        lifecycleStatus: LeadLifecycleStatus.SENT,
      },
    });
    createdBusinessIds.push(recentLead.id);

    await prisma.leadLifecycleEvent.create({
      data: {
        eventId: `evt_rec_${recentLead.id}`,
        leadId: recentLead.id,
        tenantId: TENANT_A,
        campaignId: campDate,
        newStatus: 'SENT',
        source: 'WHATSAPP',
        timestamp: new Date(),
      },
    });

    // Filter by Last 7 Days (should exclude 40d old lead)
    const metrics7d = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: campDate,
      tenantId: TENANT_A,
      timeRange: '7d',
    });

    assert.equal(metrics7d.kpiCards.qualifiedLeads, 1, 'Only recent lead in 7d window');
    assert.equal(metrics7d.kpiCards.sent, 1, 'Only 1 sent message in 7d window');

    // Filter by 'all' (should include both)
    const metricsAll = await revenueAnalyticsService.getOverviewMetrics({
      campaignId: campDate,
      tenantId: TENANT_A,
      timeRange: 'all',
    });

    assert.equal(metricsAll.kpiCards.qualifiedLeads, 2, 'All time includes both leads');
    assert.equal(metricsAll.kpiCards.sent, 2, 'All time includes both sent events');
  });

  // ─────────────────────────────────────────────────────────────
  // TEST 8: Data Consistency Validator Flagging
  // ─────────────────────────────────────────────────────────────
  it('Test 8: Data consistency validator catches impossible funnel numbers', () => {
    // Impossible: delivered > sent
    const badDelivered = validateDataConsistency({
      sent: 5,
      delivered: 10,
      read: 3,
      replies: 1,
      interested: 1,
      opportunities: 1,
      customers: 1,
    });
    assert.equal(badDelivered.isValid, false);
    assert.equal(badDelivered.issues.length, 1);
    assert.match(badDelivered.issues[0], /Delivered .* exceeds Sent/);

    // Impossible: customers > opportunities
    const badCustomers = validateDataConsistency({
      sent: 10,
      delivered: 10,
      read: 8,
      replies: 4,
      interested: 3,
      opportunities: 2,
      customers: 5,
    });
    assert.equal(badCustomers.isValid, false);
    assert.match(badCustomers.issues[0], /Customers .* exceeds Opportunities/);
  });
});
