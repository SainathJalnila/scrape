'use client';

import React, { useState, useEffect, useCallback } from 'react';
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
  ExternalLink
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
  discovered: number;
  scraped: number;
  analyzed: number;
  qualified: number;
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
  const [enableBackfill, setEnableBackfill] = useState(false);
  const [forceRun, setForceRun] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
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
      'Daily Outreach Summary',
      '',
      `Target: ${run.target}`,
      `Qualified: ${run.qualified}`,
      `Selected: ${run.selected}`,
      `Messages generated: ${run.generated}`,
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
        subtitle="Scheduled every morning at 10:00 AM IST: Automatically finds new business leads, evaluates technical criteria, synthesizes personalized WhatsApp messages, and safely schedules dispatches."
        badge="Daily Automation (10:00 AM IST)"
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
          label: "Today's Status",
          value: todayRun ? todayRun.status : "Scheduled (10:00 AM)",
          sublabel: todayRun ? `${todayRun.sent} sent / ${todayRun.target} target` : "Waiting for trigger",
        }}
        howItWorks={{
          whatIsThis: "The daily lead generation and outreach automation engine. It coordinates scrapers, AI qualification, message synthesis, and WhatsApp delivery in an orderly scheduled flow.",
          whyImportant: "Guarantees consistent, daily customer acquisition without manual repetitive work while protecting WhatsApp sender limits and preventing duplicate messages.",
          steps: [
            { step: 1, title: "Find New Leads", description: "Collects fresh local business records matching active target campaigns." },
            { step: 2, title: "Analyze Leads", description: "Performs deep website, SSL, SEO, and phone validity audits." },
            { step: 3, title: "Qualify Leads", description: "Matches audited leads against active campaign criteria (score >= 70)." },
            { step: 4, title: "Prepare Outreach", description: "Generates high-converting personalized WhatsApp messages for each lead." },
            { step: 5, title: "Schedule Eligible Messages", description: "Places messages into controlled daily send batches during business hours." },
            { step: 6, title: "Send Through WhatsApp", description: "Transmits messages via Sandesh WhatsApp provider with delivery verification." },
            { step: 7, title: "Track Replies", description: "Listens for inbound responses and analyzes intent (Interested, Pricing, Meeting, STOP)." },
            { step: 8, title: "Create Follow-ups", description: "Schedules automated follow-ups for unreplied leads or assigns tasks for human handoff." },
          ],
          whatToDoNext: "Monitor today's run metrics below or click 'Run Daily Automation Now' to trigger an immediate run.",
        }}
      />

      {/* Today's Run Hero Card */}
      {todayRun ? (() => {
        const todayFailure = parseRunFailure(todayRun);
        return (
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-semibold text-zinc-400">Today&apos;s Run:</span>
                  <span className="text-sm font-mono text-zinc-200 font-bold">{todayRun.date}</span>
                  {getStatusBadge(todayRun.status)}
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

              <button
                onClick={() => copySummary(todayRun)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSummary ? 'Copied Summary!' : 'Copy Summary'}
              </button>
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
                      Execution halted at <strong className="text-white">{todayFailure.stageName}</strong>. Dispatches were safely paused to prevent delivery errors.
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

          {/* Primary Funnel Metrics (Step 26) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Daily Target</span>
              <div className="text-xl font-bold text-white mt-1">{todayRun.target}</div>
              <span className="text-[10px] text-zinc-500">Configured target</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Discovered</span>
              <div className="text-xl font-bold text-zinc-300 mt-1">{todayRun.discovered}</div>
              <span className="text-[10px] text-zinc-500">Scraped: {todayRun.scraped}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Analyzed</span>
              <div className="text-xl font-bold text-cyan-400 mt-1">{todayRun.analyzed}</div>
              <span className="text-[10px] text-zinc-500">Tech &amp; SEO scored</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Qualified</span>
              <div className="text-xl font-bold text-amber-400 mt-1">{todayRun.qualified}</div>
              <span className="text-[10px] text-zinc-500">Selected: {todayRun.selected}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Generated</span>
              <div className="text-xl font-bold text-indigo-400 mt-1">{todayRun.generated}</div>
              <span className="text-[10px] text-zinc-500">AI Personalized</span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80">
              <span className="text-xs text-zinc-400">Sent (Dispatched)</span>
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

          {/* Step 27 Formatted Summary Block */}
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
              The automated daily outreach scheduler triggers at 10:00 AM IST, or you can trigger an on-demand batch right now.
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
            Pipeline Execution History
          </h2>
          <span className="text-xs text-zinc-500">
            Click &quot;Why Failed?&quot; on any blocked or failed run for root cause analysis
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
                  <th className="px-4 py-3">Selected</th>
                  <th className="px-4 py-3">Sent</th>
                  <th className="px-4 py-3">Delivered</th>
                  <th className="px-4 py-3">Replies</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3 text-right">Reason &amp; Diagnostics</th>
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
                    <td className="px-4 py-3 font-semibold">{r.target}</td>
                    <td className="px-4 py-3 text-amber-400">{r.qualified}</td>
                    <td className="px-4 py-3 text-indigo-400">{r.selected}</td>
                    <td className="px-4 py-3 text-emerald-400 font-semibold">{r.sent}</td>
                    <td className="px-4 py-3 text-zinc-400">{r.delivered}</td>
                    <td className="px-4 py-3 text-violet-400 font-semibold">{r.replied}</td>
                    <td className="px-4 py-3 text-amber-400 font-semibold">₹{r.revenue.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'FAILED' || r.status === 'BLOCKED' || r.status === 'PARTIAL' ? (
                        <button
                          onClick={() => {
                            setSelectedRunForDiagnostics(r);
                            setShowDiagnosticsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition shadow-sm"
                          title="Click to inspect exact root cause and failed stage"
                        >
                          <AlertTriangle className="w-3 h-3 text-rose-400" />
                          <span>Why Failed?</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedRunForDiagnostics(r);
                            setShowDiagnosticsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition"
                          title="View run stages and checkpoints"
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

      {/* Execution Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-5">
            <div>
              <h3 className="text-base font-bold text-white">Execute Daily Outreach Pipeline</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Configure execution parameters. By default, 10 qualified leads are selected and messaged.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-300 font-semibold mb-1">
                  Daily Lead Target
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={runTarget}
                  onChange={(e) => setRunTarget(parseInt(e.target.value, 10) || 10)}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-white font-mono"
                />
                <span className="text-[10px] text-zinc-500">Default: 10 leads per day</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <div>
                  <span className="font-semibold text-zinc-200">Enable Daily Backfill</span>
                  <p className="text-[10px] text-zinc-500">If validated leads &lt; target, select next eligible</p>
                </div>
                <input
                  type="checkbox"
                  checked={enableBackfill}
                  onChange={(e) => setEnableBackfill(e.target.checked)}
                  className="w-4 h-4 rounded text-primary"
                />
              </div>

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
