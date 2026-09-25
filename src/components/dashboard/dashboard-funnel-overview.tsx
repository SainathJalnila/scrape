'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  Layers,
  Search,
  Cpu,
  CheckCircle2,
  Send,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Phone,
  Globe,
  Filter,
  Activity,
  CheckCircle,
  ArrowUpRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';


interface KPIStats {
  discovered: number;
  analyzed: number;
  qualified: number;
  outreachReady: number;
  analysisRate: number;
  qualificationRate: number;
  outreachRate: number;
  overallRate: number;
}

interface FunnelStage {
  count: number;
  label: string;
  stage: string;
  nextRate: number | null;
}

interface JobItem {
  id: string;
  type: string;
  status: string;
  total: number;
  saved: number;
  duplicates: number;
  progress: number;
  current: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  durationSec: number;
}

interface OutreachLead {
  id: number;
  name: string;
  slug: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  websiteStatus: string | null;
  businessScore: number | null;
  seoScore: number | null;
  priority: string | null;
  leadReason: string | null;
  opportunity: string | null;
  message: string | null;
  createdAt: string;
  leadConvertedAt: string | null;
  category: string | null;
  city: string | null;
}

interface WarningItem {
  id: string;
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  timestamp: string;
  link: string;
  linkLabel?: string;
}

interface CampaignOption {
  id: string;
  createdAt: string;
  total: number;
  saved: number;
  status: string;
}

interface DashboardOverviewData {
  kpis: KPIStats;
  funnel: {
    discovered: FunnelStage;
    analyzed: FunnelStage;
    qualified: FunnelStage;
    outreachReady: FunnelStage;
    overallEfficiency: number;
  };
  jobs: JobItem[];
  outreachReadyLeads: OutreachLead[];
  warnings: WarningItem[];
  campaigns: CampaignOption[];
  appliedFilters: {
    campaignId: string;
    timeRange: string;
  };
}

export function DashboardFunnelOverview() {
  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedCampaign, setSelectedCampaign] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<string>('all');

  const fetchOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const params = new URLSearchParams();
      if (selectedCampaign !== 'all') {
        params.append('campaignId', selectedCampaign);
      }
      if (timeRange !== 'all') {
        params.append('timeRange', timeRange);
      }

      const res = await fetch(`/api/dashboard/overview?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Overview fetch returned status ${res.status}`);
      }
      const json: DashboardOverviewData = await res.json();
      setData(json);
    } catch (err: unknown) {
      console.error('Failed to fetch dashboard overview:', err);
      setError(err instanceof Error ? err.message : 'Unable to connect to telemetry service.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCampaign, timeRange]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const kpis = data?.kpis;
  const funnel = data?.funnel;
  const jobs = data?.jobs || [];
  const outreachLeads = data?.outreachReadyLeads || [];
  const warnings = data?.warnings || [];
  const campaigns = data?.campaigns || [];

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* ── Top Bar: Header & Tactical Filter Protocol ── */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-6 rounded-[2rem] bg-white dark:bg-[#080404] border border-zinc-200 dark:border-zinc-800 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-emerald-600 dark:text-emerald-400 italic">
              Live Pipeline Telemetry
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-zinc-950 dark:text-white uppercase italic tracking-tighter">
            Extractly Overview
          </h1>
          <p className="text-[10px] md:text-xs font-semibold text-zinc-500 uppercase tracking-widest">
            End-to-End Lead Generation Funnel & Health Matrix
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Campaign Selector */}
          <div className="flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 shadow-sm">
            <Filter className="h-3.5 w-3.5 text-zinc-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Campaign:</span>
            <select
              aria-label="Filter by Campaign"
              value={selectedCampaign}
              onChange={(e) => setSelectedCampaign(e.target.value)}
              className="bg-transparent text-xs font-semibold text-zinc-900 dark:text-zinc-100 outline-none cursor-pointer pr-1"
            >
              <option value="all" className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100">
                All Campaigns ({campaigns.length})
              </option>
              {campaigns.map((camp) => (
                <option
                  key={camp.id}
                  value={camp.id}
                  className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                >
                  Job {camp.id.slice(0, 8)} ({camp.saved}/{camp.total})
                </option>
              ))}
            </select>
          </div>

          {/* Date Range Selector */}
          <div className="flex items-center bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-1 shadow-sm">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeRange(tab.id)}
                className={cn(
                  'px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all',
                  timeRange === tab.id
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Refresh Action */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOverview(true)}
            disabled={loading || refreshing}
            aria-label="Refresh Dashboard Telemetry"
            className="rounded-xl border-zinc-200 dark:border-zinc-800 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin text-primary')} />
            <span>Sync</span>
          </Button>
        </div>
      </div>

      {/* ── Error Banner State ── */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">Telemetry Connection Interrupted</p>
              <p className="text-[11px] opacity-80">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchOverview()}
            className="rounded-xl border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 text-xs font-bold uppercase tracking-wider shrink-0"
          >
            Retry Protocol
          </Button>
        </div>
      )}

      {/* ── STEP 3: KPI CARDS ── */}
      <section aria-labelledby="kpi-heading" className="space-y-3">
        <h2 id="kpi-heading" className="sr-only">Key Performance Indicators</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {/* Discovered KPI */}
          <Card className="premium-card rounded-[2rem] border-zinc-200 dark:border-zinc-800 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="p-6 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 italic">
                  Stage 01: Discovered
                </span>
                <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-500">
                  <Search className="h-4 w-4" />
                </div>
              </div>
              <CardTitle className="text-3xl font-black italic tracking-tighter text-zinc-950 dark:text-white mt-2">
                {loading ? (
                  <div className="h-8 w-20 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  (kpis?.discovered ?? 0).toLocaleString()
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mt-1">
                Harvested Entities
              </p>
              <div className="mt-3 flex items-center justify-between text-[10px] font-mono border-t border-zinc-100 dark:border-zinc-800/80 pt-2 text-zinc-400">
                <span>Database Total</span>
                <span className="text-zinc-600 dark:text-zinc-300 font-bold">100% Volume</span>
              </div>
            </CardContent>
          </Card>

          {/* Analyzed KPI */}
          <Card className="premium-card rounded-[2rem] border-zinc-200 dark:border-zinc-800 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="p-6 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 italic">
                  Stage 02: Analyzed
                </span>
                <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-500">
                  <Cpu className="h-4 w-4" />
                </div>
              </div>
              <CardTitle className="text-3xl font-black italic tracking-tighter text-zinc-950 dark:text-white mt-2">
                {loading ? (
                  <div className="h-8 w-20 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  (kpis?.analyzed ?? 0).toLocaleString()
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mt-1">
                Website & Tech Audited
              </p>
              <div className="mt-3 flex items-center justify-between text-[10px] font-mono border-t border-zinc-100 dark:border-zinc-800/80 pt-2 text-zinc-400">
                <span>Audit Depth</span>
                <span className="text-purple-600 dark:text-purple-400 font-bold">
                  {kpis?.analysisRate ?? 0}% Penetration
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Qualified Leads KPI */}
          <Card className="premium-card rounded-[2rem] border-zinc-200 dark:border-zinc-800 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="p-6 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 italic">
                  Stage 03: Qualified
                </span>
                <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <CardTitle className="text-3xl font-black italic tracking-tighter text-zinc-950 dark:text-white mt-2">
                {loading ? (
                  <div className="h-8 w-20 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  (kpis?.qualified ?? 0).toLocaleString()
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mt-1">
                Qualified Opportunities
              </p>
              <div className="mt-3 flex items-center justify-between text-[10px] font-mono border-t border-zinc-100 dark:border-zinc-800/80 pt-2 text-zinc-400">
                <span>From Analyzed</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">
                  {kpis?.qualificationRate ?? 0}% Qualified
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Outreach Ready KPI */}
          <Card className="premium-card rounded-[2rem] border-zinc-200 dark:border-zinc-800 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="p-6 pb-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 italic">
                  Stage 04: Outreach Ready
                </span>
                <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-500">
                  <Send className="h-4 w-4" />
                </div>
              </div>
              <CardTitle className="text-3xl font-black italic tracking-tighter text-zinc-950 dark:text-white mt-2">
                {loading ? (
                  <div className="h-8 w-20 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded-lg" />
                ) : (
                  (kpis?.outreachReady ?? 0).toLocaleString()
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mt-1">
                Contact & Pitch Synthesized
              </p>
              <div className="mt-3 flex items-center justify-between text-[10px] font-mono border-t border-zinc-100 dark:border-zinc-800/80 pt-2 text-zinc-400">
                <span>From Qualified</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  {kpis?.outreachRate ?? 0}% Ready
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ── STEP 4: LEAD FUNNEL VISUALIZATION ── */}
      <section aria-labelledby="funnel-heading">
        <Card className="premium-card rounded-[2.5rem] border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404]">
          <CardHeader className="p-8 pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/10 text-primary rounded-2xl">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="funnel-heading" className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter text-zinc-950 dark:text-white">
                    Lead Generation Funnel
                  </h2>
                  <CardDescription className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    Entity pipeline progression: Discovery → Website Analysis → Qualification → Outreach Ready
                  </CardDescription>
                </div>
              </div>

              {/* Overall Pipeline Efficiency Badge */}
              <div className="flex items-center gap-2 self-start md:self-auto bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-2 rounded-2xl shadow-sm">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Funnel Efficiency:
                </span>
                <span className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400">
                  {kpis?.overallRate ?? 0}%
                </span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-8 pt-4">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 py-6">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-zinc-100 dark:bg-zinc-900/60 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : (funnel?.discovered.count ?? 0) === 0 ? (
              /* Empty Funnel State */
              <div className="py-12 flex flex-col items-center justify-center text-center gap-4 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl">
                <div className="p-4 rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-400">
                  <Layers className="h-8 w-8" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                    No Pipeline Entities Found
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Run an extraction job to discover local businesses and populate your intelligence funnel.
                  </p>
                </div>
                <Link href="/extractors">
                  <Button size="sm" className="rounded-xl font-bold uppercase text-xs tracking-wider gap-1.5">
                    <Search className="h-3.5 w-3.5" />
                    Launch Extractor
                  </Button>
                </Link>
              </div>
            ) : (
              /* Actual Funnel Steps */
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
                  {/* Step 1: Discovered */}
                  <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between relative group hover:border-blue-500/40 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 italic">
                          01 • Discovered
                        </span>
                        <Search className="h-3.5 w-3.5 text-blue-500" />
                      </div>
                      <div className="text-2xl font-black italic tracking-tighter text-zinc-950 dark:text-white">
                        {(funnel?.discovered.count ?? 0).toLocaleString()}
                      </div>
                      <p className="text-[10px] font-medium text-zinc-500">Entities in repository</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-zinc-400 uppercase">Conversion:</span>
                      <span className="font-mono font-bold text-blue-500">
                        ↓ {funnel?.discovered.nextRate ?? 0}% Analyzed
                      </span>
                    </div>
                  </div>

                  {/* Step 2: Analyzed */}
                  <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between relative group hover:border-purple-500/40 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400 italic">
                          02 • Analyzed
                        </span>
                        <Cpu className="h-3.5 w-3.5 text-purple-500" />
                      </div>
                      <div className="text-2xl font-black italic tracking-tighter text-zinc-950 dark:text-white">
                        {(funnel?.analyzed.count ?? 0).toLocaleString()}
                      </div>
                      <p className="text-[10px] font-medium text-zinc-500">Website & Tech audited</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-zinc-400 uppercase">Conversion:</span>
                      <span className="font-mono font-bold text-purple-500">
                        ↓ {funnel?.analyzed.nextRate ?? 0}% Qualified
                      </span>
                    </div>
                  </div>

                  {/* Step 3: Qualified */}
                  <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between relative group hover:border-amber-500/40 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 italic">
                          03 • Qualified
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-amber-500" />
                      </div>
                      <div className="text-2xl font-black italic tracking-tighter text-zinc-950 dark:text-white">
                        {(funnel?.qualified.count ?? 0).toLocaleString()}
                      </div>
                      <p className="text-[10px] font-medium text-zinc-500">Met criteria rules</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-zinc-400 uppercase">Conversion:</span>
                      <span className="font-mono font-bold text-amber-500">
                        ↓ {funnel?.qualified.nextRate ?? 0}% Ready
                      </span>
                    </div>
                  </div>

                  {/* Step 4: Outreach Ready */}
                  <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between relative group hover:border-emerald-500/40 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 italic">
                          04 • Outreach Ready
                        </span>
                        <Send className="h-3.5 w-3.5 text-emerald-500" />
                      </div>
                      <div className="text-2xl font-black italic tracking-tighter text-zinc-950 dark:text-white">
                        {(funnel?.outreachReady.count ?? 0).toLocaleString()}
                      </div>
                      <p className="text-[10px] font-medium text-zinc-500">Pitch & contact verified</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-zinc-400 uppercase">Retention:</span>
                      <span className="font-mono font-bold text-emerald-500">
                        {kpis?.overallRate ?? 0}% from Harvest
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress Depths Bar */}
                <div className="p-4 rounded-2xl bg-zinc-100/70 dark:bg-zinc-900/40 border border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <span>Funnel Progression Depth</span>
                    <span>
                      {funnel?.outreachReady.count ?? 0} of {funnel?.discovered.count ?? 0} Harvested Entities
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden flex">
                    <div
                      style={{ width: `${Math.min(100, funnel?.discovered.nextRate ?? 0)}%` }}
                      className="bg-blue-500 transition-all duration-500"
                      title="Analyzed"
                    />
                    <div
                      style={{ width: `${Math.min(100, ((funnel?.qualified.count ?? 0) / Math.max(1, funnel?.discovered.count ?? 1)) * 100)}%` }}
                      className="bg-amber-500 transition-all duration-500"
                      title="Qualified"
                    />
                    <div
                      style={{ width: `${Math.min(100, ((funnel?.outreachReady.count ?? 0) / Math.max(1, funnel?.discovered.count ?? 1)) * 100)}%` }}
                      className="bg-emerald-500 transition-all duration-500"
                      title="Outreach Ready"
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── STEP 5: ACTIVE & RECENT JOBS ── */}
      <section aria-labelledby="jobs-heading">
        <Card className="premium-card rounded-[2.5rem] border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404]">
          <CardHeader className="p-8 pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl">
                  <Activity className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="jobs-heading" className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter text-zinc-950 dark:text-white">
                    Active & Recent Jobs
                  </h2>
                  <CardDescription className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    Real-time extraction execution status and telemetry
                  </CardDescription>
                </div>
              </div>

              <Link href="/extractors">
                <Button variant="outline" size="sm" className="rounded-xl text-xs font-bold uppercase tracking-wider gap-1.5">
                  <span>Manage Extractors</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>

          <CardContent className="p-8 pt-2">
            {loading ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-zinc-100 dark:bg-zinc-900 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              /* Empty Jobs State */
              <div className="py-8 flex flex-col items-center justify-center text-center gap-3 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                <Activity className="h-6 w-6 text-zinc-400" />
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  No active or past extraction jobs found for this filter.
                </p>
                <Link href="/extractors">
                  <Button size="sm" variant="outline" className="rounded-xl text-xs font-bold uppercase tracking-wider">
                    Start New Extraction Job
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => {
                  const isRunning = job.status === 'RUNNING';
                  const isFailed = job.status === 'FAILED' || !!job.error;

                  return (

                    <div
                      key={job.id}
                      className={cn(
                        'p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4',
                        isRunning
                          ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-500/30 shadow-sm'
                          : isFailed
                          ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-500/30'
                          : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                      )}
                    >
                      {/* Job Info */}
                      <div className="space-y-1 min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md flex items-center gap-1',
                              isRunning
                                ? 'bg-blue-500 text-white animate-pulse'
                                : isFailed
                                ? 'bg-rose-500 text-white'
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            )}
                          >
                            {isRunning && <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />}
                            {job.status}
                          </span>
                          <span className="text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200">
                            Job {job.id.slice(0, 8)}
                          </span>
                        </div>
                        <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">
                          {job.type} • Started {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}
                        </p>
                      </div>

                      {/* Progress Bar & Counters */}
                      <div className="flex-1 max-w-md space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-zinc-500">
                            {job.saved} saved / {job.duplicates} dupes / {job.total} targets
                          </span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{job.progress}%</span>
                        </div>
                        <div className="h-2 w-full bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${job.progress}%` }}
                            className={cn(
                              'h-full transition-all duration-300',
                              isFailed ? 'bg-rose-500' : isRunning ? 'bg-blue-500' : 'bg-emerald-500'
                            )}
                          />
                        </div>
                        {job.error && (
                          <p className="text-[10px] text-rose-500 font-medium truncate" title={job.error}>
                            Issue: {job.error}
                          </p>
                        )}
                      </div>

                      {/* Action */}
                      <div className="flex items-center gap-2 shrink-0">
                        <Link href="/extractors">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
                          >
                            View Job
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── STEP 6: OUTREACH-READY LEADS ── */}
      <section aria-labelledby="outreach-heading">
        <Card className="premium-card rounded-[2.5rem] border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404]">
          <CardHeader className="p-8 pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-2xl">
                  <Send className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="outreach-heading" className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter text-zinc-950 dark:text-white">
                    Outreach-Ready Leads
                  </h2>
                  <CardDescription className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    Highest-priority qualified entities ready for strategic engagement
                  </CardDescription>
                </div>
              </div>

              <Link href="/lead-targeting">
                <Button variant="outline" size="sm" className="rounded-xl text-xs font-bold uppercase tracking-wider gap-1.5">
                  <span>Lead Targeting Workspace</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardHeader>

          <CardContent className="p-8 pt-2">
            {loading ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-zinc-100 dark:bg-zinc-900 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : outreachLeads.length === 0 ? (
              /* Empty Leads State */
              <div className="py-12 flex flex-col items-center justify-center text-center gap-4 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl">
                <div className="p-4 rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-400">
                  <Send className="h-8 w-8" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                    No Outreach-Ready Leads Yet
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Analyze websites and evaluate leads in Lead Targeting to advance entities into the outreach-ready stage.
                  </p>
                </div>
                <Link href="/lead-targeting">
                  <Button size="sm" className="rounded-xl font-bold uppercase text-xs tracking-wider gap-1.5">
                    <CheckCircle className="h-3.5 w-3.5" />
                    Open Lead Targeting
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {outreachLeads.map((lead) => {
                  const hasPhone = !!lead.phone;
                  const hasWebsite = !!lead.website;
                  const isPitchReady = !!lead.message && lead.message.length > 0;

                  return (
                    <div
                      key={lead.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4 group"
                    >
                      {/* Business Main Info */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/business/${lead.slug}`}
                            className="text-base font-bold text-zinc-950 dark:text-white hover:text-primary transition-colors underline-offset-4 hover:underline"
                          >
                            {lead.name}
                          </Link>

                          {/* Priority Pill */}
                          <span
                            className={cn(
                              'text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md',
                              lead.priority === 'HIGH'
                                ? 'bg-rose-500/10 text-rose-500'
                                : lead.priority === 'MEDIUM'
                                ? 'bg-amber-500/10 text-amber-500'
                                : 'bg-blue-500/10 text-blue-500'
                            )}
                          >
                            {lead.priority || 'NORMAL'} Priority
                          </span>

                          {/* Business Score */}
                          {lead.businessScore !== null && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300">
                              Score: {lead.businessScore}/100
                            </span>
                          )}

                          {/* Pitch Status */}
                          <span
                            className={cn(
                              'text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1',
                              isPitchReady
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                            )}
                          >
                            {isPitchReady ? (
                              <>
                                <CheckCircle className="h-3 w-3" /> Pitch Synthesized
                              </>
                            ) : (
                              'Pitch Pending'
                            )}
                          </span>
                        </div>

                        {/* Opportunity / Reason */}
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-200">Opportunity:</span>{' '}
                          {lead.opportunity || lead.leadReason || 'Digital transformation candidate'}
                        </p>

                        {/* Contact Meta Badges */}
                        <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-zinc-500">
                          {hasPhone ? (
                            <span className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-semibold">
                              <Phone className="h-3 w-3 text-emerald-500" />
                              {lead.phone}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-zinc-400">
                              <Phone className="h-3 w-3 opacity-40" /> No Phone
                            </span>
                          )}

                          {hasWebsite ? (
                            <span className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 truncate max-w-[200px]">
                              <Globe className="h-3 w-3 text-blue-500 shrink-0" />
                              <span className="truncate">{lead.website}</span>
                              {lead.websiteStatus === 'INACTIVE' && (
                                <span className="text-[8px] bg-rose-500/10 text-rose-500 px-1 py-0.2 rounded font-sans font-bold">
                                  INACTIVE
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-zinc-400">
                              <Globe className="h-3 w-3 opacity-40" /> No Website
                            </span>
                          )}

                          {lead.city && <span>• {lead.city}</span>}
                          {lead.category && <span>• {lead.category}</span>}
                        </div>
                      </div>

                      {/* Detail Link Action (NO WhatsApp send button on this overview dashboard) */}
                      <div className="flex items-center gap-2 shrink-0">
                        <Link href={`/business/${lead.slug}`}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-xl text-xs font-bold uppercase tracking-wider gap-1 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                          >
                            <span>Inspect Entity</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── STEP 7: RECENT ERRORS & SYSTEM INTEGRITY WARNINGS ── */}
      <section aria-labelledby="alerts-heading">
        <Card className="premium-card rounded-[2.5rem] border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404]">
          <CardHeader className="p-8 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-500/10 text-rose-500 rounded-2xl">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 id="alerts-heading" className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter text-zinc-950 dark:text-white">
                  System Integrity & Pipeline Warnings
                </h2>
                <CardDescription className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  Critical failure diagnostics and reachability audits
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-8 pt-2">
            {loading ? (
              <div className="h-16 bg-zinc-100 dark:bg-zinc-900 animate-pulse rounded-2xl my-2" />
            ) : warnings.length === 0 ? (
              /* All Nominal State */
              <div className="p-6 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      All Systems Operating Nominally
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      No active extraction failures or unreachable endpoints recorded in current scope.
                    </p>
                  </div>
                </div>
                <span className="text-[9px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  0 Pipeline Faults
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                {warnings.map((warn) => (
                  <div
                    key={warn.id}
                    className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md',
                            warn.severity === 'HIGH'
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-500 text-white'
                          )}
                        >
                          {warn.severity} Alert
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                          {warn.title}
                        </h3>
                      </div>
                      <p className="text-xs text-zinc-500 max-w-2xl">{warn.description}</p>
                    </div>

                    <Link href={warn.link}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl text-xs font-bold uppercase tracking-wider shrink-0 gap-1"
                      >
                        <span>{warn.linkLabel || 'Investigate'}</span>
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
