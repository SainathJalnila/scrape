'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Globe, Shield, FileText, Search, Zap, Star, AlertTriangle,
  TrendingUp, Target, MessageSquare, RefreshCw, ChevronDown,
  CheckCircle, XCircle, Clock, BarChart2, Filter, ArrowUpRight,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { cn } from '@/lib/utils';

interface BIBusiness {
  id: number;
  name: string;
  slug: string;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
  city: string | null;
  state: string | null;
  priority: string | null;
  businessScore: number | null;
  seoScore: number | null;
  loadTime: number | null;
  websiteStatus: string | null;
  hasSSL: boolean | null;
  hasTitle: boolean | null;
  hasMeta: boolean | null;
  opportunity: string | null;
  message: string | null;
  lastAnalyzedAt: string | null;
  sentimentScore: number | null;
  positiveReviews: number | null;
  negativeReviews: number | null;
}

type FilterType = 'all' | 'high_priority' | 'seo_issues' | 'no_website' | 'low_rating';

function ScoreBadge({ score, size = 'md' }: { score: number | null; size?: 'sm' | 'md' }) {
  if (score === null) return <span className="text-zinc-500 text-xs">—</span>;
  const color =
    score >= 70 ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
    : score >= 40 ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
    : 'text-red-400 border-red-500/30 bg-red-500/10';
  return (
    <span className={cn(
      'font-black tabular-nums border rounded-lg px-2 py-0.5',
      size === 'sm' ? 'text-xs' : 'text-sm',
      color
    )}>
      {score}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string | null }) {
  const map: Record<string, string> = {
    HIGH: 'bg-red-500/15 text-red-400 border-red-500/30',
    MEDIUM: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    LOW: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  };
  const p = priority ?? 'LOW';
  return (
    <span className={cn(
      'text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border',
      map[p] ?? map['LOW']
    )}>
      {p}
    </span>
  );
}

function WebsiteStatusIcon({ status }: { status: string | null }) {
  if (!status) return <XCircle className="h-4 w-4 text-zinc-600" />;
  return status === 'ACTIVE'
    ? <CheckCircle className="h-4 w-4 text-emerald-400" />
    : <XCircle className="h-4 w-4 text-red-400" />;
}

function AnalyzeButton({
  businessId,
  onDone,
  small = false,
}: {
  businessId: number;
  onDone?: () => void;
  small?: boolean;
}) {
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/business/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, force: true }),
      });
      if (res.ok) onDone?.();
    } catch {}
    setLoading(false);
  };

  return (
    <button
      onClick={handleAnalyze}
      disabled={loading}
      className={cn(
        'flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-lg border transition-all',
        small
          ? 'text-[10px] px-2.5 py-1 border-zinc-700 text-zinc-300 hover:border-blue-500 hover:text-blue-400'
          : 'text-xs px-3 py-1.5 border-blue-500/50 text-blue-400 hover:bg-blue-500/10',
        loading && 'opacity-50 cursor-not-allowed'
      )}
    >
      <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
      {loading ? 'Analyzing…' : 'Analyse'}
    </button>
  );
}

export default function LeadTargetingPage() {
  const [businesses, setBusinesses] = useState<BIBusiness[]>([]);
  const [filtered, setFiltered] = useState<BIBusiness[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const [batchLoading, setBatchLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/businesses?limit=200&page=1');
      if (!res.ok) throw new Error('Failed to fetch');
      const json = await res.json();
      const items: BIBusiness[] = (json.businesses ?? json.data ?? []);
      setBusinesses(items);
    } catch {
      setBusinesses([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    let result = businesses;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(b =>
        b.name.toLowerCase().includes(q) ||
        (b.city ?? '').toLowerCase().includes(q) ||
        (b.category ?? '').toLowerCase().includes(q)
      );
    }
    switch (filter) {
      case 'high_priority':
        result = result.filter(b => b.priority === 'HIGH'); break;
      case 'seo_issues':
        result = result.filter(b => (b.seoScore ?? 100) < 50 && b.websiteStatus === 'ACTIVE'); break;
      case 'no_website':
        result = result.filter(b => !b.website || b.websiteStatus === 'INACTIVE'); break;
      case 'low_rating':
        result = result.filter(b => (b.rating ?? 5) < 3.5); break;
    }
    setFiltered(result);
  }, [businesses, filter, search]);

  const handleBatchAnalyze = async () => {
    setBatchLoading(true);
    try {
      await fetch('/api/business/analyze-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: false }),
      });
      await fetchData();
    } catch {}
    setBatchLoading(false);
  };

  // Stats
  const analyzed = businesses.filter(b => b.lastAnalyzedAt).length;
  const highPriority = businesses.filter(b => b.priority === 'HIGH').length;
  const avgScore = businesses.length
    ? Math.round(businesses.reduce((s, b) => s + (b.businessScore ?? 0), 0) / businesses.length)
    : 0;
  const noWebsite = businesses.filter(b => !b.website || b.websiteStatus === 'INACTIVE').length;

  const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All Leads' },
    { key: 'high_priority', label: '🔥 High Priority' },
    { key: 'seo_issues', label: '🔍 SEO Issues' },
    { key: 'no_website', label: '🌐 No Website' },
    { key: 'low_rating', label: '⭐ Low Rating' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white uppercase tracking-tight">
              Lead Targeting
            </h1>
            <p className="text-xs text-zinc-500 uppercase tracking-widest mt-1">
              Business Intelligence + Outreach Engine
            </p>
          </div>
          <button
            onClick={handleBatchAnalyze}
            disabled={batchLoading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50 shadow-lg shadow-blue-500/20"
          >
            <Zap className={cn('h-4 w-4', batchLoading && 'animate-pulse')} />
            {batchLoading ? 'Analysing Batch…' : 'Analyse All (20)'}
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Leads', value: businesses.length, icon: Target, color: 'text-blue-400' },
            { label: 'Analyzed', value: analyzed, icon: BarChart2, color: 'text-purple-400' },
            { label: 'High Priority', value: highPriority, icon: AlertTriangle, color: 'text-red-400' },
            { label: 'Avg BI Score', value: avgScore, icon: TrendingUp, color: 'text-emerald-400' },
          ].map(stat => (
            <div key={stat.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{stat.label}</span>
                <stat.icon className={cn('h-4 w-4', stat.color)} />
              </div>
              <div className={cn('text-3xl font-black tabular-nums', stat.color)}>{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Filters + Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search businesses…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-blue-500/50 transition-colors"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-xl border transition-all',
                  filter === f.key
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-600'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-24 text-zinc-500 text-sm">
            <RefreshCw className="h-5 w-5 animate-spin mr-2" /> Loading intelligence…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-600 gap-3">
            <Filter className="h-8 w-8" />
            <p className="text-sm font-bold uppercase tracking-widest">No businesses match this filter</p>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Header row */}
            <div className="hidden lg:grid grid-cols-[2fr_1fr_80px_80px_80px_120px_80px_100px] gap-4 px-4 text-[10px] font-black text-zinc-600 uppercase tracking-widest">
              <span>Business</span>
              <span>Opportunity</span>
              <span>Score</span>
              <span>SEO</span>
              <span>Load</span>
              <span>Website</span>
              <span>Priority</span>
              <span>Action</span>
            </div>

            {filtered.map(biz => (
              <div key={biz.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-700 transition-all">
                {/* Main row */}
                <div
                  className="grid grid-cols-1 lg:grid-cols-[2fr_1fr_80px_80px_80px_120px_80px_100px] gap-4 px-4 py-3 items-center cursor-pointer"
                  onClick={() => setExpandedId(expandedId === biz.id ? null : biz.id)}
                >
                  {/* Business info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <ChevronDown className={cn('h-4 w-4 text-zinc-600 shrink-0 transition-transform', expandedId === biz.id && 'rotate-180')} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{biz.name}</div>
                      <div className="text-[10px] text-zinc-500 uppercase tracking-widest truncate">
                        {[biz.city, biz.state, biz.category].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  </div>

                  {/* Opportunity */}
                  <div className="text-xs text-amber-400 font-semibold truncate hidden lg:block">
                    {biz.opportunity ?? <span className="text-zinc-600">—</span>}
                  </div>

                  {/* Business Score */}
                  <div className="hidden lg:flex"><ScoreBadge score={biz.businessScore} /></div>

                  {/* SEO Score */}
                  <div className="hidden lg:flex"><ScoreBadge score={biz.seoScore} size="sm" /></div>

                  {/* Load time */}
                  <div className="hidden lg:flex items-center gap-1 text-xs text-zinc-400">
                    {biz.loadTime != null ? (
                      <>
                        <Clock className="h-3 w-3" />
                        {biz.loadTime.toFixed(1)}s
                      </>
                    ) : '—'}
                  </div>

                  {/* Website status */}
                  <div className="hidden lg:flex items-center gap-2">
                    <WebsiteStatusIcon status={biz.websiteStatus} />
                    <span className="text-xs text-zinc-400 truncate max-w-[80px]">
                      {biz.hasSSL ? '🔒' : ''} {biz.websiteStatus ?? 'Not checked'}
                    </span>
                  </div>

                  {/* Priority */}
                  <div className="hidden lg:block"><PriorityBadge priority={biz.priority} /></div>

                  {/* Action */}
                  <div className="hidden lg:flex" onClick={e => e.stopPropagation()}>
                    <AnalyzeButton businessId={biz.id} onDone={fetchData} small />
                  </div>
                </div>

                {/* Expanded detail panel */}
                {expandedId === biz.id && (
                  <div className="border-t border-zinc-800 bg-zinc-950/50 px-4 py-5 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">

                      {/* Website Audit */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Globe className="h-3 w-3" /> Website Audit
                        </div>
                        <div className="space-y-2 text-xs">
                          <AuditRow label="Status" value={biz.websiteStatus ?? '—'} ok={biz.websiteStatus === 'ACTIVE'} />
                          <AuditRow label="SSL / HTTPS" value={biz.hasSSL ? 'Yes' : 'No'} ok={biz.hasSSL ?? false} />
                          <AuditRow label="Page Title" value={biz.hasTitle ?? null} />
                          <AuditRow label="Meta Desc." value={biz.hasMeta ?? null} />
                          <AuditRow label="Load Time" value={biz.loadTime != null ? `${biz.loadTime.toFixed(2)}s` : '—'} ok={(biz.loadTime ?? 99) <= 3} />
                        </div>
                      </div>

                      {/* Review Sentiment */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Star className="h-3 w-3" /> Review Sentiment
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between text-zinc-400">
                            <span>Rating</span>
                            <span className="text-amber-400 font-bold">{biz.rating?.toFixed(1) ?? '—'} / 5</span>
                          </div>
                          <div className="flex justify-between text-zinc-400">
                            <span>Sentiment Score</span>
                            <ScoreBadge score={biz.sentimentScore} size="sm" />
                          </div>
                          <div className="flex justify-between text-zinc-400">
                            <span>Positive Reviews</span>
                            <span className="text-emerald-400 font-bold">{biz.positiveReviews ?? '—'}</span>
                          </div>
                          <div className="flex justify-between text-zinc-400">
                            <span>Negative Reviews</span>
                            <span className="text-red-400 font-bold">{biz.negativeReviews ?? '—'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Score Breakdown */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <TrendingUp className="h-3 w-3" /> Score Breakdown
                        </div>
                        <div className="space-y-2">
                          <ScoreBar label="Rating (40%)" value={Math.round(((biz.rating ?? 0) / 5) * 100)} color="bg-amber-500" />
                          <ScoreBar label="Website (30%)" value={biz.websiteStatus === 'ACTIVE' ? 70 : 0} color="bg-blue-500" />
                          <ScoreBar label="SEO (30%)" value={biz.seoScore ?? 0} color="bg-purple-500" />
                          <div className="flex justify-between items-center pt-1 border-t border-zinc-800 mt-2">
                            <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">Total</span>
                            <ScoreBadge score={biz.businessScore} />
                          </div>
                        </div>
                      </div>

                      {/* Outreach Message */}
                      <div className="space-y-3">
                        <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <MessageSquare className="h-3 w-3" /> Outreach Message
                        </div>
                        {biz.message ? (
                          <div className="text-xs text-zinc-400 leading-relaxed bg-zinc-900 rounded-xl p-3 border border-zinc-800 max-h-32 overflow-y-auto">
                            {biz.message}
                          </div>
                        ) : (
                          <p className="text-[10px] text-zinc-600 uppercase tracking-widest">Run analysis to generate</p>
                        )}
                        <div className="flex gap-2 flex-wrap" onClick={e => e.stopPropagation()}>
                          <AnalyzeButton businessId={biz.id} onDone={fetchData} />
                          <a
                            href={`/business/${biz.slug}`}
                            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-300 hover:border-zinc-500 transition-all"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            Full Profile
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

function AuditRow({
  label,
  value,
  ok,
}: {
  label: string;
  value: string | boolean | null;
  ok?: boolean;
}) {
  const display =
    typeof value === 'boolean' ? (value ? 'Yes' : 'No') : (value ?? '—');
  const isGood = ok !== undefined ? ok : typeof value === 'boolean' ? value : null;
  return (
    <div className="flex justify-between text-zinc-400">
      <span>{label}</span>
      <span className={cn(
        'font-semibold',
        isGood === true ? 'text-emerald-400'
        : isGood === false ? 'text-red-400'
        : 'text-zinc-300'
      )}>
        {display}
      </span>
    </div>
  );
}

function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px] text-zinc-500">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-700', color)}
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
    </div>
  );
}
