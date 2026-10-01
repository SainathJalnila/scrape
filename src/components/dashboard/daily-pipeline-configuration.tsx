'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Target,
  ShieldAlert,
  Clock,
  Play,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RotateCw,
  Save,
  Zap,
  Filter,
  Layers,
  Send,
  History,
  Sparkles,
  Info,
  ExternalLink,
  ChevronRight,
  Check,
  Smartphone,
  SlidersHorizontal,
  FileCheck2,
  Calendar,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { ScreenHeader, StatusBadge } from '@/components/explainable';
import { PipelineConfigData, PipelineTargetStatusResponse } from '@/contracts/daily-pipeline-contract';

type TabKey = 'target' | 'eligibility' | 'scraping' | 'schedule' | 'outreach' | 'safety' | 'history';

interface DailyRunHistoryItem {
  id: string;
  date: string;
  status: string;
  target: number;
  existingQualified?: number;
  newQualified?: number;
  qualified?: number;
  selected?: number;
  sent?: number;
  replied?: number;
  stopReason?: string;
  targetStatus?: string;
  startedAt: string;
  completedAt?: string;
}

export function DailyPipelineConfiguration() {
  const [activeTab, setActiveTab] = useState<TabKey>('target');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Live status state
  const [targetStatus, setTargetStatus] = useState<PipelineTargetStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Run history state
  const [historyRuns, setHistoryRuns] = useState<DailyRunHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form State
  const [config, setConfig] = useState<PipelineConfigData>({
    dailyQualifiedLeadTarget: 10,
    dailySendLimit: 10,
    scrapeUntilTarget: true,
    minimumQualificationScore: 70,
    requireValidPhone: true,
    excludeDuplicates: true,
    excludeRecentlyContacted: true,
    excludeBlocked: true,
    excludeOptedOut: true,
    excludeAlreadyContacted: true,
    excludeAlreadyReplied: true,
    excludeCustomers: true,
    excludeLost: true,
    scrapeBatchSize: 20,
    maxPages: 20,
    maxBusinesses: 500,
    maxRuntime: 60,
    maxScrapeAttempts: 3,
    maxSources: 10,
    maxAIAnalyses: 200,
    allowPartialOutreach: false,
    enabled: true,
    scheduleTime: '10:00',
    timezone: 'Asia/Kolkata',
    preventDuplicateRun: true,
    resumeFromCheckpoint: true,
    sources: ['google-maps', 'yellowpages.in', 'justdial'],
    businessType: 'restaurant',
    location: 'Pune',
    outreachSelectLeads: true,
    outreachGenerateMessages: true,
    outreachQueueWhatsApp: true,
    outreachSendMessages: true,
    outreachTrackAnalytics: true,
    nextScheduledRun: '',
  });

  // Fetch Config
  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/pipeline/daily/config');
      const data = await res.json();
      if (data.success && data.config) {
        setConfig(data.config);
      }
    } catch (err: any) {
      console.error('Failed to load pipeline config:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch Live Status
  const fetchTargetStatus = useCallback(async () => {
    try {
      setStatusLoading(true);
      const res = await fetch('/api/pipeline/daily/target-status');
      const data = await res.json();
      if (data.success && data.data) {
        setTargetStatus(data.data);
      }
    } catch (err: any) {
      console.error('Failed to fetch live target status:', err);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  // Fetch History Runs
  const fetchHistoryRuns = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const res = await fetch('/api/pipeline/daily/runs?limit=15');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setHistoryRuns(data.data);
      }
    } catch (err: any) {
      console.error('Failed to fetch run history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
    fetchTargetStatus();
    fetchHistoryRuns();
  }, [fetchConfig, fetchTargetStatus, fetchHistoryRuns]);

  // Handle Save
  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      const res = await fetch('/api/pipeline/daily/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 4000);
        fetchTargetStatus();
      } else {
        setSaveError(data.error || 'Failed to save configuration.');
      }
    } catch (err: any) {
      setSaveError(err.message || 'Network error while saving configuration.');
    } finally {
      setSaving(false);
    }
  };

  // Reset to Defaults
  const handleResetDefaults = () => {
    if (confirm('Reset all daily pipeline settings to factory defaults?')) {
      setConfig({
        dailyQualifiedLeadTarget: 10,
        dailySendLimit: 10,
        scrapeUntilTarget: true,
        minimumQualificationScore: 70,
        requireValidPhone: true,
        excludeDuplicates: true,
        excludeRecentlyContacted: true,
        excludeBlocked: true,
        excludeOptedOut: true,
        excludeAlreadyContacted: true,
        excludeAlreadyReplied: true,
        excludeCustomers: true,
        excludeLost: true,
        scrapeBatchSize: 20,
        maxPages: 20,
        maxBusinesses: 500,
        maxRuntime: 60,
        maxScrapeAttempts: 3,
        maxSources: 10,
        maxAIAnalyses: 200,
        allowPartialOutreach: false,
        enabled: true,
        scheduleTime: '10:00',
        timezone: 'Asia/Kolkata',
        preventDuplicateRun: true,
        resumeFromCheckpoint: true,
        sources: ['google-maps', 'yellowpages.in', 'justdial'],
        businessType: 'restaurant',
        location: 'Pune',
        outreachSelectLeads: true,
        outreachGenerateMessages: true,
        outreachQueueWhatsApp: true,
        outreachSendMessages: true,
        outreachTrackAnalytics: true,
        nextScheduledRun: config.nextScheduledRun,
      });
    }
  };

  const targetPresets = [5, 10, 20, 50, 100];

  const toggleSource = (sourceId: string) => {
    setConfig((prev) => {
      const exists = prev.sources.includes(sourceId);
      const newSources = exists
        ? prev.sources.filter((s) => s !== sourceId)
        : [...prev.sources, sourceId];
      return { ...prev, sources: newSources.length > 0 ? newSources : ['google-maps'] };
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <ScreenHeader
        title="Daily Pipeline Configuration"
        subtitle="Central control panel for configuring daily qualified-lead target fulfillment, adaptive scraping depth, eligibility, and safety limits."
        badge="P5.14 Control Panel"
        primaryAction={{
          label: saving ? 'Saving...' : saveSuccess ? 'Saved!' : 'Save Configuration',
          onClick: handleSave,
          disabled: saving || loading,
          icon: saving ? <RotateCw className="w-4 h-4 animate-spin" /> : saveSuccess ? <Check className="w-4 h-4 text-white" /> : <Save className="w-4 h-4" />,
        }}
        secondaryAction={{
          label: 'View Pipeline',
          href: '/daily-pipeline',
          icon: <Play className="w-3.5 h-3.5 text-emerald-400" />,
        }}
      />

      {/* Notifications */}
      {saveSuccess && (
        <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs font-medium animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Configuration updated successfully. All subsequent scheduled and manual runs will enforce these rules.
        </div>
      )}

      {saveError && (
        <div className="flex items-center gap-3 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-400 text-xs font-medium animate-fadeIn">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {saveError}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          LIVE TARGET PREVIEW HERO CARD (Section 3, 14)
          ───────────────────────────────────────────────────────────── */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900/80 to-zinc-950 border border-zinc-800/80 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                <Target className="w-3 h-3" />
                Live Target Status
              </span>
              <button
                onClick={fetchTargetStatus}
                disabled={statusLoading}
                className="text-zinc-500 hover:text-zinc-300 transition text-[11px] flex items-center gap-1 p-1"
                title="Refresh live target status"
              >
                <RotateCw className={`w-3 h-3 ${statusLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="flex items-baseline gap-3">
              <h2 className="text-3xl font-extrabold text-zinc-100 tracking-tight">
                {targetStatus?.qualified ?? 0}{' '}
                <span className="text-xl font-medium text-zinc-500">/ {config.dailyQualifiedLeadTarget}</span>
              </h2>
              <span className="text-sm font-semibold text-zinc-300">Qualified Leads Available</span>
            </div>

            <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
              {config.scrapeUntilTarget ? (
                <>
                  <strong className="text-emerald-400 font-semibold">Adaptive Scraping Active:</strong> The pipeline checks existing database records first, then discovers and qualifies additional businesses until reaching {config.dailyQualifiedLeadTarget} eligible leads.
                </>
              ) : (
                <>
                  <strong className="text-amber-400 font-semibold">Fixed Run Mode:</strong> Scrapes standard batch size and selects whatever qualifies without continuing discovery.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-6 bg-zinc-950/60 p-4 rounded-2xl border border-zinc-800/60">
            <div className="text-center px-3 border-r border-zinc-800/80">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Existing In DB</div>
              <div className="text-xl font-bold text-zinc-200 mt-0.5">{targetStatus?.existingQualified ?? 0}</div>
            </div>

            <div className="text-center px-3 border-r border-zinc-800/80">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Still Needed</div>
              <div className="text-xl font-bold text-amber-400 mt-0.5">
                {Math.max(0, config.dailyQualifiedLeadTarget - (targetStatus?.qualified ?? 0))}
              </div>
            </div>

            <div className="text-center px-3 border-r border-zinc-800/80">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Status</div>
              <div className="mt-1">
                <StatusBadge
                  status={
                    (targetStatus?.qualified ?? 0) >= config.dailyQualifiedLeadTarget
                      ? 'TARGET_REACHED'
                      : targetStatus?.pipelineRunning
                      ? 'RUNNING'
                      : (targetStatus?.qualified ?? 0) > 0
                      ? 'PARTIAL'
                      : 'PENDING'
                  }
                />
              </div>
            </div>

            <div className="text-center px-2">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Next Scheduled</div>
              <div className="text-xs font-semibold text-emerald-400 mt-1 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {config.nextScheduledRun || `${config.scheduleTime} IST`}
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 pt-4 border-t border-zinc-800/60 space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-zinc-400">
              Fulfillment Progress:{' '}
              <span className="text-zinc-200">
                {Math.min(100, Math.round(((targetStatus?.qualified ?? 0) / config.dailyQualifiedLeadTarget) * 100))}%
              </span>
            </span>
            <span className="text-zinc-400">
              {(targetStatus?.qualified ?? 0) >= config.dailyQualifiedLeadTarget ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Target Satisfied
                </span>
              ) : (
                <span className="text-amber-400">
                  {Math.max(0, config.dailyQualifiedLeadTarget - (targetStatus?.qualified ?? 0))} more required
                </span>
              )}
            </span>
          </div>

          <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                (targetStatus?.qualified ?? 0) >= config.dailyQualifiedLeadTarget
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-emerald-500 to-amber-400'
              }`}
              style={{
                width: `${Math.min(100, Math.max(5, ((targetStatus?.qualified ?? 0) / config.dailyQualifiedLeadTarget) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          NAVIGATION TABS (7 Grouped Sections)
          ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 p-1.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-x-auto no-scrollbar">
        {[
          { key: 'target', label: '1. Daily Target', icon: Target },
          { key: 'eligibility', label: '2. Lead Eligibility', icon: Filter },
          { key: 'scraping', label: '3. Scraping Behavior', icon: Layers },
          { key: 'schedule', label: '4. Daily Schedule', icon: Calendar },
          { key: 'outreach', label: '5. Outreach & Send Limit', icon: Send },
          { key: 'safety', label: '6. Safety Controls', icon: ShieldAlert },
          { key: 'history', label: '7. Run History', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as TabKey)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-zinc-800 text-emerald-400 shadow-md border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-zinc-500'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB CONTENT
          ───────────────────────────────────────────────────────────── */}
      <div className="p-6 rounded-3xl bg-zinc-900/40 border border-zinc-800/80 shadow-xl space-y-6">
        {/* TAB 1: DAILY TARGET */}
        {activeTab === 'target' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                Daily Qualified Lead Target Configuration
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                The primary goal of the daily pipeline. The pipeline scrapes, deduplicates, analyzes, and qualifies businesses until this exact number of campaign-eligible qualified leads is found.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <label className="block text-xs font-semibold text-zinc-300">
                  How many eligible qualified leads do you want every day?
                </label>

                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={config.dailyQualifiedLeadTarget}
                    onChange={(e) =>
                      setConfig({ ...config, dailyQualifiedLeadTarget: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-32 px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-lg font-bold text-zinc-100 focus:outline-none focus:border-emerald-500 transition text-center"
                  />
                  <span className="text-xs font-medium text-zinc-400">Qualified Leads / Day</span>
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] text-zinc-500 font-medium">Quick Presets:</span>
                  {targetPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setConfig({ ...config, dailyQualifiedLeadTarget: preset })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        config.dailyQualifiedLeadTarget === preset
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          : 'bg-zinc-800/80 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.scrapeUntilTarget}
                      onChange={(e) => setConfig({ ...config, scrapeUntilTarget: e.target.checked })}
                      className="mt-1 w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-200">
                        Scrape until qualified target is reached (Adaptive Scraping)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Continue discovering, scraping, and qualifying leads across sources and pages until the daily qualified target is satisfied or safety limits are hit.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Partial Outreach Setting (Section 9) */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-4">
                <div className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Partial Target Behavior (When Target Cannot Be Reached)
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  If safety limits (such as max pages or runtime) are reached before fulfilling the target, how should outreach proceed?
                </p>

                <div className="space-y-3 pt-1">
                  <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition">
                    <input
                      type="radio"
                      name="partialOutreach"
                      checked={!config.allowPartialOutreach}
                      onChange={() => setConfig({ ...config, allowPartialOutreach: false })}
                      className="mt-1 text-emerald-500 focus:ring-emerald-400"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-200">
                        Do not send partial batch (Recommended)
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Halts the pipeline as PARTIAL without sending outreach messages. Never compromises lead volume goals.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition">
                    <input
                      type="radio"
                      name="partialOutreach"
                      checked={config.allowPartialOutreach}
                      onChange={() => setConfig({ ...config, allowPartialOutreach: true })}
                      className="mt-1 text-emerald-500 focus:ring-emerald-400"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-200">
                        Send available qualified leads
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Processes outreach with the leads that qualified, clearly noting the shortage in dashboard reports.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LEAD ELIGIBILITY */}
        {activeTab === 'eligibility' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Filter className="w-4 h-4 text-emerald-400" />
                Lead Eligibility & Qualification Rules
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                A lead counts toward your daily target only when it meets all active eligibility criteria. Unqualified leads are never counted.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Minimum Score */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-200">Minimum Qualification Score</label>
                  <span className="text-sm font-bold text-emerald-400 px-2 py-0.5 bg-emerald-500/10 rounded-md border border-emerald-500/20">
                    {config.minimumQualificationScore} / 100
                  </span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="95"
                  step="5"
                  value={config.minimumQualificationScore}
                  onChange={(e) =>
                    setConfig({ ...config, minimumQualificationScore: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <p className="text-[11px] text-zinc-400">
                  Businesses analyzed with a score below {config.minimumQualificationScore} are disqualified and excluded from target counts.
                </p>
              </div>

              {/* Requirement Checkboxes */}
              <div className="space-y-3">
                {[
                  {
                    key: 'requireValidPhone',
                    label: 'Require valid WhatsApp-capable phone',
                    desc: 'Must normalize to an active E.164 phone number. Missing or invalid formats excluded.',
                  },
                  {
                    key: 'excludeDuplicates',
                    label: 'Exclude duplicate businesses',
                    desc: 'Matches domain, website, phone, and fingerprint across historical records.',
                  },
                  {
                    key: 'excludeRecentlyContacted',
                    label: 'Exclude recently contacted leads',
                    desc: 'Prevents spamming businesses that received outreach in previous cycles.',
                  },
                  {
                    key: 'excludeBlocked',
                    label: 'Exclude blocked & archived businesses',
                    desc: 'Enforces tenant blocklists and archived statuses strictly.',
                  },
                  {
                    key: 'excludeOptedOut',
                    label: 'Exclude opted-out leads',
                    desc: 'Protects leads marked as LOST or that sent stop/opt-out keywords.',
                  },
                  {
                    key: 'excludeAlreadyReplied',
                    label: 'Exclude leads that already replied',
                    desc: 'Leads actively in conversation or replied are routed to sales, not new outreach.',
                  },
                  {
                    key: 'excludeCustomers',
                    label: 'Exclude existing customers & won deals',
                    desc: 'Prevents automated cold outreach to paying clients.',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 hover:border-zinc-700/80 cursor-pointer transition"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((config as any)[item.key])}
                      onChange={(e) => setConfig({ ...config, [item.key]: e.target.checked })}
                      className="mt-0.5 w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                    />
                    <div>
                      <div className="text-xs font-semibold text-zinc-200">{item.label}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SCRAPING BEHAVIOR */}
        {activeTab === 'scraping' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                Adaptive Discovery & Scraping Behavior
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Configure how the Extractly scraper searches for businesses and batches discovery until your qualified target is satisfied.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Business Category</label>
                <input
                  type="text"
                  value={config.businessType || ''}
                  onChange={(e) => setConfig({ ...config, businessType: e.target.value })}
                  placeholder="e.g. restaurant, dental clinic, gym"
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Target Location</label>
                <input
                  type="text"
                  value={config.location || ''}
                  onChange={(e) => setConfig({ ...config, location: e.target.value })}
                  placeholder="e.g. Pune, Mumbai, Bangalore"
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">Batch Discovery Size</label>
                <select
                  value={config.scrapeBatchSize}
                  onChange={(e) => setConfig({ ...config, scrapeBatchSize: parseInt(e.target.value, 10) })}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value={10}>10 businesses / batch</option>
                  <option value={20}>20 businesses / batch</option>
                  <option value={30}>30 businesses / batch</option>
                  <option value={50}>50 businesses / batch</option>
                </select>
              </div>
            </div>

            {/* Configured Sources */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-bold text-zinc-300">
                Active Discovery Sources (Rotation Order)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'google-maps', name: 'Google Maps Scraper', desc: 'Local business listings & ratings' },
                  { id: 'yellowpages.in', name: 'YellowPages India', desc: 'Directory listings & contacts' },
                  { id: 'justdial', name: 'JustDial Directory', desc: 'Commercial verified listings' },
                ].map((src) => {
                  const isChecked = config.sources.includes(src.id);
                  return (
                    <div
                      key={src.id}
                      onClick={() => toggleSource(src.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition ${
                        isChecked
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-zinc-200">{src.name}</span>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                        />
                      </div>
                      <p className="text-[11px] text-zinc-400">{src.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DAILY SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Daily Automated Pipeline Schedule
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Controls the in-app automated scheduler. Operates daily in Asia/Kolkata (IST) time.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Enabled Switch */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="text-xs font-bold text-zinc-200 block">Automated Daily Trigger</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, enabled: !config.enabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      config.enabled ? 'bg-emerald-500' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition duration-200 ease-in-out ${
                        config.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="text-xs font-semibold text-zinc-300">
                    {config.enabled ? 'Enabled (Active Daily)' : 'Disabled'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  When enabled, triggers every morning at the specified run time.
                </p>
              </div>

              {/* Time Input */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="text-xs font-bold text-zinc-200 block">Run Time (IST / 24h)</label>
                <input
                  type="time"
                  value={config.scheduleTime}
                  onChange={(e) => setConfig({ ...config, scheduleTime: e.target.value })}
                  className="px-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-zinc-500">
                  Standard recommended run time is 10:00 AM IST for optimal WhatsApp open rates.
                </p>
              </div>

              {/* Timezone */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="text-xs font-bold text-zinc-200 block">Timezone</label>
                <input
                  type="text"
                  disabled
                  value={config.timezone}
                  className="px-4 py-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl text-xs text-zinc-400 cursor-not-allowed"
                />
                <p className="text-[11px] text-zinc-500">
                  Fixed to Indian Standard Time (Asia/Kolkata, UTC+5:30).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: OUTREACH & SEND LIMIT */}
        {activeTab === 'outreach' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-400" />
                Outreach Steps & Daily Send Limit
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Configure lead selection and WhatsApp message generation once the qualified lead target has been reached.
              </p>
            </div>

            {/* Crucial distinction box (Section 12) */}
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Info className="w-4 h-4 text-emerald-400" />
                Target vs Send Limit Distinction
              </div>
              <p className="text-[11px] text-emerald-400/90 leading-relaxed">
                <strong>Qualified Lead Target</strong> dictates how many qualified businesses to discover and verify. <strong>Daily Send Limit</strong> controls how many of those qualified leads receive WhatsApp messages today. Any excess qualified leads remain in your verified reserve pool for future outreach.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="block text-xs font-bold text-zinc-200">
                  Maximum WhatsApp Messages to Send per Day
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={config.dailySendLimit}
                    onChange={(e) =>
                      setConfig({ ...config, dailySendLimit: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-32 px-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500 text-center"
                  />
                  <span className="text-xs text-zinc-400">Messages / Day</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Even if 20 leads qualify, only up to {config.dailySendLimit} messages will be generated and dispatched.
                </p>
              </div>

              {/* Outreach Pipeline Checkboxes (Section 11) */}
              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="block text-xs font-bold text-zinc-200 mb-2">
                  Automated Outreach Stages
                </label>

                {[
                  { key: 'outreachSelectLeads', label: 'Select top-scoring qualified leads' },
                  { key: 'outreachGenerateMessages', label: 'Generate AI personalized WhatsApp pitches' },
                  { key: 'outreachQueueWhatsApp', label: 'Queue in WhatsApp message spool' },
                  { key: 'outreachSendMessages', label: 'Dispatch via Sandesh Provider' },
                  { key: 'outreachTrackAnalytics', label: 'Update lead lifecycle & revenue attribution' },
                ].map((stg) => (
                  <label key={stg.key} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean((config as any)[stg.key])}
                      onChange={(e) => setConfig({ ...config, [stg.key]: e.target.checked })}
                      className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                    />
                    <span className="text-xs text-zinc-300 font-medium">{stg.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: SAFETY CONTROLS */}
        {activeTab === 'safety' && (
          <div className="space-y-6">
            <div className="border-b border-zinc-800/80 pb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-emerald-400" />
                Pipeline Safety Caps & Run Boundaries
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Mandatory safety limits preventing runaway resource consumption, excessive AI token usage, or infinite loops.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Max Businesses Scraped
                </label>
                <input
                  type="number"
                  min="20"
                  max="2000"
                  value={config.maxBusinesses}
                  onChange={(e) => setConfig({ ...config, maxBusinesses: parseInt(e.target.value, 10) || 500 })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-zinc-500 mt-1">Stops if total raw businesses exceed this limit.</p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Max Pages Per Run
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={config.maxPages}
                  onChange={(e) => setConfig({ ...config, maxPages: parseInt(e.target.value, 10) || 20 })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-zinc-500 mt-1">Limits scraper pagination across sources.</p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Max Pipeline Runtime
                </label>
                <input
                  type="number"
                  min="5"
                  max="240"
                  value={config.maxRuntime}
                  onChange={(e) => setConfig({ ...config, maxRuntime: parseInt(e.target.value, 10) || 60 })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-zinc-500 mt-1">Minutes before emergency halt.</p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Max AI Token Analyses
                </label>
                <input
                  type="number"
                  min="10"
                  max="1000"
                  value={config.maxAIAnalyses}
                  onChange={(e) => setConfig({ ...config, maxAIAnalyses: parseInt(e.target.value, 10) || 200 })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[10px] text-zinc-500 mt-1">Protects LLM API budget.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.preventDuplicateRun}
                  onChange={(e) => setConfig({ ...config, preventDuplicateRun: e.target.checked })}
                  className="mt-1 w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                />
                <div>
                  <div className="text-xs font-bold text-zinc-200">Prevent Duplicate Daily Run</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Distributed Redis lock ensures only one active daily pipeline run occurs simultaneously.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-2xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.resumeFromCheckpoint}
                  onChange={(e) => setConfig({ ...config, resumeFromCheckpoint: e.target.checked })}
                  className="mt-1 w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-zinc-900 border-zinc-700"
                />
                <div>
                  <div className="text-xs font-bold text-zinc-200">Resume from Checkpoint on Recovery</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    If worker crashes, safe checkpoints prevent duplicate scraping and redundant messaging.
                  </div>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* TAB 7: RUN HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-400" />
                  Target Fulfillment Run History
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Historical log of recent daily pipeline executions, target fulfillment statuses, and stop reasons.
                </p>
              </div>

              <button
                onClick={fetchHistoryRuns}
                disabled={historyLoading}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition flex items-center gap-1.5"
              >
                <RotateCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {historyRuns.length === 0 ? (
              <div className="p-12 text-center text-zinc-500 text-xs font-medium">
                No recent daily pipeline runs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-950 text-zinc-500 text-[10px] uppercase font-bold border-b border-zinc-800">
                    <tr>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Target</th>
                      <th className="py-3 px-3">Existing</th>
                      <th className="py-3 px-3">New</th>
                      <th className="py-3 px-3">Total Qual.</th>
                      <th className="py-3 px-3">Selected</th>
                      <th className="py-3 px-3">Sent</th>
                      <th className="py-3 px-3">Replies</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Stop Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-medium">
                    {historyRuns.map((run) => (
                      <tr key={run.id} className="hover:bg-zinc-900/50 transition">
                        <td className="py-3 px-3 text-zinc-200 font-semibold">{run.date}</td>
                        <td className="py-3 px-3 text-zinc-300">{run.target}</td>
                        <td className="py-3 px-3 text-zinc-400">{run.existingQualified ?? 0}</td>
                        <td className="py-3 px-3 text-emerald-400 font-semibold">+{run.newQualified ?? 0}</td>
                        <td className="py-3 px-3 text-zinc-100 font-bold">{run.qualified ?? 0}</td>
                        <td className="py-3 px-3 text-zinc-300">{run.selected ?? 0}</td>
                        <td className="py-3 px-3 text-zinc-300">{run.sent ?? 0}</td>
                        <td className="py-3 px-3 text-emerald-400 font-semibold">{run.replied ?? 0}</td>
                        <td className="py-3 px-3">
                          <StatusBadge status={run.status} />
                        </td>
                        <td className="py-3 px-3 text-zinc-400 font-mono text-[11px]">
                          {run.stopReason || (run.status === 'COMPLETED' ? 'TARGET_REACHED' : '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={handleResetDefaults}
          className="text-xs font-semibold text-zinc-500 hover:text-zinc-300 transition"
        >
          Reset to Factory Defaults
        </button>

        <div className="flex items-center gap-3">
          <Link
            href="/daily-pipeline"
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition"
          >
            Cancel
          </Link>

          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="px-6 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30 transition disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <RotateCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </div>
  );
}
