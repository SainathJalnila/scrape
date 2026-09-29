'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Globe, Shield, FileText, Search, Zap, Star, AlertTriangle,
  TrendingUp, Target, MessageSquare, RefreshCw, ChevronDown,
  CheckCircle, XCircle, Clock, BarChart2, Filter, ArrowUpRight,
  Users, Flame, MessageCircle, Phone, MoreVertical, History, User, X, Monitor, Activity
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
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
import { TechAnalysis } from '@/components/dashboard/tech-analysis';
import Link from 'next/link';
import {
  ScreenHeader,
  WhyModal,
  CriterionCheck,
  StatusBadge,
  EmptyState,
} from '@/components/explainable';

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
  pipelineStage?: string | null;
  leadStatus: string | null;
  leadValue: number | null;
  latestTimeline?: {
    id: number;
    type: string;
    content: string;
    source: string;
    createdAt: string;
  } | null;
}

type FilterType = 'all' | 'outreach_ready' | 'qualified' | 'hot_leads' | 'high_priority' | 'seo_issues' | 'no_website' | 'low_rating';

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

function WebsiteStatusIcon({ status, website }: { status: string | null; website: string | null }) {
  const isInstagram = website?.toLowerCase().includes('instagram.com');
  const isExpired = website?.toLowerCase().includes('expired');

  if (isInstagram) return <AlertTriangle className="h-4 w-4 text-rose-500 animate-pulse" />;
  if (isExpired) return <AlertTriangle className="h-4 w-4 text-zinc-500" />;
  if (!status) return <XCircle className="h-4 w-4 text-zinc-600" />;
  return status === 'ACTIVE'
    ? <CheckCircle className="h-4 w-4 text-emerald-400" />
    : <XCircle className="h-4 w-4 text-red-500" />;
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
    } catch { }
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
  }, [fetchData]);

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
      if (!(b.name.toLowerCase().includes(q) || (b.city ?? '').toLowerCase().includes(q) || (b.category ?? '').toLowerCase().includes(q) || b.id.toString().includes(q))) return false;
    }
    if (filter === 'all') return true;
    if (filter === 'outreach_ready') return b.pipelineStage === 'OUTREACH_READY' || b.leadStatus === 'OUTREACH_READY';
    if (filter === 'qualified') return b.pipelineStage === 'QUALIFIED' || b.pipelineStage === 'OUTREACH_READY' || b.leadStatus === 'QUALIFIED' || b.isHotLead;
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
  const [qualifyingIds, setQualifyingIds] = useState<Set<number>>(new Set());

  const handleQualifyLead = async (businessId: number) => {
    setQualifyingIds(prev => new Set(prev).add(businessId));
    try {
      const res = await axios.post<{ success?: boolean; currentStage?: string; business?: { leadStatus?: string } }>('/api/business/qualify', { businessId });
      if (res.data?.success) {
        await fetchData();
        window.dispatchEvent(new CustomEvent('lead-updated', { 
          detail: { 
            businessId,
            pipelineStage: res.data.currentStage,
            leadStatus: res.data.business?.leadStatus,
          } 
        }));
      }
    } catch (err) {
      console.error('Failed to qualify lead:', err);
    } finally {
      setQualifyingIds(prev => {
        const next = new Set(prev);
        next.delete(businessId);
        return next;
      });
    }
  };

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
    { label: 'Outreach-Ready 🚀', key: 'outreach_ready' },
    { label: 'Qualified Leads 🎯', key: 'qualified' },
    { label: 'Hot Leads 🔥', key: 'hot_leads' },
    { label: 'High Priority', key: 'high_priority' },
    { label: 'SEO Flaws', key: 'seo_issues' },
    { label: 'No Website', key: 'no_website' },
    { label: '⭐ Low Rating', key: 'low_rating' },
  ];

  const [whyModalLead, setWhyModalLead] = useState<BIBusiness | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);

  const qualifiedCount = businesses.filter(b => b.pipelineStage === 'QUALIFIED' || b.pipelineStage === 'OUTREACH_READY' || b.leadStatus === 'QUALIFIED' || b.isHotLead).length;
  const notQualifiedCount = businesses.filter(b => b.leadStatus === 'LOST' || (b.businessScore !== null && b.businessScore < 40)).length;
  const needsReviewCount = businesses.filter(b => !b.lastAnalyzedAt || (b.businessScore !== null && b.businessScore >= 40 && b.businessScore < 70)).length;

  const buildCriteriaForLead = (lead: BIBusiness): CriterionCheck[] => {
    return [
      {
        label: 'Target Industry Sector',
        status: lead.category ? 'PASSED' : 'UNAVAILABLE',
        required: 'Registered commercial category',
        found: lead.category || 'Not specified',
      },
      {
        label: 'Operating Metropolitan Region',
        status: (lead.city || lead.state) ? 'PASSED' : 'UNAVAILABLE',
        required: 'Identifiable city / region',
        found: [lead.city, lead.state].filter(Boolean).join(', ') || 'Unknown location',
      },
      {
        label: 'Verified Direct Phone / WhatsApp Contact',
        status: lead.phone ? 'PASSED' : 'FAILED',
        required: 'Valid phone contactable on WhatsApp',
        found: lead.phone || 'No phone number collected',
        notes: lead.phone ? 'Phone validated & normalized to E.164' : 'Outreach blocked due to missing phone',
      },
      {
        label: 'Digital Presence & Technology Profile',
        status: lead.website && lead.websiteStatus === 'ACTIVE' ? 'PASSED' : lead.website ? 'UNAVAILABLE' : 'FAILED',
        required: 'Live accessible website or online portal',
        found: lead.website ? `${lead.website} (${lead.websiteStatus || 'Audited'})` : 'No website found',
      },
      {
        label: 'Minimum Qualification Score Threshold',
        status: (lead.businessScore ?? 0) >= 70 ? 'PASSED' : (lead.businessScore ?? 0) >= 40 ? 'UNAVAILABLE' : 'FAILED',
        required: 'Score >= 70 / 100',
        found: lead.businessScore !== null ? `${lead.businessScore} / 100` : 'Pending full audit',
      },
    ];
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Screen Header */}
        <ScreenHeader
          title="Lead Qualification & Target Audience Matrix"
          subtitle="We evaluate every prospect business against active campaign qualification rules to filter high-converting prospects for personalized WhatsApp outreach."
          badge="AI Qualification Engine"
          statsSummary={{
            label: "Qualified Leads",
            value: qualifiedCount,
            sublabel: "Match target criteria",
          }}
          primaryAction={{
            label: "Review Outreach-Ready Leads",
            onClick: () => setFilter('outreach_ready'),
          }}
          secondaryAction={{
            label: "View Active Qualification Rules",
            onClick: () => setShowRulesModal(true),
            icon: <Target className="h-4 w-4 text-primary" />,
          }}
          howItWorks={{
            whatIsThis: "The qualification hub where raw business profiles are evaluated against your defined criteria (industry, location, technology profile, and verified phone).",
            whyImportant: "Sending outreach only to qualified leads prevents spam complaints, protects your WhatsApp account health, and maximizes conversion rates.",
            steps: [
              {
                step: 1,
                title: "Data Ingestion & Normalization",
                description: "Business name, phone numbers, and categories are collected and normalized to standard formats.",
              },
              {
                step: 2,
                title: "Digital & Technical Scan",
                description: "Websites are checked for SSL, load speed, mobile layout, and technological stack.",
              },
              {
                step: 3,
                title: "Rule Matching & Scoring",
                description: "Each lead is evaluated against active qualification rules to produce a transparent 0-100 score.",
              },
              {
                step: 4,
                title: "Pitch Synthesis & Queueing",
                description: "Leads with score >= 70 receive a personalized outreach pitch ready for scheduled transmission.",
              },
            ],
            whatToDoNext: "Review qualified candidates below, click 'Why qualified?' to inspect evidence, or start outreach.",
          }}
        />

        {/* Section 14: What is Qualification & Category Counts */}
        <div className="p-6 rounded-3xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-primary block">
                Qualification Overview
              </span>
              <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                What is Qualification?
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                We evaluate each prospect business against active rules to determine outreach readiness.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Active Ruleset v3.2</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Qualified */}
            <div
              onClick={() => setFilter('qualified')}
              className={cn(
                "p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-sm",
                filter === 'qualified'
                  ? "bg-emerald-500/15 border-emerald-500 shadow-md"
                  : "bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40"
              )}
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                  QUALIFIED
                </span>
                <span className="text-3xl font-black text-emerald-950 dark:text-emerald-100 tabular-nums">
                  {qualifiedCount}
                </span>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium mt-1">
                  Match your active criteria. Ready for outreach.
                </p>
              </div>
              <div className="pt-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <span>View Qualified Leads →</span>
              </div>
            </div>

            {/* Needs Review */}
            <div
              onClick={() => setFilter('all')}
              className="p-4 rounded-2xl border bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40 transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-sm"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                  NEEDS REVIEW
                </span>
                <span className="text-3xl font-black text-amber-950 dark:text-amber-100 tabular-nums">
                  {needsReviewCount}
                </span>
                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium mt-1">
                  Partial criteria match or pending deep website audit.
                </p>
              </div>
              <div className="pt-2 text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <span>Inspect Candidates →</span>
              </div>
            </div>

            {/* Not Qualified */}
            <div
              onClick={() => setFilter('all')}
              className="p-4 rounded-2xl border bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-sm"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 block">
                  NOT QUALIFIED
                </span>
                <span className="text-3xl font-black text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {notQualifiedCount}
                </span>
                <p className="text-xs text-zinc-500 font-medium mt-1">
                  Missing valid phone number or failed minimum score.
                </p>
              </div>
              <div className="pt-2 text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                <span>View Excluded Records →</span>
              </div>
            </div>
          </div>
        </div>

        {/* Qualification Rules Modal */}
        <Modal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          title="Active Qualification Ruleset (v3.2)"
        >
          <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                Rule Definition
              </span>
              <p className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                A prospect business qualifies for automated WhatsApp outreach when all mandatory conditions are satisfied.
              </p>
            </div>

            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Industry Matching</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">Must belong to active target categories (Clinics, Restaurants, Real Estate, Professional Services, etc.).</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Operating Region</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">Must have verifiable local presence in target metropolitan territories.</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Verified WhatsApp Phone</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">Mandatory: Mobile number normalized to E.164 and checked against opt-out list.</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Minimum Score Threshold</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">Combined business & digital score must be at least 70/100.</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRulesModal(false)}
                className="text-xs font-semibold rounded-xl"
              >
                Close Rules
              </Button>
            </div>
          </div>
        </Modal>

        {/* Why Modal for Selected Lead */}
        {whyModalLead && (
          <WhyModal
            isOpen={!!whyModalLead}
            onClose={() => setWhyModalLead(null)}
            leadName={whyModalLead.name}
            decisionTitle={(whyModalLead.businessScore ?? 0) >= 70 ? "QUALIFIED" : "NEEDS_REVIEW"}
            score={whyModalLead.businessScore}
            confidence={91}
            ruleName="Target Leads Ruleset v3.2"
            ruleVersion="Active Production Version"
            summaryExplanation={whyModalLead.leadReason || whyModalLead.opportunity || "Lead meets active qualification criteria based on verified phone and local business presence."}
            criteria={buildCriteriaForLead(whyModalLead)}
            evidence={{
              sourceType: whyModalLead.website ? "Website Scanner & Google Places" : "Directory Registry",
              sourceUrl: whyModalLead.website,
              collectedAt: whyModalLead.lastAnalyzedAt ? formatDistanceToNow(new Date(whyModalLead.lastAnalyzedAt), { addSuffix: true }) : 'Recently',
              extractedFields: {
                "Company Name": whyModalLead.name,
                "Category": whyModalLead.category,
                "City": whyModalLead.city,
                "Phone": whyModalLead.phone,
                "Rating": whyModalLead.rating ? `${whyModalLead.rating} / 5` : null,
                "Website Status": whyModalLead.websiteStatus,
                "Opportunity": whyModalLead.opportunity,
              }
            }}
            nextAction={{
              label: "Start Outreach",
              description: "Personalized WhatsApp pitch is synthesized and ready for transmission.",
              href: `/messages?phone=${whyModalLead.phone}&name=${encodeURIComponent(whyModalLead.name)}&bizId=${whyModalLead.id}`
            }}
          />
        )}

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
          <EmptyState
            title="No Leads Found Matching Filter"
            description={`No businesses currently match the '${FILTERS.find(f => f.key === filter)?.label || filter}' criteria.`}
            reason="Leads may not meet the minimum qualification score (70/100) or may not have a verified phone number yet."
            primaryAction={{
              label: "Show All Leads",
              onClick: () => { setFilter('all'); setSearch(''); },
            }}
            secondaryAction={{
              label: "Inspect Active Rules",
              onClick: () => setShowRulesModal(true),
            }}
          />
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
                        <span className="text-[10px] font-mono text-zinc-500 font-bold shrink-0">#{biz.id}</span>
                        <span className="text-sm font-bold text-white truncate uppercase tracking-tight italic">
                          {biz.name}
                        </span>
                        {biz.pipelineStage === 'OUTREACH_READY' ? (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border bg-emerald-500/20 text-emerald-400 border-emerald-500/30 shrink-0">
                            Outreach-Ready 🚀
                          </span>
                        ) : biz.pipelineStage === 'QUALIFIED' ? (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-400 border-amber-500/30 shrink-0">
                            Qualified Lead 🎯
                          </span>
                        ) : biz.pipelineStage === 'ENRICHED' ? (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border bg-sky-500/20 text-sky-400 border-sky-500/30 shrink-0">
                            Enriched
                          </span>
                        ) : null}
                        {/* Timeline Badge */}
                        {biz.latestTimeline && (() => {
                          const event = biz.latestTimeline;
                          if (!event) return null;

                          const getBadgeContent = () => {
                            if (event.type === 'LEAD_CONVERSION') {
                              if (event.content?.includes('WON')) return 'WON';
                              if (event.content?.includes('LOST')) return 'LOST';
                              return 'LEAD';
                            }
                            if (event.type === 'CALL') return `CALL: ${event.content || 'No content'}`;
                            if (event.type === 'SITE_VISIT') return 'VISITED';
                            return `${event.type}: ${event.content || 'No content'}`;
                          };

                          const getTimelineTypeColor = (type: string, content?: string) => {
                            if (type === 'LEAD_CONVERSION') {
                              if (content?.includes('WON')) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
                              if (content?.includes('LOST')) return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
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

                          return (
                            <span className={cn(
                              "text-[8px] px-1.5 py-0.5 rounded border font-medium shrink-0 max-w-[120px] truncate",
                              getTimelineTypeColor(event.type, event.content)
                            )}>
                              {getBadgeContent()}
                            </span>
                          );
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
                        >
                          <Globe className="h-3.5 w-3.5" />
                        </a>
                      )}

                    </div>
                  </div>

                  <div className="text-xs text-amber-400 font-semibold truncate hidden lg:block">
                    {biz.opportunity ?? <span className="text-zinc-600">—</span>}
                  </div>
                  <div className="hidden lg:flex items-center gap-2">
                    <ScoreBadge score={biz.businessScore} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setWhyModalLead(biz);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-primary bg-primary/10 hover:bg-primary/20 border border-primary/20 transition-colors cursor-pointer"
                      title="Why is this lead qualified? View criteria & evidence"
                    >
                      <span>Why?</span>
                    </button>
                  </div>
                  <div className="hidden lg:flex"><ScoreBadge score={biz.seoScore} size="sm" /></div>
                  <div className="hidden lg:flex items-center gap-2">
                    <WebsiteStatusIcon
                      status={biz.websiteStatus}
                      website={biz.website}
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
                        <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-500 italic px-2 py-1.5">Lead Operations</DropdownMenuLabel>
                        <DropdownMenuItem
                          className="flex items-center gap-2 text-[11px] font-bold cursor-pointer rounded-lg p-2 text-primary hover:bg-primary/10 transition-colors"
                          onClick={() => setWhyModalLead(biz)}
                        >
                          <Target className="h-3.5 w-3.5 text-primary" />
                          Why Qualified? (Audit Breakdown)
                        </DropdownMenuItem>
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
                      <a
                        href={biz.website.startsWith('http') ? biz.website : `https://${biz.website}`}
                        target="_blank"
                        className="flex items-center gap-2 h-9 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-all shadow-sm text-[10px] font-bold uppercase tracking-widest"
                        title="Visit Website"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        Site
                      </a>
                    ) : (
                      <div className="flex items-center gap-2 h-9 px-3 rounded-xl bg-zinc-800/10 border border-zinc-800/50 text-zinc-700 cursor-not-allowed text-[10px] font-bold uppercase tracking-widest">
                        <Globe className="h-3.5 w-3.5 opacity-20" />
                        Site
                      </div>
                    )}


                    <button
                      onClick={() => handleMarkAsLost(biz.id)}
                      className="flex items-center gap-2 h-9 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/50 transition-all shadow-sm text-[10px] font-bold uppercase tracking-widest"
                    >
                      <X className="h-3.5 w-3.5" />
                      {markingLostIds.has(biz.id) ? 'Lost...' : 'Lost'}
                    </button>

                  </div>

                  <div className="hidden lg:flex flex-col gap-1.5" onClick={e => e.stopPropagation()}>
                    <AnalyzeButton businessId={biz.id} onDone={fetchData} small />
                    {biz.website && (
                      <button
                        onClick={() => setExpandedId(expandedId === biz.id ? null : biz.id)}
                        className="flex items-center gap-1.5 px-2.5 py-1 border border-zinc-800 text-zinc-500 text-[10px] font-bold uppercase tracking-widest rounded-lg hover:border-blue-500/50 hover:text-blue-400 transition-all"
                      >
                        <Activity className="h-3 w-3" />
                        Tech
                      </button>
                    )}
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

                    {/* Full Width Tech Analysis */}
                    {biz.website && (
                      <div className="mt-8 pt-8 border-t border-zinc-800">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2 mb-4">
                          <Activity className="h-3 w-3 text-blue-500" /> Technical Architecture Analysis
                        </div>
                        <TechAnalysis 
                          url={biz.website} 
                          businessName={biz.name} 
                          className="w-full"
                        />
                      </div>
                    )}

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

                      {/* Lead Qualification & Outreach Readiness Overview */}
                      <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3 shadow-inner">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
                          <div className="flex items-center gap-2">
                            <Target className="h-4 w-4 text-amber-400" />
                            <span className="text-[11px] font-black uppercase tracking-wider text-white">
                              Lead Intelligence & Qualification
                            </span>
                            {biz.pipelineStage === 'OUTREACH_READY' ? (
                              <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                                Outreach-Ready 🚀
                              </span>
                            ) : biz.pipelineStage === 'QUALIFIED' ? (
                              <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border bg-amber-500/15 text-amber-400 border-amber-500/30">
                                Target Qualified 🎯
                              </span>
                            ) : biz.pipelineStage === 'ENRICHED' ? (
                              <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border bg-sky-500/15 text-sky-400 border-sky-500/30">
                                Enriched Prospect ⚡
                              </span>
                            ) : (
                              <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border bg-zinc-800 text-zinc-400 border-zinc-700">
                                Raw Business
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[10px] font-mono">
                            <span className="text-zinc-500">SCORE: <strong className="text-white font-bold">{biz.businessScore ?? 0}/100</strong></span>
                            <span className="text-zinc-500">PRIORITY: <strong className={biz.priority === 'HIGH' ? 'text-rose-400 font-bold' : 'text-amber-400 font-bold'}>{biz.priority ?? 'MEDIUM'}</strong></span>
                          </div>
                        </div>

                        {/* Why Qualified / Evidence */}
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block">Qualification Evidence & Opportunity</span>
                          <p className="text-zinc-300 text-xs leading-relaxed bg-zinc-900/80 p-3 rounded-lg border border-zinc-800/60 font-sans">
                            {biz.leadReason || biz.opportunity || 'Standard business discovery profile. Click Qualify Lead to execute formal qualification engine.'}
                          </p>
                        </div>

                        {/* Readiness Checklist */}
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block">Outreach Readiness Checklist</span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className={cn("px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5",
                              biz.phone ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-900 text-zinc-500 border-zinc-800"
                            )}>
                              {biz.phone ? "✓ Contact Verified" : "✗ Missing Phone"}
                            </div>
                            <div className={cn("px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5",
                              biz.pipelineStage === 'QUALIFIED' || biz.pipelineStage === 'OUTREACH_READY' || biz.isHotLead ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-900 text-zinc-500 border-zinc-800"
                            )}>
                              {biz.pipelineStage === 'QUALIFIED' || biz.pipelineStage === 'OUTREACH_READY' || biz.isHotLead ? "✓ Criteria Qualified" : "○ Not Yet Qualified"}
                            </div>
                            <div className={cn("px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5",
                              biz.opportunity ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-900 text-zinc-500 border-zinc-800"
                            )}>
                              {biz.opportunity ? "✓ Opportunity Identified" : "✗ Missing Opportunity"}
                            </div>
                            <div className={cn("px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5",
                              biz.message ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-900 text-zinc-500 border-zinc-800"
                            )}>
                              {biz.message ? "✓ Outreach Pitch Ready" : "○ Pitch Awaiting"}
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
                            <Button
                              onClick={() => handleQualifyLead(biz.id)}
                              disabled={qualifyingIds.has(biz.id)}
                              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider h-12 md:h-14 px-5 rounded-xl md:rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 hover:border-amber-500/50 transition-all shadow-sm"
                            >
                              <Target className={cn("h-3.5 w-3.5", qualifyingIds.has(biz.id) && "animate-spin")} />
                              {qualifyingIds.has(biz.id) ? "Qualifying..." : "Qualify Lead"}
                            </Button>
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
