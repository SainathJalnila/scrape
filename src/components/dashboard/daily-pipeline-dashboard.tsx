'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Play,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Send,
  Users,
  Target,
  DollarSign,
  MessageSquare,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  FileText,
  Copy,
  Check,
  Info,
  ExternalLink,
  SlidersHorizontal
} from 'lucide-react';
import {
  ScreenHeader,
  StatusBadge,
  ErrorState,
  RunFailureDiagnosticsModal,
  parseRunFailure,
  type PipelineRunDetail
} from '@/components/explainable';

interface DailyRun {
  id: string;
  tenantId: string;
  date: string;
  status: string;
  currentStage: string;
  target: number;
  existingQualified?: number;
  newQualified?: number;
  remainingRequired?: number;
  qualificationRate?: number;
  targetStatus?: string;
  stopReason?: string;
  maxBusinesses?: number;
  maxPages?: number;
  maxSources?: number;
  maxRuntime?: number;
  allowPartialOutreach?: boolean;
  discovered: number;
  scraped: number;
  analyzed: number;
  qualified: number;
  whatsappChecked?: number;
  whatsappAvailable?: number;
  whatsappUnavailable?: number;
  sendable?: number;
  selected: number;
  generated: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  opportunities: number;
  customers: number;
  revenue: number;
  failed: number;
  blocked: number;
  skipped: number;
  campaignId?: string;
  startedAt: string;
  completedAt?: string;
  checkpoints?: Array<{ checkpoint: string; timestamp: string; metadata?: any }>;
  error?: string | null;
  metadata?: any;
}

export function DailyPipelineDashboard() {
  const [todayRun, setTodayRun] = useState<DailyRun | null>(null);
  const [historyRuns, setHistoryRuns] = useState<DailyRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [runTarget, setRunTarget] = useState(10);
  const [maxBusinesses, setMaxBusinesses] = useState(500);
  const [maxPages, setMaxPages] = useState(20);
  const [maxRuntime, setMaxRuntime] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [allowPartialOutreach, setAllowPartialOutreach] = useState(false);
  const [enableBackfill, setEnableBackfill] = useState(false);
  const [forceRun, setForceRun] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showWhyModal, setShowWhyModal] = useState(false);
  const [showSourceProgress, setShowSourceProgress] = useState(false);
  const [selectedRunForDiagnostics, setSelectedRunForDiagnostics] = useState<PipelineRunDetail | null>(null);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      const [todayRes, runsRes] = await Promise.all([
        fetch('/api/pipeline/daily/trigger'),
        fetch('/api/pipeline/daily/runs?limit=10'),
      ]);

      const todayData = await todayRes.json();
      if (todayData.success && todayData.data?.todayRun) {
        setTodayRun(todayData.data.todayRun);
      } else {
        setTodayRun(null);
      }

      const runsData = await runsRes.json();
      if (runsData.success && Array.isArray(runsData.data)) {
        setHistoryRuns(runsData.data);
      }
    } catch (e) {
      console.error('Failed to load daily pipeline status:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleTriggerRun = async () => {
    try {
      setTriggering(true);
      const res = await fetch('/api/pipeline/daily/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: runTarget,
          dailyQualifiedLeadTarget: runTarget,
          maxBusinessesToScrapePerRun: maxBusinesses,
          maxPagesPerRun: maxPages,
          maxPipelineRuntimeMinutes: maxRuntime,
          maxScrapeAttemptsPerSource: maxAttempts,
          allowPartialOutreach,
          force: forceRun,
          enableDailyBackfill: enableBackfill,
          testMode,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowConfigModal(false);
        await fetchStatus();
      } else {
        alert(`Pipeline trigger failed: ${data.error?.message || 'Unknown error'}`);
      }
    } catch (err: any) {
      alert(`Trigger failed: ${err.message}`);
    } finally {
      setTriggering(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20 animate-pulse">
            <RotateCw className="w-3.5 h-3.5 animate-spin" /> RUNNING
          </span>
        );
      case 'PARTIAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3.5 h-3.5" /> PARTIAL
          </span>
        );
      case 'BLOCKED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <ShieldAlert className="w-3.5 h-3.5" /> BLOCKED
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
            <XCircle className="w-3.5 h-3.5" /> FAILED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
            <Clock className="w-3.5 h-3.5" /> {status || 'PENDING'}
          </span>
        );
    }
  };

  const generateSummaryText = (run: DailyRun) => {
    return [
      'Daily Outreach Summary (P6.3 Qualified ≠ Sendable Architecture)',
      '',
      `Target: ${run.target}`,
      `Discovered: ${run.discovered}`,
      `Scraped: ${run.scraped}`,
      `Analyzed: ${run.analyzed}`,
      `Qualified: ${run.qualified}`,
      `WhatsApp Checked: ${run.whatsappChecked ?? run.qualified}`,
      `WhatsApp Available: ${run.whatsappAvailable ?? run.selected}`,
      `WhatsApp Unavailable: ${run.whatsappUnavailable ?? 0}`,
      `Sendable Qualified: ${run.sendable ?? run.selected}`,
      `Selected for Outreach: ${run.selected}`,
      `Queued: ${run.queued}`,
      `Sent: ${run.sent}`,
      `Delivered: ${run.delivered}`,
      `Replies: ${run.replied}`,
      `Opportunities: ${run.opportunities}`,
      `Customers: ${run.customers}`,
      `Revenue: ₹${run.revenue.toLocaleString('en-IN')}`,
    ].join('\n');
  };

  const copySummary = (run: DailyRun) => {
    navigator.clipboard.writeText(generateSummaryText(run));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Screen Header with Business Flow */}
      <ScreenHeader
        title="Daily Lead Automation & WhatsApp Outreach"
        subtitle="Scheduled every morning at 10:00 AM IST: Searches until your daily qualified lead target is fulfilled (or safety limits reached), synthesizes personalized messages, and executes WhatsApp dispatches."
        badge="P5.13 Adaptive Target Engine"
        primaryAction={{
          label: triggering ? "Executing Daily Automation..." : "Run Daily Automation Now",
          onClick: () => setShowConfigModal(true),
          disabled: triggering,
          icon: triggering ? <RotateCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />,
        }}
        secondaryAction={{
          label: "Sync Status",
          onClick: () => fetchStatus(),
          icon: <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />,
        }}
        statsSummary={{
          label: "Today's Target Progress",
          value: todayRun ? `${todayRun.qualified} / ${todayRun.target} Qualified` : "Scheduled (10:00 AM)",
          sublabel: todayRun ? (todayRun.targetStatus === 'REACHED' ? 'Target Fulfilled ✓' : `Target: ${todayRun.targetStatus || todayRun.status}`) : "Waiting for trigger",
        }}
        howItWorks={{
          whatIsThis: "Adaptive daily lead generation and outreach engine that continues discovering, scraping, deduplicating, and qualifying businesses until your configured daily qualified target is fulfilled.",
          whyImportant: "Guarantees you receive your exact required volume of high-quality, verified leads every day without overscraping or sending unqualified contacts.",
          steps: [
            { step: 1, title: "Check Database", description: "Verifies if existing eligible qualified leads in your CRM can already fulfill the target without scraping." },
            { step: 2, title: "Calculate Shortage", description: "Determines remaining leads needed (Target - Existing Qualified = Shortage)." },
            { step: 3, title: "Adaptive Scraping", description: "Rotates sources & pages dynamically until shortage is fulfilled or safety caps are reached." },
            { step: 4, title: "Deduplicate & Analyze", description: "Removes duplicates, checks blocklists, and executes deep technical & SEO analysis." },
            { step: 5, title: "Qualify & Recalculate", description: "Scores candidates against campaign criteria and recalculates target status in real-time." },
            { step: 6, title: "Deterministic Selection", description: "Selects the exact target count prioritized by score, opportunity evidence, and phone validity." },
            { step: 7, title: "Personalized Outreach", description: "Generates high-converting WhatsApp pitches and schedules dispatches during business hours." },
          ],
          whatToDoNext: "Review today's target fulfillment card below, inspect source rotation progress, or click 'Run Daily Automation Now' to trigger a run.",
        }}
      />

      {/* Today's Run Hero Card */}
      {todayRun ? (() => {
        const todayFailure = parseRunFailure(todayRun);
        const isTargetReached = todayRun.targetStatus === 'REACHED' || todayRun.qualified >= todayRun.target;

        return (
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-semibold text-zinc-400">Today&apos;s Run:</span>
                  <span className="text-sm font-mono text-zinc-200 font-bold">{todayRun.date}</span>
                  {getStatusBadge(todayRun.status)}
                  {todayRun.targetStatus && (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      todayRun.targetStatus === 'REACHED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : todayRun.targetStatus === 'PARTIAL'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
                    }`}>
                      <Target className="w-3 h-3" />
                      <span>Target: {todayRun.targetStatus}</span>
                    </span>
                  )}
                  {todayFailure.isFailed && (
                    <button
                      onClick={() => {
                        setSelectedRunForDiagnostics(todayRun);
                        setShowDiagnosticsModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 transition shadow-sm"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>Why Failed? ⓘ</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  Run ID: <code className="text-zinc-400">{todayRun.id}</code> · Started at {new Date(todayRun.startedAt).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata' })} IST
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href="/daily-pipeline/configuration"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 rounded-lg transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Configure Pipeline</span>
                </Link>

                <button
                  onClick={() => setShowWhyModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-300 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg transition"
                >
                  <Info className="w-3.5 h-3.5 text-blue-400" />
                  <span>{todayRun.status === 'RUNNING' ? 'Why Still Running?' : 'Why Stopped?'}</span>
                </button>

                <button
                  onClick={() => copySummary(todayRun)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSummary ? 'Copied!' : 'Copy Summary'}
                </button>
              </div>
            </div>

            {/* P5.13 TODAY'S LEAD TARGET HERO BANNER */}
            <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800/90 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Today&apos;s Qualified Lead Target
                    </span>
                  </div>
                  <h4 className="text-xl font-bold text-white flex items-center gap-2">
                    <span>{todayRun.target} Qualified Leads</span>
                    {isTargetReached && (
                      <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        TARGET REACHED ✓
                      </span>
                    )}
                  </h4>
                </div>

                <div className="text-right sm:text-right">
                  <div className="text-xs text-zinc-400">
                    Stage: <strong className="text-white">{todayRun.currentStage}</strong>
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Stop Reason: <code className="text-zinc-300 font-mono">{todayRun.stopReason || 'IN_PROGRESS'}</code>
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-zinc-300">
                    ██████ <strong className="text-white">{todayRun.qualified}</strong> / {todayRun.target} Qualified Leads
                  </span>
                  <span className={todayRun.remainingRequired && todayRun.remainingRequired > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                    {todayRun.remainingRequired && todayRun.remainingRequired > 0
                      ? `${todayRun.remainingRequired} still needed`
                      : 'Target Fulfilled ✓'}
                  </span>
                </div>
                <div className="h-3 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800 p-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isTargetReached
                        ? 'bg-emerald-500'
                        : 'bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-400'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((todayRun.qualified / Math.max(1, todayRun.target)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between text-[11px] text-zinc-400 pt-1">
                  <div>
                    Existing in DB: <strong className="text-zinc-200">{todayRun.existingQualified ?? todayRun.qualified}</strong>
                    {' · '}
                    New Discovered Today: <strong className="text-zinc-200">{todayRun.newQualified ?? 0}</strong>
                    {' · '}
                    Qualification Rate: <strong className="text-emerald-400">{(todayRun.qualificationRate ?? 0).toFixed(1)}%</strong>
                  </div>

                  <button
                    onClick={() => setShowSourceProgress(!showSourceProgress)}
                    className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    <span>{showSourceProgress ? 'Hide Scraping Progress' : 'View Scraping Progress'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Collapsible Source Progress Breakdown */}
              {showSourceProgress && (
                <div className="pt-3 border-t border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-300 uppercase tracking-wider">
                      Adaptive Source Rotation &amp; Discovery Breakdown
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Safety Caps: Max {todayRun.maxBusinesses ?? 500} Businesses · Max {todayRun.maxPages ?? 20} Pages · Max {todayRun.maxRuntime ?? 60}m
                    </span>
                  </div>

                  {todayRun.metadata?.sourceSummaries && todayRun.metadata.sourceSummaries.length > 0 ? (
                    <div className="overflow-x-auto rounded-xl border border-zinc-800">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-900 text-zinc-400 uppercase tracking-wider border-b border-zinc-800 font-semibold text-[11px]">
                          <tr>
                            <th className="px-3 py-2">Source</th>
                            <th className="px-3 py-2">Page</th>
                            <th className="px-3 py-2">Discovered</th>
                            <th className="px-3 py-2">New</th>
                            <th className="px-3 py-2">Duplicates</th>
                            <th className="px-3 py-2">Analyzed</th>
                            <th className="px-3 py-2">Qualified</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                          {todayRun.metadata.sourceSummaries.map((s: any, idx: number) => (
                            <tr key={idx} className="hover:bg-zinc-900/40">
                              <td className="px-3 py-2 font-medium text-white">{s.sourceName || s.sourceId}</td>
                              <td className="px-3 py-2 text-zinc-400 font-mono">#{s.page || 1}</td>
                              <td className="px-3 py-2">{s.businessesDiscovered ?? 0}</td>
                              <td className="px-3 py-2 text-emerald-400 font-semibold">{s.businessesNew ?? 0}</td>
                              <td className="px-3 py-2 text-zinc-500">{s.businessesDuplicates ?? 0}</td>
                              <td className="px-3 py-2 text-cyan-400">{s.businessesAnalyzed ?? 0}</td>
                              <td className="px-3 py-2 text-amber-400 font-bold">{s.businessesQualified ?? 0}</td>
                              <td className="px-3 py-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  s.status === 'SUCCESS' ? 'bg-emerald-500/10 text-emerald-400' :
                                  s.status === 'EXHAUSTED' ? 'bg-zinc-500/10 text-zinc-400' :
                                  'bg-rose-500/10 text-rose-400'
                                }`}>
                                  {s.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 italic py-2">
                      {todayRun.existingQualified && todayRun.existingQualified >= todayRun.target
                        ? "Target was fulfilled directly from existing database records. Zero external discovery scraping was required."
                        : "No source summaries recorded for this run."}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Failure & Blocked Explanation Banner */}
            {todayFailure.isFailed && (
              <div className="space-y-3">
                <ErrorState
                  title={todayFailure.title}
                  mainReason={todayFailure.mainReason}
                  affectedCount={todayFailure.affectedCount}
                  affectedEntity={todayFailure.affectedEntity}
                  troubleshootingTip={todayFailure.troubleshootingTip}
                  viewDetailsHref={todayFailure.actionHref}
                  viewDetailsLabel={todayFailure.actionLabel || 'Fix Configuration'}
                  onRetry={() => {
                    setForceRun(true);
                    handleTriggerRun();
                  }}
                  retrying={triggering}
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950 border border-rose-500/20 text-xs">
                  <div className="flex items-center gap-2 text-zinc-300">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>
                      Execution halted at <strong className="text-white">{todayFailure.stageName}</strong>. Dispatches were safely paused.
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedRunForDiagnostics(todayRun);
                      setShowDiagnosticsModal(true);
                    }}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold rounded-lg transition inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                  >
                    <span>View Full Diagnostics Breakdown</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* QUALIFIED ≠ SENDABLE Banner */}
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-400 font-semibold">
                <Info className="w-4 h-4 shrink-0" />
                <span>QUALIFIED ≠ SENDABLE: Only leads verified with an active WhatsApp session are eligible for outreach.</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                {todayRun.qualified} Qualified → 🟢 {todayRun.whatsappAvailable ?? todayRun.selected} Available (🔴 {todayRun.whatsappUnavailable ?? 0} Unavailable)
              </div>
            </div>

            {/* Primary Funnel Metrics (Target vs Qualified vs Verified vs Selected vs Sent) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Target</span>
                <div className="text-xl font-bold text-white mt-1">{todayRun.target}</div>
                <span className="text-[10px] text-zinc-500">Qualified goal</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Discovered</span>
                <div className="text-xl font-bold text-zinc-300 mt-1">{todayRun.discovered}</div>
                <span className="text-[10px] text-zinc-500">Scraped: {todayRun.scraped}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Analyzed</span>
                <div className="text-xl font-bold text-cyan-400 mt-1">{todayRun.analyzed}</div>
                <span className="text-[10px] text-zinc-500">Rate: {(todayRun.qualificationRate ?? 0).toFixed(1)}%</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Qualified</span>
                <div className="text-xl font-bold text-amber-400 mt-1">{todayRun.qualified}</div>
                <span className="text-[10px] text-zinc-500">Total qualified</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-emerald-500/30 bg-emerald-500/5">
                <span className="text-xs text-emerald-400">WA Available</span>
                <div className="text-xl font-bold text-emerald-400 mt-1">🟢 {todayRun.whatsappAvailable ?? todayRun.selected}</div>
                <span className="text-[10px] text-zinc-500">🔴 {todayRun.whatsappUnavailable ?? 0} unavail</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-blue-500/30 bg-blue-500/5">
                <span className="text-xs text-blue-400">Sendable</span>
                <div className="text-xl font-bold text-blue-400 mt-1">{todayRun.sendable ?? todayRun.selected}</div>
                <span className="text-[10px] text-zinc-500">Target eligible</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Selected</span>
                <div className="text-xl font-bold text-indigo-400 mt-1">{todayRun.selected}</div>
                <span className="text-[10px] text-zinc-500">Generated: {todayRun.generated}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
                <span className="text-xs text-zinc-400">Sent (WhatsApp)</span>
                <div className="text-xl font-bold text-emerald-400 mt-1">{todayRun.sent}</div>
                <span className="text-[10px] text-zinc-500">Queued: {todayRun.queued}</span>
              </div>
            </div>

            {/* Outcome & Analytics Progression */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Delivered</span>
                <div className="text-lg font-bold text-zinc-200 mt-0.5">{todayRun.delivered}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Read Receipts</span>
                <div className="text-lg font-bold text-blue-400 mt-0.5">{todayRun.read}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Inbound Replies</span>
                <div className="text-lg font-bold text-violet-400 mt-0.5">{todayRun.replied}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Opportunities</span>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">{todayRun.opportunities}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Customers</span>
                <div className="text-lg font-bold text-teal-400 mt-0.5">{todayRun.customers}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Pipeline Revenue</span>
                <div className="text-lg font-bold text-amber-400 mt-0.5">₹{todayRun.revenue.toLocaleString('en-IN')}</div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800/60">
                <span className="text-xs text-zinc-400">Failed / Skipped</span>
                <div className="text-lg font-bold text-rose-400 mt-0.5">
                  {todayRun.failed} <span className="text-xs font-normal text-zinc-500">/ {todayRun.skipped}</span>
                </div>
              </div>
            </div>

            {/* Formatted Summary Block */}
            <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-primary" /> Daily Outreach Summary
                </span>
              </div>
              <pre className="font-mono text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                {generateSummaryText(todayRun)}
              </pre>
            </div>
          </div>
        );
      })() : (
        <div className="p-10 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-center space-y-4">
          <Clock className="w-10 h-10 text-zinc-500 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-zinc-200">No Run Recorded Yet for Today</h3>
            <p className="text-xs text-zinc-400 mt-1">
              The automated daily outreach scheduler triggers at 10:00 AM IST, or you can trigger an adaptive target batch right now.
            </p>
          </div>
          <button
            onClick={() => setShowConfigModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl text-xs transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Trigger Today&apos;s Run
          </button>
        </div>
      )}

      {/* Historical Runs Table */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Target Fulfillment &amp; Pipeline History
          </h2>
          <span className="text-xs text-zinc-500">
            Target vs Qualified vs Selected distinction preserved
          </span>
        </div>

        {historyRuns.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/80 text-zinc-400 uppercase tracking-wider border-b border-zinc-800 font-semibold">
                <tr>
                  <th className="px-4 py-3">Date / Run ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Qualified</th>
                  <th className="px-4 py-3">WA Avail</th>
                  <th className="px-4 py-3">Sendable</th>
                  <th className="px-4 py-3">Selected</th>
                  <th className="px-4 py-3">Sent</th>
                  <th className="px-4 py-3">Stop Reason</th>
                  <th className="px-4 py-3 text-right">Diagnostics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                {historyRuns.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-800/40 transition">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{r.date}</div>
                      <div className="text-[10px] text-zinc-500 font-mono">{r.id}</div>
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(r.status)}</td>
                    <td className="px-4 py-3 font-semibold text-white">{r.target}</td>
                    <td className="px-4 py-3 text-amber-400 font-bold">{r.qualified}</td>
                    <td className="px-4 py-3 text-emerald-400 font-semibold">{r.whatsappAvailable ?? r.selected}</td>
                    <td className="px-4 py-3 text-blue-400 font-semibold">{r.sendable ?? r.selected}</td>
                    <td className="px-4 py-3 text-indigo-400 font-semibold">{r.selected}</td>
                    <td className="px-4 py-3 text-emerald-400 font-semibold">{r.sent}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                      {r.stopReason || (r.status === 'COMPLETED' ? 'TARGET_REACHED' : r.status)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'FAILED' || r.status === 'BLOCKED' || r.status === 'PARTIAL' ? (
                        <button
                          onClick={() => {
                            setSelectedRunForDiagnostics(r);
                            setShowDiagnosticsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition shadow-sm"
                        >
                          <AlertTriangle className="w-3 h-3 text-rose-400" />
                          <span>Why Stopped?</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedRunForDiagnostics(r);
                            setShowDiagnosticsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition"
                        >
                          <Info className="w-3 h-3 text-zinc-500" />
                          <span>Diagnostics</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-zinc-500 italic py-4">No historical runs recorded.</p>
        )}
      </div>

      {/* P5.13 Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-400" />
                Configure Daily Qualified Lead Target
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                The pipeline will scrape and qualify until your target is met or configured safety limits are reached.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              {/* Daily Target Setting */}
              <div className="space-y-2 p-3.5 bg-zinc-950 rounded-xl border border-zinc-800">
                <label className="block text-zinc-200 font-semibold">
                  How many qualified leads do you want every day?
                </label>
                <div className="flex gap-2">
                  {[5, 10, 20, 50, 100].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setRunTarget(t)}
                      className={`px-3 py-1.5 rounded-lg font-mono font-bold text-xs transition ${
                        runTarget === t
                          ? 'bg-primary text-primary-foreground shadow'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={runTarget}
                    onChange={(e) => setRunTarget(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono"
                    placeholder="Custom target"
                  />
                </div>
                <span className="text-[10px] text-zinc-500">
                  Target type: <strong className="text-zinc-300">Qualified leads (Quality &gt; Quantity)</strong>. Unqualified leads will never be messaged.
                </span>
              </div>

              {/* Safety Settings Section (Section 36) */}
              <div className="space-y-3 p-3.5 bg-zinc-950 rounded-xl border border-zinc-800">
                <span className="font-bold text-zinc-200 uppercase tracking-wider text-[11px] block">
                  Scraping Safety Limits
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Max Businesses</label>
                    <input
                      type="number"
                      min="50"
                      max="2000"
                      value={maxBusinesses}
                      onChange={(e) => setMaxBusinesses(parseInt(e.target.value, 10) || 500)}
                      className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono"
                    />
                    <span className="text-[10px] text-zinc-500">Default: 500</span>
                  </div>

                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Max Pages</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={maxPages}
                      onChange={(e) => setMaxPages(parseInt(e.target.value, 10) || 20)}
                      className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono"
                    />
                    <span className="text-[10px] text-zinc-500">Default: 20 pages</span>
                  </div>

                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Max Runtime (mins)</label>
                    <input
                      type="number"
                      min="5"
                      max="180"
                      value={maxRuntime}
                      onChange={(e) => setMaxRuntime(parseInt(e.target.value, 10) || 60)}
                      className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono"
                    />
                    <span className="text-[10px] text-zinc-500">Default: 60 mins</span>
                  </div>

                  <div>
                    <label className="block text-zinc-400 text-[11px] mb-1">Attempts / Source</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={maxAttempts}
                      onChange={(e) => setMaxAttempts(parseInt(e.target.value, 10) || 3)}
                      className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono"
                    />
                    <span className="text-[10px] text-zinc-500">Default: 3 attempts</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                  <div>
                    <span className="font-semibold text-zinc-200">Allow Partial Outreach</span>
                    <p className="text-[10px] text-zinc-500">
                      If target is not fulfilled within limits, send available qualified leads (OFF halts outreach)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowPartialOutreach}
                    onChange={(e) => setAllowPartialOutreach(e.target.checked)}
                    className="w-4 h-4 rounded text-primary"
                  />
                </div>
              </div>

              {/* Execution Options */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <div>
                  <span className="font-semibold text-zinc-200">Force Override Active Lock</span>
                  <p className="text-[10px] text-zinc-500">Bypass today&apos;s existing run lock or completion</p>
                </div>
                <input
                  type="checkbox"
                  checked={forceRun}
                  onChange={(e) => setForceRun(e.target.checked)}
                  className="w-4 h-4 rounded text-primary"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <div>
                  <span className="font-semibold text-zinc-200">Test Mode</span>
                  <p className="text-[10px] text-zinc-500">Simulate sending without Baileys dispatch</p>
                </div>
                <input
                  type="checkbox"
                  checked={testMode}
                  onChange={(e) => setTestMode(e.target.checked)}
                  className="w-4 h-4 rounded text-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl transition"
              >
                Cancel
              </button>
              <button
                onClick={handleTriggerRun}
                disabled={triggering}
                className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl text-xs shadow-lg transition"
              >
                {triggering ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                Run Pipeline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* "Why Still Running? / Why Did It Stop?" Explanation Modal (Section 21 & 22) */}
      {showWhyModal && todayRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-400" />
                {todayRun.status === 'RUNNING' ? 'Why Is The Pipeline Still Running?' : 'Why Did The Pipeline Stop?'}
              </h3>
              <button
                onClick={() => setShowWhyModal(false)}
                className="text-zinc-500 hover:text-white text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300">
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Target Configured:</span>
                  <span className="font-bold text-white">{todayRun.target} qualified leads</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Existing Qualified in DB:</span>
                  <span className="font-semibold text-zinc-200">{todayRun.existingQualified ?? todayRun.qualified}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">New Discovered &amp; Qualified:</span>
                  <span className="font-semibold text-amber-400">{todayRun.newQualified ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Total Qualified Leads:</span>
                  <span className="font-bold text-white">{todayRun.qualified}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-800/80 pt-2">
                  <span className="text-zinc-400">Remaining Still Needed:</span>
                  <span className="font-bold text-indigo-400">{todayRun.remainingRequired ?? 0}</span>
                </div>
              </div>

              {todayRun.status === 'RUNNING' ? (
                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-300 space-y-1.5">
                  <p className="font-semibold text-sm">Searching for more qualified leads...</p>
                  <p className="text-[11px] text-blue-200/80">
                    The pipeline dynamically searches and qualifies records until:
                  </p>
                  <ul className="list-disc list-inside text-[11px] text-blue-200/70 space-y-0.5 pt-1">
                    <li>Target of {todayRun.target} qualified leads is satisfied</li>
                    <li>Maximum businesses safety cap ({todayRun.maxBusinesses ?? 500}) is reached</li>
                    <li>Maximum pages safety cap ({todayRun.maxPages ?? 20}) is reached</li>
                    <li>Maximum runtime limit ({todayRun.maxRuntime ?? 60} minutes) is reached</li>
                    <li>All configured tenant sources are exhausted</li>
                  </ul>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">Stop Reason:</span>
                    <span className="font-mono font-bold text-white px-2 py-0.5 bg-zinc-800 rounded">
                      {todayRun.stopReason || todayRun.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {todayRun.stopReason === 'TARGET_REACHED'
                      ? `The target of ${todayRun.target} qualified leads was fulfilled. Discovery stopped immediately to prevent overscraping and unnecessary API costs.`
                      : todayRun.stopReason === 'MAX_PAGES_REACHED'
                      ? `Scraping stopped safely because the limit of ${todayRun.maxPages ?? 20} pages was reached.`
                      : todayRun.stopReason === 'MAX_BUSINESSES_REACHED'
                      ? `Scraping stopped safely because the limit of ${todayRun.maxBusinesses ?? 500} businesses was reached.`
                      : todayRun.stopReason === 'MAX_RUNTIME_REACHED'
                      ? `Scraping stopped because the runtime limit of ${todayRun.maxRuntime ?? 60} minutes was reached.`
                      : todayRun.stopReason === 'NO_MORE_CONFIGURED_SOURCES'
                      ? `All configured sources were scraped. No additional businesses remained.`
                      : `Pipeline finished with status ${todayRun.status}.`}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowWhyModal(false)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold rounded-xl text-xs transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Run Failure Diagnostics & Explanation Modal */}
      <RunFailureDiagnosticsModal
        run={selectedRunForDiagnostics}
        isOpen={showDiagnosticsModal}
        onClose={() => setShowDiagnosticsModal(false)}
        onRetry={() => {
          setShowDiagnosticsModal(false);
          setForceRun(true);
          handleTriggerRun();
        }}
        retrying={triggering}
      />
    </div>
  );
}

