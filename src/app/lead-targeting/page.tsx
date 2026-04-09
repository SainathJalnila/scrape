'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Globe, Shield, FileText, Search, Zap, Star, AlertTriangle,
  TrendingUp, Target, MessageSquare, RefreshCw, ChevronDown,
  CheckCircle, XCircle, Clock, BarChart2, Filter, ArrowUpRight,
  Users, Flame, MessageCircle, Phone, MoreVertical, History, User, X
} from 'lucide-react';
import { format } from 'date-fns';
import axios from 'axios';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { cn } from '@/lib/utils';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Modal } from '@/components/ui/modal';
import { BusinessContactActions } from '@/components/dashboard/business-actions';
import { BusinessTimeline } from '@/components/dashboard/business-timeline';
import Link from 'next/link';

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
  websiteScreenshot: string | null;
  screenshotDesktop: string | null;
  screenshotTablet: string | null;
  screenshotMobile: string | null;
  isHotLead: boolean | null;
  leadReason: string | null;
  language: string | null;
  techStack: string | null;
  phone: string | null;
  status: string;
  leadStatus: string | null;
  leadValue: number | null;
}

type FilterType = 'all' | 'hot_leads' | 'high_priority' | 'seo_issues' | 'no_website' | 'low_rating';

function ScoreBadge({ score, size = 'md' }: { score: number | null; size?: 'sm' | 'md' }) {
  if (score === null) return <span className="text-zinc-500 text-xs">—</span>;
  const color =
    score >= 70 ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
    : score >= 40 ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
    : 'text-red-400 border-red-500/30 bg-red-500/10';
  return (
    <span className={cn(
      'font-bold tabular-nums border rounded-lg px-2 py-0.5',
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
      'text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border',
      map[p] ?? map['LOW']
    )}>
      {p}
    </span>
  );
}

function WebsiteStatusIcon({ status, website, businessId, businessName, onWebsiteClick }: { 
  status: string | null; 
  website: string | null; 
  businessId: number;
  businessName: string;
  onWebsiteClick: (businessId: number, businessName: string, website: string) => void;
}) {
  const isInstagram = website?.toLowerCase().includes('instagram.com');
  const isExpired = website?.toLowerCase().includes('expired');
  
  const handleClick = () => {
    if (website) {
      onWebsiteClick(businessId, businessName, website);
    }
  };
  
  if (isInstagram) return <AlertTriangle className="h-4 w-4 text-rose-500 animate-pulse cursor-pointer" onClick={handleClick} />;
  if (isExpired) return <AlertTriangle className="h-4 w-4 text-zinc-500 cursor-pointer" onClick={handleClick} />;
  if (!status) return <XCircle className="h-4 w-4 text-zinc-600 cursor-pointer" onClick={handleClick} />;
  return status === 'ACTIVE'
    ? <CheckCircle className="h-4 w-4 text-emerald-400 cursor-pointer" onClick={handleClick} />
    : <XCircle className="h-4 w-4 text-red-500 cursor-pointer" onClick={handleClick} />;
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
      await axios.post('/api/business/analyze', { businessId, force: true });
      onDone?.();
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
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const [batchLoading, setBatchLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [jobIdFilter, setJobIdFilter] = useState('');
  const [jobStats, setJobStats] = useState<any[]>([]);
  const [userFilter, setUserFilter] = useState('');
  const [session, setSession] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [timelineBusinessId, setTimelineBusinessId] = useState<number | null>(null);
  const [latestTimeline, setLatestTimeline] = useState<any[]>([]);
  const [latestTimelineLoading, setLatestTimelineLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: '200',
        page: '1',
      });
      if (jobIdFilter) params.append('jobId', jobIdFilter);
      if (userFilter) params.append('userId', userFilter);
      
      const res = await axios.get<{ businesses?: BIBusiness[], data?: BIBusiness[], meta?: { jobStats: any[] } }>(`/api/businesses?${params.toString()}`);
      const data = res.data.businesses ?? res.data.data ?? [];
      setBusinesses(data);
      setJobStats(res.data.meta?.jobStats ?? []);
    } catch {
      setBusinesses([]);
    }
    setLoading(false);
  }, [jobIdFilter, userFilter]);

  const fetchLatestTimeline = useCallback(async () => {
    setLatestTimelineLoading(true);
    try {
      const params = new URLSearchParams({
        limit: '20',
        order: 'desc',
      });
      if (userFilter) params.append('userId', userFilter);
      
      const res = await axios.get<{ timelines: any[] }>(`/api/timelines/latest?${params.toString()}`);
      setLatestTimeline(res.data.timelines || []);
    } catch (error) {
      console.error('Failed to fetch latest timeline:', error);
      setLatestTimeline([]);
    }
    setLatestTimelineLoading(false);
  }, [userFilter]);

  const getTimelineIcon = (type: string) => {
    const icons: Record<string, React.ReactNode> = {
      CALL: <Phone className="h-4 w-4 text-blue-400" />,
      WHATSAPP: <MessageCircle className="h-4 w-4 text-green-400" />,
      EMAIL: <MessageSquare className="h-4 w-4 text-amber-400" />,
      SITE_VISIT: <Globe className="h-4 w-4 text-purple-400" />,
      NOTE: <FileText className="h-4 w-4 text-zinc-400" />,
      CUSTOM: <History className="h-4 w-4 text-rose-400" />,
      LEAD_CONVERSION: <Target className="h-4 w-4 text-emerald-400" />,
    };
    return icons[type] || <History className="h-4 w-4 text-zinc-400" />;
  };

  const getTimelineTypeColor = (type: string, content: string) => {
    if (type === 'LEAD_CONVERSION') {
      if (content.includes('WON')) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      if (content.includes('LOST')) return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    }
    
    const colors: Record<string, string> = {
      CALL: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      WHATSAPP: 'bg-green-500/20 text-green-400 border-green-500/30',
      EMAIL: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      SITE_VISIT: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      NOTE: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
      CUSTOM: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
    };
    return colors[type] || 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30';
  };

  const getLatestEventForBusiness = (businessId: number) => {
    const businessEvents = latestTimeline.filter(event => event.businessId === businessId);
    return businessEvents.length > 0 ? businessEvents[0] : null;
  };

  const recordWebsiteVisit = async (businessId: number, businessName: string, website: string) => {
    try {
      await axios.post('/api/timeline', {
        businessId,
        type: 'SITE_VISIT',
        content: `Visited website: ${website}`,
        source: 'LEAD_TARGETING_PAGE'
      });
      
      // Refresh latest timeline to show the new event
      fetchLatestTimeline();
    } catch (error) {
      console.error('Failed to record website visit:', error);
    }
  };

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await axios.get<any>('/api/auth/me');
        setSession(res.data);
        
        if (res.data.role === 'SUPERADMIN') {
          const resUsers = await axios.get<any>('/api/users');
          setUsers(resUsers.data.users || []);
        }
      } catch (e) {
        console.error('Session fetch failed:', e);
      }
    };

    fetchSession();
    fetchData();
    fetchLatestTimeline();
  }, [fetchData, fetchLatestTimeline]);

  useEffect(() => {
    fetchLatestTimeline();
  }, [fetchLatestTimeline]);

  const handleLeadUpdated = (leadStatus: string, leadValue: number, priority: string) => {
    return (b: BIBusiness) => {
      if (b.id === timelineBusinessId) {
        return {
          ...b,
          status: 'LEAD',
          leadStatus,
          leadValue,
          priority
        };
      }
      return b;
    };
  };

  useEffect(() => {
    const handleLeadUpdateEvent = (event: any) => {
      const { leadStatus, leadValue, priority } = event.detail;
      setBusinesses(prev => prev.map(b => 
        b.id === timelineBusinessId ? { ...b, status: 'LEAD', leadStatus, leadValue, priority } : b
      ));
    };
    
    window.addEventListener('lead-updated', handleLeadUpdateEvent);
    return () => window.removeEventListener('lead-updated', handleLeadUpdateEvent);
  }, [timelineBusinessId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = businesses.filter(b => {
    // Exclude businesses with LOST lead status
    if (b.leadStatus === 'LOST') return false;
    
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!(b.name.toLowerCase().includes(q) || (b.city ?? '').toLowerCase().includes(q) || (b.category ?? '').toLowerCase().includes(q))) return false;
    }
    if (filter === 'all') return true;
    if (filter === 'hot_leads') return b.isHotLead;
    if (filter === 'high_priority') return b.priority === 'HIGH';
    if (filter === 'seo_issues') return (b.seoScore ?? 100) < 50;
    if (filter === 'no_website') return !b.website || b.websiteStatus !== 'ACTIVE';
    if (filter === 'low_rating') return (b.rating ?? 5) < 3.5;
    return true;
  });

  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [stopBatch, setStopBatch] = useState(false);
  const [markingLostIds, setMarkingLostIds] = useState<Set<number>>(new Set());

  const handleMarkAsLost = async (businessId: number) => {
    setMarkingLostIds(prev => new Set(prev).add(businessId));
    try {
      await axios.post('/api/businesses/update-status', {
        businessId,
        leadStatus: 'LOST'
      });
      
      // Log the activity
      await fetch('/api/timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          businessId, 
          type: 'STATUS_UPDATE', 
          content: 'Lead marked as LOST', 
          source: 'SYSTEM' 
        }),
        keepalive: true
      });
      
      // Refresh the page to update the list
     await fetchData();
    } catch (err) {
      console.error('Mark as lost failed:', err);
    } finally {
      setMarkingLostIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(businessId);
        return newSet;
      });
    }
  };

  const handleBatchAnalyze = async () => {
    if (batchLoading) {
      setStopBatch(true);
      return;
    }

    const targets = filtered.filter(b => !b.lastAnalyzedAt);
    if (targets.length === 0) return;

    setBatchLoading(true);
    setStopBatch(false);
    setBatchProgress({ current: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      if (stopBatch) break;
      
      setBatchProgress(prev => prev ? { ...prev, current: i + 1 } : null);
      try {
        await axios.post('/api/business/analyze', { businessId: targets[i].id, force: false });
        // Optional: reload individual business or fetch all after each chunk
        if ((i + 1) % 5 === 0 || i === targets.length - 1) {
            await fetchData();
        }
      } catch (err) {
        console.error('Batch error:', err);
      }
    }

    setBatchLoading(false);
    setBatchProgress(null);
    setStopBatch(false);
    await fetchData();
  };

  const stats = [
    { label: 'Total Leads', value: businesses.length, icon: Users, color: 'text-blue-400' },
    { label: 'Hot Leads', value: businesses.filter(b => b.isHotLead).length, icon: Flame, color: 'text-rose-500' },
    { label: 'High Priority', value: businesses.filter(b => b.priority === 'HIGH').length, icon: Target, color: 'text-emerald-400' },
    { label: 'Digital Presence Gaps', value: businesses.filter(b => !b.website || b.websiteStatus !== 'ACTIVE').length, icon: Globe, color: 'text-amber-400' }
  ];

  const FILTERS: { key: FilterType; label: string }[] = [
    { label: 'Unified Inbox (All)', key: 'all' },
    { label: 'Hot Leads 🔥', key: 'hot_leads' },
    { label: 'High Priority', key: 'high_priority' },
    { label: 'SEO Flaws', key: 'seo_issues' },
    { label: 'No Website', key: 'no_website' },
    { label: '⭐ Low Rating', key: 'low_rating' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-in fade-in duration-500">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white uppercase tracking-tight italic flex items-center gap-3">
              Extractly <span className="text-blue-500">Dashboard</span>
            </h1>
            <p className="text-xs text-zinc-500 uppercase tracking-widest mt-1 font-semibold">
              Business Intelligence • Multi-Page Analysis • Tactical Conversion
            </p>
          </div>
          <div className="flex items-center gap-3">
            {batchLoading && batchProgress && (
              <div className="hidden md:flex flex-col items-end gap-1.5 min-w-[140px]">
                <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                  Progress <span className="text-blue-500 tabular-nums">{batchProgress.current}/{batchProgress.total}</span>
                </div>
                <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden shadow-inner border border-zinc-800/50">
                  <div 
                    className="h-full bg-linear-to-r from-blue-600 to-indigo-500 transition-all duration-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" 
                    style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <button
              onClick={handleBatchAnalyze}
              className={cn(
                "group relative flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold uppercase tracking-widest transition-all shadow-lg active:scale-95",
                batchLoading 
                  ? "bg-rose-600/20 border border-rose-500/50 text-rose-500 hover:bg-rose-600/30" 
                  : "bg-linear-to-br from-blue-600 to-indigo-600 hover:shadow-blue-500/25 border border-white/10"
              )}
            >
              {batchLoading ? (
                <>
                  <XCircle className="h-4 w-4 animate-pulse" />
                  <span>{stopBatch ? 'Aborting...' : 'Stop Protocol'}</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>Execute Analysis All Protocol</span>
                </>
              )}
            </button>
          </div>
        </div>

        {batchLoading && batchProgress && (
            <div className="md:hidden space-y-2">
                <div className="flex justify-between text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                    <span>Batch Processing</span>
                    <span className="text-blue-500">{batchProgress.current}/{batchProgress.total}</span>
                </div>
                <div className="h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                    <div 
                        className="h-full bg-linear-to-r from-blue-600 to-indigo-400 transition-all duration-500" 
                        style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                    />
                </div>
            </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {stats.map(stat => (
            <div key={stat.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">{stat.label}</span>
                <stat.icon className={cn('h-4 w-4', stat.color)} />
              </div>
              <div className={cn('text-3xl font-bold tabular-nums', stat.color)}>{stat.value}</div>
            </div>
          ))}
        </div>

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
                  'text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-xl border transition-all',
                  filter === f.key
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-600'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* User ID Selection (Superadmin only) */}
          {session?.role === 'SUPERADMIN' && (
            <div className="relative min-w-[220px]">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" />
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="w-full h-10 pl-10 pr-10 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-blue-500/50 transition-all appearance-none shadow-inner"
              >
                <option value="">User: All Clusters</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.email.split('@')[0]} ({u._count.businesses})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none opacity-50" />
            </div>
          )}

          {/* Job ID Selection */}
          <div className="relative min-w-[220px]">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" />
            <select
              value={jobIdFilter}
              onChange={(e) => setJobIdFilter(e.target.value)}
              className="w-full h-10 pl-10 pr-10 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-blue-500/50 transition-all appearance-none shadow-inner"
            >
              <option value="">Protocol: All Nodes</option>
              {jobStats.map((stat) => (
                <option key={stat.jobId} value={stat.jobId}>
                  JOB: {format(new Date(stat.createdAt), 'MMM dd // HH:mm')}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none opacity-50" />
          </div>
        </div>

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
            {filtered.map(biz => (
              <div key={biz.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-700 transition-all">
                <div
                  className="flex flex-col lg:grid lg:grid-cols-[1.5fr_1fr_80px_80px_120px_80px_200px_100px] gap-4 px-4 py-4 lg:py-3 items-start lg:items-center cursor-pointer"
                  onClick={() => setExpandedId(expandedId === biz.id ? null : biz.id)}
                >
                  <div className="flex items-center gap-3 min-w-0 w-full lg:w-auto">
                    <ChevronDown className={cn('h-4 w-4 text-zinc-600 shrink-0 transition-transform', expandedId === biz.id && 'rotate-180')} />
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2 overflow-hidden">
                        {biz.isHotLead && <Flame className="h-3 w-3 text-rose-500 shrink-0" />}
                        <span className="text-sm font-bold text-white truncate uppercase tracking-tight italic">
                          {biz.name}
                        </span>
                        {/* Timeline Badge */}
                        {(() => {
                          const latestEvent = getLatestEventForBusiness(biz.id);
                          if (latestEvent) {
                            const getBadgeContent = () => {
                              if (latestEvent.type === 'LEAD_CONVERSION') {
                                if (latestEvent.content.includes('WON')) return 'WON';
                                if (latestEvent.content.includes('LOST')) return 'LOST';
                                return 'LEAD';
                              }
                              if (latestEvent.type === 'CALL') return `CALL: ${latestEvent.content}`;
                              if (latestEvent.type === 'SITE_VISIT') return 'VISITED';
                              return `${latestEvent.type}: ${latestEvent.content}`;
                            };
                            
                            return (
                              <span className={cn(
                                "text-[8px] px-1.5 py-0.5 rounded border font-medium shrink-0 max-w-[120px] truncate",
                                getTimelineTypeColor(latestEvent.type, latestEvent.content)
                              )}>
                                {getBadgeContent()}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <span className="text-[10px] text-zinc-500 font-semibold truncate lowercase italic">
                        {biz.category || 'Untracked Segment'}
                      </span>
                    </div>

                    {/* Mobile Connectivity Buttons */}
                    <div className="flex lg:hidden items-center gap-2" onClick={e => e.stopPropagation()}>
                      {biz.phone && (
                        <a href={`tel:${biz.phone}`} className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400">
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {biz.website && (
                        <a 
                          href={biz.website.startsWith('http') ? biz.website : `https://${biz.website}`} 
                          target="_blank" 
                          className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-400"
                          onClick={(e) => {
                            e.preventDefault();
                            recordWebsiteVisit(biz.id, biz.name, biz.website!);
                            window.open(biz.website!.startsWith('http') ? biz.website! : `https://${biz.website!}`, '_blank');
                          }}
                        >
                          <Globe className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-amber-400 font-semibold truncate hidden lg:block">
                    {biz.opportunity ?? <span className="text-zinc-600">—</span>}
                  </div>
                  <div className="hidden lg:flex"><ScoreBadge score={biz.businessScore} /></div>
                  <div className="hidden lg:flex"><ScoreBadge score={biz.seoScore} size="sm" /></div>
                  <div className="hidden lg:flex items-center gap-2">
                    <WebsiteStatusIcon 
                      status={biz.websiteStatus} 
                      website={biz.website} 
                      businessId={biz.id}
                      businessName={biz.name}
                      onWebsiteClick={recordWebsiteVisit}
                    />
                    <span className="text-xs font-semibold text-zinc-400 truncate max-w-[80px]">{biz.websiteStatus ?? 'Not checked'}</span>
                  </div>
                  <div className="hidden lg:block"><PriorityBadge priority={biz.priority} /></div>
                  
                  {/* Desktop Actions Dropdown */}
                  <div className="hidden lg:flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-9 w-9 p-0 hover:bg-zinc-800 data-[state=open]:bg-zinc-800 rounded-xl border border-zinc-800/50">
                          <MoreVertical className="h-4 w-4 text-zinc-400" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent 
                        align="end" 
                        className="min-w-[220px] bg-zinc-950 border-zinc-800 rounded-xl p-2 gap-1 flex flex-col shadow-2xl"
                      >
                        <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-500 italic px-2 py-1.5">Node Operations</DropdownMenuLabel>
                        <DropdownMenuItem asChild>
                          <Link href={`/business/${biz.slug}`} className="flex items-center gap-2 text-[11px] font-bold cursor-pointer rounded-lg p-2 text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors">
                            <User className="h-3.5 w-3.5 text-blue-500" />
                            View Detailed Profile
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="flex items-center gap-2 text-[11px] font-bold cursor-pointer rounded-lg p-2 text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors"
                          onClick={() => setTimelineBusinessId(biz.id)}
                        >
                          <History className="h-3.5 w-3.5 text-amber-500" />
                          Intelligence Timeline
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-zinc-800 my-1" />
                        <div className="px-1 py-1">
                          <BusinessContactActions 
                            businessId={biz.id}
                            businessName={biz.name}
                            phone={biz.phone}
                            isLead={biz.status === 'LEAD'}
                            leadStatus={biz.leadStatus}
                            leadValue={biz.leadValue}
                            priority={biz.priority}
                            variant="compact"
                          />
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {biz.website ? (
                      <button
                        onClick={() => {
                          recordWebsiteVisit(biz.id, biz.name, biz.website!);
                          window.open(biz.website!.startsWith('http') ? biz.website! : `https://${biz.website!}`, '_blank');
                        }}
                        className="flex items-center gap-2 h-9 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all shadow-sm text-[10px] font-bold uppercase tracking-widest"
                        title="Visit Website"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        Site
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 h-9 px-3 rounded-xl bg-zinc-800/10 border border-zinc-800/50 text-zinc-700 cursor-not-allowed text-[10px] font-bold uppercase tracking-widest">
                        <Globe className="h-3.5 w-3.5 opacity-20" />
                        Site
                      </div>
                    )}

                    
                      <button
                        onClick={() => handleMarkAsLost(biz.id)}
                        disabled={markingLostIds.has(biz.id)}
                        className={cn(
                          "flex items-center gap-2 h-9 px-3 rounded-xl transition-all shadow-sm text-[10px] font-bold uppercase tracking-widest",
                          markingLostIds.has(biz.id)
                            ? "bg-zinc-800/10 border border-zinc-800/50 text-zinc-700 cursor-not-allowed"
                            : "bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white"
                        )}
                        title="Mark as Lost"
                      >
                        <X className={cn("h-3.5 w-3.5", markingLostIds.has(biz.id) && "animate-pulse")} />
                        {markingLostIds.has(biz.id) ? 'Lost...' : 'Lost'}
                      </button>
                    
                  </div>

                  <div className="hidden lg:flex" onClick={e => e.stopPropagation()}>
                    <AnalyzeButton businessId={biz.id} onDone={fetchData} small />
                  </div>
                </div>

                {expandedId === biz.id && (
                  <div className="border-t border-zinc-800 bg-zinc-950/50 px-4 py-5 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                      
                      {/* Column 1: Website Audit */}
                      <div className="space-y-4">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Globe className="h-3 w-3" /> Website Audit
                        </div>
                        <div className="space-y-3">
                          <AuditRow label="Status" value={biz.websiteStatus ?? '—'} ok={biz.websiteStatus === 'ACTIVE'} />
                          <AuditRow label="SSL / HTTPS" value={biz.hasSSL ? 'Yes' : 'No'} ok={biz.hasSSL ?? false} />
                          <AuditRow label="Page Title" value={biz.hasTitle ? 'Valid' : 'Missing'} ok={biz.hasTitle ?? false} />
                          <AuditRow label="Meta Desc." value={biz.hasMeta ? 'Valid' : 'Missing'} ok={biz.hasMeta ?? false} />
                          <AuditRow label="Language" value={biz.language?.toUpperCase() ?? 'Not detected'} />
                          <AuditRow label="Tech Stack" value={biz.techStack ?? 'Unknown'} />
                        </div>
                      </div>

                      {/* Column 2: Opportunity & BA Insights */}
                      <div className="space-y-4">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Target className="h-3 w-3" /> Opportunity Insight
                        </div>
                        <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2 shadow-inner">
                          <div className="text-sm font-bold text-white uppercase tracking-tight">{biz.opportunity || 'General Opportunity'}</div>
                          <p className="text-xs text-zinc-400 font-semibold leading-relaxed italic">
                            {biz.leadReason || 'Analysis protocol pending deeper site indexing…'}
                          </p>
                        </div>
                      </div>

                      {/* Column 3: Reputation & Sentiment */}
                      <div className="space-y-4">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                          <Star className="h-3 w-3" /> Review Sentiment
                        </div>
                        <div className="space-y-3 text-xs">
                          <div className="flex justify-between text-zinc-400">
                            <span>Google Rating</span>
                            <span className="text-amber-400 font-bold">{biz.rating?.toFixed(1) ?? '—'} / 5</span>
                          </div>
                          <div className="flex justify-between text-zinc-400">
                            <span>Sentiment Score</span>
                            <ScoreBadge score={biz.sentimentScore} size="sm" />
                          </div>
                          <div className="flex justify-between text-zinc-400 italic">
                            <span>Lead Proof</span>
                            <span className="text-zinc-500">{biz.reviewCount ?? 0} total interactions</span>
                          </div>
                        </div>
                      </div>

                      {/* Column 4: Scoring & Actions */}
                      <div className="space-y-4">
                        <div className="text-[10px] font-bold text-rose-500 uppercase tracking-widest italic flex items-center justify-between">
                          <span>{biz.priority} PRIORITY</span>
                          {biz.isHotLead && <span className="text-[9px] bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/30">HOT_LEAD</span>}
                        </div>
                        <div className="space-y-3">
                          <ScoreBar label="Rating (40%)" value={Math.round(((biz.rating ?? 0) / 5) * 100)} color="bg-amber-500" />
                          <ScoreBar label="Presence (30%)" value={biz.websiteStatus === 'ACTIVE' ? 70 : 0} color="bg-blue-500" />
                          <ScoreBar label="SEO (30%)" value={biz.seoScore ?? 0} color="bg-purple-500" />
                          <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
                            <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest italic">Total Score</span>
                            <ScoreBadge score={biz.businessScore} />
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* Full Width Visibility/Message Section */}
                    <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                       {/* Responsiveness Proof */}
                       <div className="space-y-4">
                          <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1.5 italic">
                            <Zap className="h-2.5 w-2.5 text-blue-500" /> Responsiveness Hub: LIVE_CAPTURE
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                              <span className="text-[8px] font-bold text-zinc-600 uppercase tracking-tighter">💻 Desktop</span>
                              <div className="relative group overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 aspect-video">
                                {biz.screenshotDesktop || biz.websiteScreenshot ? (
                                  <img src={biz.screenshotDesktop || biz.websiteScreenshot || ''} className="w-full h-full object-cover object-top opacity-60 group-hover:opacity-100 transition-all cursor-zoom-in" onClick={() => window.open(biz.screenshotDesktop || biz.websiteScreenshot || '', '_blank')} />
                                ) : <div className="absolute inset-0 flex items-center justify-center text-[7px] text-zinc-700 font-bold">N/A</div>}
                              </div>
                            </div>
                            <div className="space-y-1.5">
                              <span className="text-[8px] font-bold text-zinc-600 uppercase tracking-tighter">📟 Tablet</span>
                              <div className="relative group overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 aspect-[4/3]">
                                {biz.screenshotTablet ? (
                                  <img src={biz.screenshotTablet} className="w-full h-full object-cover object-top opacity-60 group-hover:opacity-100 transition-all cursor-zoom-in" onClick={() => window.open(biz.screenshotTablet || '', '_blank')} />
                                ) : <div className="absolute inset-0 flex items-center justify-center text-[7px] text-zinc-700 font-bold italic">WAITING</div>}
                              </div>
                            </div>
                            <div className="space-y-1.5">
                              <span className="text-[8px] font-bold text-zinc-600 uppercase tracking-tighter">📱 Mobile</span>
                              <div className="relative group overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 aspect-[9/16]">
                                {biz.screenshotMobile ? (
                                  <img src={biz.screenshotMobile} className="w-full h-full object-cover object-top opacity-60 group-hover:opacity-100 transition-all cursor-zoom-in" onClick={() => window.open(biz.screenshotMobile || '', '_blank')} />
                                ) : <div className="absolute inset-0 flex items-center justify-center text-[7px] text-zinc-700 font-bold italic">WAITING</div>}
                              </div>
                            </div>
                          </div>
                       </div>

                       {/* Outreach Message */}
                       <div className="space-y-4">
                          <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                            <MessageSquare className="h-3 w-3" /> Generated Outreach Protocol
                          </div>
                          {biz.message ? (
                            <div className="text-xs text-zinc-400 leading-relaxed bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-inner italic">
                              "{biz.message}"
                            </div>
                          ) : (
                            <div className="text-[10px] text-zinc-600 uppercase italic">Awaiting analysis to finalize message strategy…</div>
                          )}
                          <div className="flex flex-col sm:flex-row gap-3 pt-2">
                             <div className="flex-1">
                               <BusinessContactActions 
                                 businessId={biz.id}
                                 businessName={biz.name}
                                 phone={biz.phone}
                                 isLead={biz.status === 'LEAD'}
                                 leadStatus={biz.leadStatus}
                                 leadValue={biz.leadValue}
                                 priority={biz.priority}
                                 variant="default"
                               />
                             </div>
                             <div className="flex items-end gap-2 shrink-0">
                               <AnalyzeButton businessId={biz.id} onDone={fetchData} />
                               <Link href={`/business/${biz.slug}`} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider h-12 md:h-14 px-6 rounded-xl md:rounded-2xl border border-zinc-800 text-zinc-400 hover:border-zinc-500 transition-all">
                                 <ArrowUpRight className="h-3.5 w-3.5" /> Profile
                               </Link>
                             </div>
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

      <Modal 
        isOpen={!!timelineBusinessId} 
        onClose={() => setTimelineBusinessId(null)}
        title="Asset Intelligence Timeline"
        description="Full lifecycle history and manual interaction logs"
      >
        {timelineBusinessId && <BusinessTimeline businessId={timelineBusinessId} />}
      </Modal>
      
      {/* Latest Timeline Section */}
      <div className="mt-8">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <History className="h-5 w-5 text-amber-500" />
              <h3 className="text-lg font-bold text-white">Latest Timeline Activities</h3>
              <span className="text-xs text-zinc-500 uppercase tracking-widest">Recent Events</span>
            </div>
            <button
              onClick={() => fetchLatestTimeline()}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-xs text-zinc-400 hover:text-white hover:border-zinc-600 transition-all"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
          
          {latestTimelineLoading ? (
            <div className="flex items-center justify-center py-8 text-zinc-500 text-sm">
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              Loading latest timeline...
            </div>
          ) : latestTimeline.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-zinc-600 gap-3">
              <History className="h-6 w-6" />
              <p className="text-sm font-bold uppercase tracking-widest">No recent timeline activities</p>
              <p className="text-xs text-zinc-500">Timeline events will appear here when businesses are processed</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {latestTimeline.map((event, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-zinc-800/50 border border-zinc-700 rounded-lg">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center">
                    {getTimelineIcon(event.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="text-sm font-bold text-white truncate">{event.businessName}</h4>
                      <span className="text-xs text-zinc-500 whitespace-nowrap">
                        {format(new Date(event.createdAt), 'MMM dd, HH:mm')}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mb-1">{event.content}</p>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={cn(
                        "px-2 py-0.5 rounded border font-medium",
                        getTimelineTypeColor(event.type, event.content)
                      )}>
                        {event.type}
                      </span>
                      {event.source && (
                        <span className="text-zinc-500">Source: {event.source}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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
  const display = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : (value ?? '—');
  const isGood = ok !== undefined ? ok : typeof value === 'boolean' ? value : null;
  return (
    <div className="flex justify-between text-xs text-zinc-400">
      <span>{label}</span>
      <span className={cn(
        'font-bold',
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
      <div className="flex justify-between text-[9px] text-zinc-500 uppercase font-bold tracking-tight">
        <span>{label}</span>
        <span>{value}%</span>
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
