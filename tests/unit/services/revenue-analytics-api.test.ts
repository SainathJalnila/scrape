import 'dotenv/config';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../../src/lib/prisma';
import { GET as getOverview } from '../../../src/app/api/analytics/overview/route';
import { GET as getFunnel } from '../../../src/app/api/analytics/funnel/route';
import { GET as getCampaigns } from '../../../src/app/api/analytics/campaigns/route';
import { GET as getDaily } from '../../../src/app/api/analytics/daily/route';
import { GET as getRevenue } from '../../../src/app/api/analytics/revenue/route';
import { GET as getAttribution } from '../../../src/app/api/analytics/attribution/route';
import { GET as getAttributionById } from '../../../src/app/api/analytics/attribution/[id]/route';
import { NextRequest } from 'next/server';

describe('P4.7: Revenue & Conversion Analytics API Route Tests', () => {
  const TEST_TENANT = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const API_KEY = process.env.SANDESH_API_KEY || 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a';
  const createdBusinessIds: number[] = [];
  let createdBusinessId: number;
  const campaignId = `api_test_camp_${Date.now()}`;

  beforeEach(async () => {
    // Create a customer business with revenue for API tests
    const lead = await prisma.business.create({
      data: {
        userId: 1,
        name: 'API Test Dental Clinic',
        phone: '+919988776655',
        fingerprint: `fp_api_${Date.now()}_${Math.random()}`,
        jobId: campaignId,
        status: 'CUSTOMER',
        leadStatus: 'WON',
        pipelineStage: 'QUALIFIED',
        lifecycleStatus: 'CUSTOMER',
        leadValue: 35000,
        leadConvertedAt: new Date(),
        messageSent: true,
      },
    });
    createdBusinessId = lead.id;
    createdBusinessIds.push(lead.id);

    await prisma.leadLifecycleEvent.create({
      data: {
        eventId: `evt_api_${createdBusinessId}_${Date.now()}_${Math.random()}`,
        leadId: createdBusinessId,
        tenantId: TEST_TENANT,
        campaignId,
        newStatus: 'CUSTOMER',
        source: 'SALES',
        metadata: { revenue: 35000 },
      },
    });
  });

  afterEach(async () => {
    if (createdBusinessIds.length > 0) {
      await prisma.leadLifecycleEvent.deleteMany({ where: { leadId: { in: createdBusinessIds } } });
      await prisma.business.deleteMany({ where: { id: { in: createdBusinessIds } } });
      createdBusinessIds.length = 0;
    }
  });

  it('GET /api/analytics/overview returns KPI cards and rates', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/overview?campaignId=${campaignId}&tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getOverview(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.kpiCards.customers, 1);
    assert.equal(data.kpiCards.revenue, 35000);
    assert.notEqual(data.rates, undefined);
    assert.notEqual(data.targetProgress, undefined);
  });

  it('GET /api/analytics/funnel returns 9 canonical stages', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/funnel?campaignId=${campaignId}&tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getFunnel(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(Array.isArray(data.stages), true);
    assert.equal(data.stages.length, 9);
    assert.equal(data.stages[0].stage, 'QUALIFIED');
    assert.equal(data.stages[8].stage, 'CUSTOMER');
    assert.equal(data.revenue, 35000);
  });

  it('GET /api/analytics/campaigns returns campaign performance', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/campaigns?tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getCampaigns(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(Array.isArray(data.campaigns), true);
  });

  it('GET /api/analytics/daily returns trend series', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/daily?tenantId=${TEST_TENANT}&timeRange=7d`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getDaily(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(Array.isArray(data.trends), true);
  });

  it('GET /api/analytics/revenue returns revenue metrics & unit economics', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/revenue?campaignId=${campaignId}&tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getRevenue(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.revenueMetrics.totalRevenue, 35000);
    assert.equal(data.revenueMetrics.isRevenueTracked, true);
    assert.equal(data.costMetrics.totalCampaignCost, 'NOT_TRACKED');
  });

  it('GET /api/analytics/attribution returns lead attribution trail', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/attribution/${createdBusinessId}?tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getAttributionById(req, {
      params: Promise.resolve({ id: String(createdBusinessId) }),
    });
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.attribution.leadId, createdBusinessId);
    assert.equal(data.attribution.revenue, 35000);
    assert.equal(Array.isArray(data.attribution.trail), true);
    assert.equal(data.attribution.trail.length > 0, true);
  });

  it('GET /api/analytics/attribution returns lead attribution list', async () => {
    const req = new NextRequest(`http://localhost:3000/api/analytics/attribution?tenantId=${TEST_TENANT}`, {
      headers: {
        authorization: `Bearer ${API_KEY}`,
      },
    });

    const res = await getAttribution(req);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(Array.isArray(data.leads), true);
  });
});
