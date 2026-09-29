'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  DollarSign,
  Users,
  Send,
  CheckCircle2,
  Eye,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
  AlertTriangle,
  RefreshCw,
  Calendar,
  Layers,
  ArrowUpRight,
  ChevronRight,
  ShieldCheck,
  Search,
  Filter,
  Activity,
  Zap,
  Info,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  CanonicalFunnelStage,
  FunnelStageItem,
  CampaignPerformance,
  DailyTrendPoint,
  LeadAttributionTrail,
} from '@/contracts/analytics-contract';

export function RevenueAnalyticsDashboard() {
  const [timeRange, setTimeRange] = useState<'all' | 'today' | 'yesterday' | '7d' | '30d'>('all');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Analytics states
  const [overview, setOverview] = useState<any>(null);
  const [funnelData, setFunnelData] = useState<FunnelStageItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignPerformance[]>([]);
  const [trends, setTrends] = useState<DailyTrendPoint[]>([]);
  const [attributionList, setAttributionList] = useState<any[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [attributionDetail, setAttributionDetail] = useState<LeadAttributionTrail | null>(null);
  const [loadingAttribution, setLoadingAttribution] = useState<boolean>(false);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams();
      if (timeRange !== 'all') queryParams.set('timeRange', timeRange);
      if (selectedCampaign !== 'all') queryParams.set('campaignId', selectedCampaign);

      const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';

      const [resOverview, resFunnel, resCampaigns, resDaily, resAttribution] = await Promise.all([
        fetch(`/api/analytics/overview${qs}`).then(r => r.json()),
        fetch(`/api/analytics/funnel${qs}`).then(r => r.json()),
        fetch(`/api/analytics/campaigns${qs}`).then(r => r.json()),
        fetch(`/api/analytics/daily${qs}`).then(r => r.json()),
        fetch(`/api/analytics/attribution${qs}`).then(r => r.json()),
      ]);

      if (!resOverview || (!resOverview.success && resOverview.error)) {
        throw new Error(resOverview?.error || 'Failed to aggregate overview analytics');
      }

      setOverview(resOverview);
      setFunnelData(resFunnel?.stages || []);
      setCampaigns(resCampaigns?.campaigns || []);
      setTrends(resDaily?.trends || []);
      setAttributionList(resAttribution?.leads || []);
    } catch (err: any) {
      console.warn('Revenue analytics fetch notice:', err?.message || err);
      setError(err?.message || 'Failed to aggregate analytics');
    } finally {
      setLoading(false);
    }
  }, [timeRange, selectedCampaign]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const loadAttribution = async (leadId: number) => {
    setSelectedLeadId(leadId);
    setLoadingAttribution(true);
    try {
      const res = await fetch(`/api/analytics/attribution/${leadId}`);
      const data = await res.json();
      if (data.success) {
        setAttributionDetail(data.attribution);
      }
    } catch (err) {
      console.error('Failed to fetch lead attribution:', err);
    } finally {
      setLoadingAttribution(false);
    }
  };

  const kpis = overview?.kpiCards;
  const rates = overview?.rates;
  const rev = overview?.revenueMetrics;
  const target = overview?.targetProgress;
  const consistency = overview?.consistency;

  const formatCurrency = (val: number | string | null | undefined) => {
    if (val === 'NOT_TRACKED' || val === null || val === undefined) return 'NOT_TRACKED';
    const num = Number(val);
    if (isNaN(num)) return 'NOT_TRACKED';
    return `₹${num.toLocaleString('en-IN')}`;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* ── HEADER & CONTROLS ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 text-white shadow-xl relative overflow-hidden">
        <div className="space-y-1 relative z-10">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              P4.7 Funnel Engine
            </span>
            <span className="text-xs font-mono text-zinc-400">
              Tenant: {overview?.filters?.tenantId ? `${overview.filters.tenantId.slice(0, 12)}...` : 'Default Workspace'}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Revenue & Conversion Analytics
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Measuring the complete journey from qualified lead → WhatsApp outreach → replies → opportunities → converted revenue.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 relative z-10">
          {/* Time range buttons */}
          <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
            {(['today', 'yesterday', '7d', '30d', 'all'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={cn(
                  'px-3 py-1.5 rounded-lg transition-all',
                  timeRange === r
                    ? 'bg-emerald-500 text-black font-bold shadow'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                {r === 'all' ? 'All Time' : r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>

          {/* Campaign Selector */}
          {campaigns.length > 0 && (
            <select
              value={selectedCampaign}
              onChange={(e) => setSelectedCampaign(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 px-3 py-2 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="all">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c.campaignId} value={c.campaignId}>
                  {c.campaignName}
                </option>
              ))}
            </select>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={fetchAnalytics}
            disabled={loading}
            className="border-zinc-700 bg-zinc-800/80 hover:bg-zinc-700 text-xs text-zinc-200"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', loading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── DATA CONSISTENCY ALERT (Step 19) ── */}
      {consistency && !consistency.isValid && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />
          <div className="text-sm">
            <div className="font-bold text-amber-300">ANALYTICS_DATA_INCONSISTENCY FLAGGED</div>
            <p className="text-xs text-amber-200/80 mt-0.5">
              The database reported monotonic ordering variances in event receipts. Displaying factual database values without synthetic adjustments:
            </p>
            <ul className="list-disc list-inside mt-1 text-xs text-amber-300 space-y-0.5">
              {consistency.issues.map((iss: string, idx: number) => (
                <li key={idx}>{iss}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── DAILY OUTREACH TARGET (Step 8) ── */}
      {target && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-zinc-950 border border-zinc-800 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Daily Outreach Target
                  </span>
                  <span className={cn(
                    'text-[10px] font-bold px-2 py-0.5 rounded-full',
                    target.isCompleted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                  )}>
                    {target.isCompleted ? 'Target Achieved' : `${target.remaining} Remaining Today`}
                  </span>
                </div>
                <div className="text-lg font-bold text-white mt-0.5">
                  Today&apos;s Target: <span className="font-mono text-emerald-400">{target.target}</span> qualified leads
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-xs text-zinc-400">Processed Today</div>
                <div className="text-xl font-black font-mono text-white">{target.processed} / {target.target}</div>
              </div>
              <div className="w-32 sm:w-48 bg-zinc-800 rounded-full h-3 overflow-hidden p-0.5 border border-zinc-700">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, target.completionRate)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TOP KPI CARDS (Step 15, Row 1) ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Qualified Leads', count: kpis?.qualifiedLeads ?? 0, icon: Users, color: 'text-blue-400' },
          { label: 'Messages Sent', count: kpis?.sent ?? 0, icon: Send, color: 'text-indigo-400' },
          { label: 'Delivered', count: kpis?.delivered ?? 0, icon: CheckCircle2, color: 'text-sky-400' },
          { label: 'Replies', count: kpis?.replies ?? 0, icon: MessageSquare, color: 'text-purple-400' },
          { label: 'Opportunities', count: kpis?.opportunities ?? 0, icon: Target, color: 'text-amber-400' },
          { label: 'Customers', count: kpis?.customers ?? 0, icon: Trophy, color: 'text-emerald-400' },
          {
            label: 'Total Revenue',
            count: formatCurrency(kpis?.revenue),
            icon: DollarSign,
            color: 'text-emerald-400',
            highlight: true,
          },
        ].map((item, idx) => (
          <Card key={idx} className={cn(
            'bg-zinc-900 border-zinc-800 text-white relative overflow-hidden transition-all hover:border-zinc-700',
            item.highlight && 'border-emerald-500/40 bg-gradient-to-b from-zinc-900 to-emerald-950/20'
          )}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] font-bold uppercase tracking-wider line-clamp-1">{item.label}</span>
                <item.icon className={cn('h-4 w-4', item.color)} />
              </div>
              <div className={cn('text-xl font-black font-mono tracking-tight text-white', item.highlight && 'text-emerald-400 text-lg md:text-xl')}>
                {item.count}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── CONVERSION RATES (Step 4 & 15, Row 2) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
        {[
          { label: 'Send Rate', rate: rates?.sendRate ?? 0, formula: 'Sent / Qualified' },
          { label: 'Delivery Rate', rate: rates?.deliveryRate ?? 0, formula: 'Delivered / Sent' },
          { label: 'Read Rate', rate: rates?.readRate ?? 0, formula: 'Read / Delivered' },
          { label: 'Reply Rate', rate: rates?.replyRate ?? 0, formula: 'Replies / Sent' },
          { label: 'Opportunity Rate', rate: rates?.opportunityRate ?? 0, formula: 'Opp / Qualified' },
          { label: 'Customer Rate', rate: rates?.customerRate ?? 0, formula: 'Won / Qualified' },
        ].map((r, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{r.label}</div>
            <div className="text-xl font-mono font-bold text-white">
              {r.rate}%
            </div>
            <div className="text-[9px] text-zinc-500 font-mono">{r.formula}</div>
          </div>
        ))}
      </div>

      {/* ── CANONICAL 9-STAGE FUNNEL VISUALIZATION (Step 16) ── */}
      <Card className="bg-zinc-900 border-zinc-800 text-white">
        <CardHeader className="pb-3 border-b border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Layers className="h-5 w-5 text-emerald-400" />
                Canonical Outreach → Revenue Funnel
              </CardTitle>
              <CardDescription className="text-xs text-zinc-400">
                End-to-end journey stages with retention rates and drop-off counts backed by verified database records.
              </CardDescription>
            </div>
            <div className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              Total Converted Revenue: {formatCurrency(overview?.revenueMetrics?.totalRevenue)}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-3">
          {funnelData.map((stage, idx) => {
            const widthPct = Math.max(8, stage.conversionRateFromTop);
            return (
              <div key={stage.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-zinc-500 text-[10px]">0{idx + 1}</span>
                    <span className="font-bold text-zinc-200">{stage.label}</span>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-xs">
                    <span className="text-zinc-400">
                      Drop-off: <span className="text-zinc-500 font-semibold">{stage.dropOffCount}</span>
                    </span>
                    <span className="text-zinc-400">
                      From Top: <span className="text-emerald-400 font-bold">{stage.conversionRateFromTop}%</span>
                    </span>
                    <span className="text-white font-extrabold text-sm w-12 text-right">
                      {stage.count}
                    </span>
                  </div>
                </div>

                <div className="w-full bg-zinc-950 rounded-lg h-5 p-0.5 border border-zinc-800/80 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-md transition-all duration-700 flex items-center justify-end pr-2 text-[10px] font-bold text-black',
                      idx === 0 && 'bg-blue-400',
                      idx === 1 && 'bg-indigo-400',
                      idx === 2 && 'bg-purple-400',
                      idx === 3 && 'bg-sky-400',
                      idx === 4 && 'bg-cyan-400',
                      idx === 5 && 'bg-violet-400',
                      idx === 6 && 'bg-amber-400',
                      idx === 7 && 'bg-orange-400',
                      idx === 8 && 'bg-emerald-400'
                    )}
                    style={{ width: `${widthPct}%` }}
                  >
                    {stage.count > 0 && `${stage.conversionRateFromPrevious}%`}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ── UNIT ECONOMICS & METRICS (Step 10) ── */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Revenue / Qualified Lead', val: rev?.revenuePerQualifiedLead, desc: 'Revenue generated per qualified lead entered' },
          { label: 'Revenue / Customer', val: rev?.revenuePerCustomer, desc: 'Average realized deal size per won customer' },
          { label: 'Revenue / Opportunity', val: rev?.revenuePerOpportunity, desc: 'Expected revenue yield per sales opportunity' },
          { label: 'Revenue / Reply', val: rev?.revenuePerReply, desc: 'Revenue yield per inbound WhatsApp engagement' },
        ].map((item, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {item.label}
            </span>
            <div className="text-2xl font-black font-mono text-emerald-400">
              {formatCurrency(item.val)}
            </div>
            <p className="text-xs text-zinc-500">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* ── CAMPAIGN PERFORMANCE & COMPARISON (Step 6, 9, 18) ── */}
      <Card className="bg-zinc-900 border-zinc-800 text-white">
        <CardHeader className="pb-3 border-b border-zinc-800">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <BarChartIcon className="h-5 w-5 text-emerald-400" />
            Campaign Performance Comparison
          </CardTitle>
          <CardDescription className="text-xs text-zinc-400">
            Factual side-by-side performance metrics across all outreach campaigns.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {campaigns.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              No campaign history recorded in this workspace.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 uppercase font-mono text-[10px] border-b border-zinc-800">
                <tr>
                  <th className="p-3 pl-6">Campaign</th>
                  <th className="p-3 text-right">Qualified</th>
                  <th className="p-3 text-right">Sent</th>
                  <th className="p-3 text-right">Delivered</th>
                  <th className="p-3 text-right">Read</th>
                  <th className="p-3 text-right">Replies</th>
                  <th className="p-3 text-right">Opp</th>
                  <th className="p-3 text-right">Won</th>
                  <th className="p-3 text-right">Reply %</th>
                  <th className="p-3 text-right">Conv %</th>
                  <th className="p-3 text-right pr-6">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 font-mono">
                {campaigns.map((c) => (
                  <tr key={c.campaignId} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="p-3 pl-6 font-sans font-bold text-white">
                      <div>{c.campaignName}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{c.campaignId.slice(0, 16)}...</div>
                    </td>
                    <td className="p-3 text-right text-zinc-300">{c.qualifiedLeads}</td>
                    <td className="p-3 text-right text-zinc-300">{c.sent}</td>
                    <td className="p-3 text-right text-zinc-300">{c.delivered}</td>
                    <td className="p-3 text-right text-zinc-300">{c.read}</td>
                    <td className="p-3 text-right text-purple-300 font-bold">{c.replies}</td>
                    <td className="p-3 text-right text-amber-300 font-bold">{c.opportunities}</td>
                    <td className="p-3 text-right text-emerald-400 font-bold">{c.customers}</td>
                    <td className="p-3 text-right text-purple-400">{c.replyRate}%</td>
                    <td className="p-3 text-right text-emerald-400">{c.customerRate}%</td>
                    <td className="p-3 text-right pr-6 font-bold text-emerald-400">
                      {formatCurrency(c.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* ── LEAD CONVERSION ATTRIBUTION EXPLORER (Step 12) ── */}
      <Card className="bg-zinc-900 border-zinc-800 text-white">
        <CardHeader className="pb-3 border-b border-zinc-800">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-400" />
            Lead Attribution Journey Explorer
          </CardTitle>
          <CardDescription className="text-xs text-zinc-400">
            Audit trail from Lead → Campaign → Message → Reply → Opportunity → Customer → Revenue.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* List of converted / active leads */}
            <div className="space-y-2 border-r border-zinc-800 pr-4 max-h-96 overflow-y-auto">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                Recent Converted / Pipeline Leads
              </div>
              {attributionList.length === 0 ? (
                <div className="text-xs text-zinc-500 p-4">No converted leads available yet.</div>
              ) : (
                attributionList.map((lead) => (
                  <button
                    key={lead.id}
                    onClick={() => loadAttribution(lead.id)}
                    className={cn(
                      'w-full text-left p-3 rounded-xl border transition-all text-xs flex items-center justify-between',
                      selectedLeadId === lead.id
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    )}
                  >
                    <div>
                      <div className="font-bold text-white">{lead.name}</div>
                      <div className="text-[10px] text-zinc-400 font-mono">
                        {lead.city || 'Pune'} • {lead.category || 'Business'}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">
                        {lead.status === 'CUSTOMER' ? 'CUSTOMER' : lead.leadStatus || 'LEAD'}
                      </span>
                      {lead.leadValue && (
                        <div className="text-[11px] font-bold text-emerald-400 font-mono mt-0.5">
                          ₹{Number(lead.leadValue).toLocaleString()}
                        </div>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Attribution Trail Details */}
            <div className="lg:col-span-2 space-y-4">
              {!selectedLeadId ? (
                <div className="h-64 flex flex-col items-center justify-center text-center text-zinc-500 space-y-2">
                  <Search className="h-8 w-8 text-zinc-600" />
                  <p className="text-xs">Select any lead on the left to reconstruct its end-to-end outreach attribution trail.</p>
                </div>
              ) : loadingAttribution ? (
                <div className="h-64 flex items-center justify-center">
                  <RefreshCw className="h-6 w-6 text-emerald-400 animate-spin" />
                </div>
              ) : attributionDetail ? (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                    <div>
                      <h3 className="font-bold text-base text-white">{attributionDetail.leadName}</h3>
                      <p className="text-xs text-zinc-400 font-mono">
                        Lead #{attributionDetail.leadId} • {attributionDetail.phone || 'No phone'} • Status: {attributionDetail.currentStatus}
                      </p>
                    </div>
                    {attributionDetail.revenue && (
                      <div className="text-right">
                        <span className="text-xs text-zinc-400">Realized Revenue</span>
                        <div className="text-xl font-bold font-mono text-emerald-400">
                          ₹{attributionDetail.revenue.toLocaleString()}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-zinc-800">
                    {attributionDetail.trail.map((step, idx) => (
                      <div key={idx} className="relative group">
                        <div className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-zinc-900 ring-2 ring-emerald-500/20" />
                        <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-emerald-400 font-mono">
                              {step.step}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-mono">
                              {step.timestamp ? new Date(step.timestamp).toLocaleString() : ''}
                            </span>
                          </div>
                          {step.details && (
                            <p className="text-xs text-zinc-300">{step.details}</p>
                          )}
                          {step.amount && (
                            <div className="text-xs font-mono font-bold text-emerald-400">
                              Amount: ₹{step.amount.toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function BarChartIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" x2="12" y1="20" y2="10" />
      <line x1="18" x2="18" y1="20" y2="4" />
      <line x1="6" x2="6" y1="20" y2="16" />
    </svg>
  );
}
