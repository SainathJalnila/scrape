'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Play,
  Square,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Target,
  Sparkles,
  Layers,
  Save,
  ExternalLink,
  Search,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Building2,
  MapPin,
  Info,
  Sliders,
  Globe,
  Star,
  Flame,
  Zap,
} from 'lucide-react';
import { DirectWhatsAppModal } from '@/components/dashboard/direct-whatsapp-modal';
import { normalizePhoneNumberSync, formatPhoneDisplay } from '@/lib/phone-normalizer';
import { PipelineConfigData, PipelineTargetStatusResponse } from '@/contracts/daily-pipeline-contract';
import { PIPELINE_PERMISSIONS } from '@/lib/rbac';

// ─── Helpers & Types ────────────────────────────────────────────────────────

const BUSINESS_TYPES = [
  'restaurant', 'hotel', 'dental clinic', 'hospital', 'gym', 'salon',
  'real estate', 'ecommerce', 'retail', 'automotive', 'lawyer', 'ca & finance',
  'school', 'coaching', 'manufacturing', 'software', 'travel', 'custom',
];

const DEFAULT_TEMPLATE = `Hi {{name}}! 👋

We help {{businessType}} businesses like yours grow 3x faster using AI-powered tools — automating customer communication, lead generation, and online presence.

🔗 See how it works (2-min demo): {{demoUrl}}

Reply YES to learn more or STOP to unsubscribe.

— Team Extractly AI`;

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
  whatsappChecked?: number;
  whatsappAvailable?: number;
  whatsappUnavailable?: number;
  sendable?: number;
  stopReason?: string;
  targetStatus?: string;
  startedAt: string;
  completedAt?: string;
}

interface AutosenderLog {
  id: number;
  businessId: number;
  phone: string;
  message: string;
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  error?: string;
  createdAt: string;
  business?: { id: number; name: string; city?: string; category?: string; businessType?: string };
}

interface LogStats {
  SENT?: number;
  FAILED?: number;
  SKIPPED?: number;
}

interface BusinessSearchResult {
  id: number;
  name: string;
  phone?: string;
  city?: string;
  category?: string;
}

interface TodayRunRecord {
  id: string;
  status: string;
  currentStage?: string;
  target?: number;
  qualified?: number;
  existingQualified?: number;
  discovered?: number;
  scraped?: number;
  analyzed?: number;
  selected?: number;
  generated?: number;
  queued?: number;
  sent?: number;
  replied?: number;
  whatsappChecked?: number;
  whatsappAvailable?: number;
  whatsappUnavailable?: number;
  sendable?: number;
  failed?: number;
  skipped?: number;
  stopReason?: string;
  targetStatus?: string;
  error?: string | null;
  metadata?: any;
}

export function DailyPipelineControlCenter({ initialTab = 'overview' }: { initialTab?: string }) {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  // Live Target Status State
  const [targetStatus, setTargetStatus] = useState<PipelineTargetStatusResponse | null>(null);
  const [todayRun, setTodayRun] = useState<TodayRunRecord | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Configuration State
  const [config, setConfig] = useState<PipelineConfigData & Record<string, unknown>>({
    dailyQualifiedLeadTarget: 10,
    dailySendLimit: 10,
    scrapeUntilTarget: true,
    minimumQualificationScore: 40,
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
    maxPages: 50,
    maxBusinesses: 200,
    maxRuntime: 30,
    maxScrapeAttempts: 10,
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
    minRating: 3.5,
    maxRating: 5.0,
    minReviews: 50,
    onlyWithWebsite: true,
    onlyHotLeads: false,
    demoUrl: 'https://extractly.ai/demo',
    messageTemplate: DEFAULT_TEMPLATE,
    channelId: '48303',
    apiToken: '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e',
    outreachSelectLeads: true,
    outreachGenerateMessages: true,
    outreachQueueWhatsApp: true,
    outreachSendMessages: true,
    outreachTrackAnalytics: true,
    nextScheduledRun: 'Tomorrow at 10:00 AM (Asia/Kolkata)',
  });

  // Permissions State
  const [permissions, setPermissions] = useState<string[]>([]);
  const [userRole, setUserRole] = useState<string>('USER');

  // WhatsApp Connection
  const [sandeshConnection, setSandeshConnection] = useState<{ status: string; phoneNumber?: string } | null>(null);

  // History & Logs
  const [historyRuns, setHistoryRuns] = useState<DailyRunHistoryItem[]>([]);
  const [logs, setLogs] = useState<AutosenderLog[]>([]);
  const [logStats, setLogStats] = useState<LogStats>({});
  const [logMeta, setLogMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [logFilter, setLogFilter] = useState('');
  const [logSearch, setLogSearch] = useState('');

  // Quick Send State
  const [qsSearch, setQsSearch] = useState('');
  const [qsBusinesses, setQsBusinesses] = useState<BusinessSearchResult[]>([]);
  const [qsSelected, setQsSelected] = useState<(BusinessSearchResult & { displayPhone?: string; rawPhone?: string }) | null>(null);
  const [qsMessage, setQsMessage] = useState('');
  const [qsLoading, setQsLoading] = useState(false);
  const [qsSending, setQsSending] = useState(false);
  const [qsWaStatus, setQsWaStatus] = useState<string>('UNKNOWN');
  const [qsWaChecking, setQsWaChecking] = useState(false);
  const [qsWaError, setQsWaError] = useState<string | null>(null);
  const [activeDirectWhatsApp, setActiveDirectWhatsApp] = useState<BusinessSearchResult | null>(null);

  // AI Preview
  const [previewMsg, setPreviewMsg] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Actions State
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [outreachingPending, setOutreachingPending] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);

  // Modals
  const [showRunConfirmModal, setShowRunConfirmModal] = useState(false);
  const [showStopConfirmModal, setShowStopConfirmModal] = useState(false);
  const [showExplainModal, setShowExplainModal] = useState(false);
  const [showTargetInfoModal, setShowTargetInfoModal] = useState(false);
  const [selectedRunDetails, setSelectedRunDetails] = useState<DailyRunHistoryItem | null>(null);

  // Permission Check Helpers
  const canRun = permissions.includes(PIPELINE_PERMISSIONS.PIPELINE_RUN) || userRole === 'SUPERADMIN';
  const canCancel = permissions.includes(PIPELINE_PERMISSIONS.PIPELINE_CANCEL) || userRole === 'SUPERADMIN';
  const canUpdateConfig = permissions.includes(PIPELINE_PERMISSIONS.PIPELINE_CONFIG_UPDATE) || userRole === 'SUPERADMIN';

  // ─── Data Fetching ─────────────────────────────────────────────────────────

  const fetchPermissions = useCallback(async () => {
    try {
      const res = await fetch('/api/pipeline/daily/permissions');
      const data = await res.json();
      if (data.success) {
        setPermissions(data.permissions || []);
        setUserRole(data.user?.role || 'USER');
      }
    } catch (e) {
      console.error('Failed to load permissions', e);
    }
  }, []);

  const fetchTargetStatus = useCallback(async () => {
    try {
      setStatusLoading(true);
      const [statusRes, triggerRes] = await Promise.all([
        fetch('/api/pipeline/daily/target-status'),
        fetch('/api/pipeline/daily/trigger'),
      ]);

      const statusData = await statusRes.json();
      if (statusData.success && statusData.data) {
        setTargetStatus(statusData.data);
      }

      const triggerData = await triggerRes.json();
      if (triggerData.success && triggerData.data?.todayRun) {
        setTodayRun(triggerData.data.todayRun);
      } else {
        setTodayRun(null);
      }
    } catch (e) {
      console.error('Failed to load target status', e);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/pipeline/daily/config');
      const data = await res.json();
      if (data.success && data.config) {
        setConfig((prev) => ({ ...prev, ...data.config }));
      }
    } catch (e) {
      console.error('Failed to load config', e);
    }
  }, []);

  const fetchSandeshConnection = useCallback(async () => {
    try {
      const res = await fetch('/api/sandesh/connections');
      const data = await res.json();
      if (data.activeConnection) {
        setSandeshConnection(data.activeConnection);
      }
    } catch (e) {
      console.error('Failed to load Sandesh WhatsApp connection', e);
    }
  }, []);

  const fetchHistoryRuns = useCallback(async () => {
    try {
      const res = await fetch('/api/pipeline/daily/runs?limit=15');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setHistoryRuns(data.data);
      }
    } catch (e) {
      console.error('Failed to load run history', e);
    }
  }, []);

  const fetchLogs = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (logFilter) params.set('status', logFilter);
      if (logSearch) params.set('search', logSearch);
      const res = await fetch(`/api/autosender/logs?${params}`);
      const data = await res.json();
      if (data.success || data.logs) {
        setLogs(data.logs || []);
        setLogStats(data.stats || {});
        setLogMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
      }
    } catch (e) {
      console.error('Failed to load logs', e);
    }
  }, [logFilter, logSearch]);

  // Initial Load
  useEffect(() => {
    fetchPermissions();
    fetchTargetStatus();
    fetchConfig();
    fetchSandeshConnection();
    fetchHistoryRuns();
    fetchLogs(1);
  }, [fetchPermissions, fetchTargetStatus, fetchConfig, fetchSandeshConnection, fetchHistoryRuns, fetchLogs]);

  // Polling for live status
  useEffect(() => {
    const interval = setInterval(() => {
      fetchTargetStatus();
    }, 6000);
    return () => clearInterval(interval);
  }, [fetchTargetStatus]);

  // Quick Send Search Debounce
  useEffect(() => {
    if (activeTab === 'quick-send' && qsSearch.length > 2) {
      const delay = setTimeout(async () => {
        try {
          const res = await fetch(`/api/businesses?search=${encodeURIComponent(qsSearch)}&limit=5`);
          const data = await res.json();
          setQsBusinesses(data.businesses || []);
        } catch (e) {
          console.error(e);
        }
      }, 500);
      return () => clearTimeout(delay);
    } else if (activeTab === 'quick-send' && qsSearch.length <= 2) {
      setQsBusinesses([]);
    }
  }, [qsSearch, activeTab]);

  // ─── Actions ───────────────────────────────────────────────────────────────

  const handleSaveConfig = async () => {
    if (!canUpdateConfig) {
      alert('Permission Denied: Missing pipeline_config.update permission.');
      return;
    }
    setSaving(true);
    setSaveSuccess(false);
    setSaveError(null);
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
        await fetchTargetStatus();
      } else {
        setSaveError(data.error?.message || data.error || 'Failed to save configuration');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaveError(msg || 'Error saving configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!canRun) {
      alert('Permission Denied: Missing pipeline.run permission.');
      return;
    }
    setTriggering(true);
    try {
      const res = await fetch('/api/pipeline/daily/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyQualifiedLeadTarget: config.dailyQualifiedLeadTarget,
          dailySendLimit: config.dailySendLimit,
          scrapeUntilTarget: config.scrapeUntilTarget,
          minimumQualificationScore: config.minimumQualificationScore,
          requireValidPhone: config.requireValidPhone,
          excludeDuplicates: config.excludeDuplicates,
          excludeRecentlyContacted: config.excludeRecentlyContacted,
          excludeBlocked: config.excludeBlocked,
          excludeOptedOut: config.excludeOptedOut,
          excludeAlreadyContacted: config.excludeAlreadyContacted,
          excludeAlreadyReplied: config.excludeAlreadyReplied,
          excludeCustomers: config.excludeCustomers,
          excludeLost: config.excludeLost,
          maxBusinessesToScrapePerRun: config.maxBusinesses,
          maxPagesPerRun: config.maxPages,
          maxPipelineRuntimeMinutes: config.maxRuntime,
          maxScrapeAttemptsPerSource: config.maxScrapeAttempts,
          allowPartialOutreach: config.allowPartialOutreach,
          category: config.businessType,
          location: config.location,
          sources: config.sources,
          force: true,
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        if (!res.ok) {
          throw new Error(
            res.status === 504 || res.status === 502
              ? `Gateway Timeout (${res.status}): Server is busy or taking long to process. The pipeline may still be running in the background.`
              : `Server returned status ${res.status}`
          );
        }
      }

      if (data.success) {
        setShowRunConfirmModal(false);
        await fetchTargetStatus();
        await fetchHistoryRuns();
        alert('Daily Pipeline successfully started! Target fulfillment is now running.');
      } else {
        alert(`Failed to start pipeline: ${data.error?.message || data.error || data.message || 'Unknown error'}`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      alert(`Error starting pipeline: ${msg}`);
    } finally {
      setTriggering(false);
    }
  };

  const handleOutreachPendingLeads = async () => {
    if (!canRun) {
      alert('Permission Denied: Missing pipeline.run permission.');
      return;
    }
    const count = targetStatus?.existingQualified || 0;
    if (!confirm(`Start automated outreach on ${count} pending qualified lead(s) (scraping bypassed)?`)) {
      return;
    }

    setOutreachingPending(true);
    try {
      const res = await fetch('/api/pipeline/daily/outreach-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          force: true,
          limit: config.dailySendLimit || 10,
        }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        if (!res.ok) {
          throw new Error(`Server returned status ${res.status}`);
        }
      }

      if (data.success) {
        await fetchTargetStatus();
        await fetchHistoryRuns();
        alert(data.message || 'Outreach on pending qualified leads successfully started!');
      } else {
        alert(`Failed to start outreach: ${data.error?.message || data.error || data.message || 'Unknown error'}`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      alert(`Error starting outreach on pending leads: ${msg}`);
    } finally {
      setOutreachingPending(false);
    }
  };

  const handleStopPipeline = async () => {
    if (!canCancel) {
      alert('Permission Denied: Missing pipeline.cancel permission.');
      return;
    }
    setStopping(true);
    try {
      const res = await fetch('/api/pipeline/daily/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId: targetStatus?.activeRunId || todayRun?.id,
          reason: 'USER_CANCELLED',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowStopConfirmModal(false);
        await fetchTargetStatus();
        await fetchHistoryRuns();
        alert('Daily Pipeline stopped. Active discovery and queued dispatches were safely cancelled.');
      } else {
        alert(`Failed to stop pipeline: ${data.error}`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      alert(`Error stopping pipeline: ${msg}`);
    } finally {
      setStopping(false);
    }
  };

  const handleSendNow = async () => {
    if (!confirm('This will immediately send AI-personalized WhatsApp messages to all unsent qualified leads. Continue?')) return;
    setSendingNow(true);
    try {
      const res = await fetch('/api/autosender/send-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      await res.json();
      await fetchLogs(1);
      await fetchTargetStatus();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      alert(`Send Now error: ${msg}`);
    } finally {
      setSendingNow(false);
    }
  };

  const handlePreviewAI = async () => {
    setPreviewLoading(true);
    setPreviewMsg('');
    try {
      const res = await fetch('/api/autosender/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Sample Business',
          category: config.businessType || 'restaurant',
          businessType: config.businessType || 'restaurant',
          city: config.location || 'Pune',
          demoUrl: config.demoUrl || 'https://extractly.ai/demo',
          template: config.messageTemplate,
        }),
      });
      const data = await res.json();
      setPreviewMsg(data.message || data.error || 'No message generated');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setPreviewMsg(`Error: ${msg}`);
    } finally {
      setPreviewLoading(false);
    }
  };

  const checkQsAvailability = async (bizId: number, force = false) => {
    setQsWaChecking(true);
    setQsWaError(null);
    try {
      if (!force) {
        const res = await fetch(`/api/leads/${bizId}/whatsapp-availability`);
        const data = await res.json();
        const currentStatus = data.status || data.data?.status;
        if (currentStatus && currentStatus !== 'UNKNOWN') {
          setQsWaStatus(currentStatus);
          const currentError = data.error || data.data?.error;
          if (currentError) setQsWaError(currentError);
          setQsWaChecking(false);
          return;
        }
      }
      const postRes = await fetch(`/api/leads/${bizId}/whatsapp-availability`, { method: 'POST' });
      const postData = await postRes.json();
      const resolvedStatus = postData.status || postData.data?.status || 'CHECK_FAILED';
      setQsWaStatus(resolvedStatus);
      const resolvedError = postData.error || postData.data?.error;
      if (resolvedError) setQsWaError(resolvedError);
    } catch (err: any) {
      setQsWaStatus('CHECK_FAILED');
      setQsWaError(err.message || 'Check failed');
    } finally {
      setQsWaChecking(false);
    }
  };

  const handleQsSelect = async (b: BusinessSearchResult) => {
    const cleanPhone = normalizePhoneNumberSync(b.phone || '', { city: b.city, location: config.location as string });
    const displayPhone = formatPhoneDisplay(cleanPhone);
    setQsSelected({ ...b, phone: cleanPhone, rawPhone: b.phone, displayPhone });
    setQsSearch('');
    setQsBusinesses([]);
    setQsLoading(true);
    checkQsAvailability(b.id);
    try {
      const res = await fetch('/api/autosender/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: b.id, template: config.messageTemplate }),
      });
      const data = await res.json();
      if (data.success) {
        setQsMessage(data.message);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setQsLoading(false);
    }
  };

  const handleQsSend = async () => {
    if (!qsSelected || !qsMessage) return;
    if (qsWaStatus === 'NOT_AVAILABLE') {
      alert('Outreach Blocked: Verified that this mobile number is NOT AVAILABLE on WhatsApp.');
      return;
    }
    if (qsWaStatus === 'UNKNOWN') {
      await checkQsAvailability(qsSelected.id);
      return;
    }
    setQsSending(true);
    try {
      const res = await fetch('/api/autosender/send-custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: qsSelected.id, message: qsMessage }),
      });
      const data = await res.json();
      if (data.success) {
        alert('Message sent successfully!');
        setQsSelected(null);
        setQsMessage('');
        setQsWaStatus('UNKNOWN');
        fetchLogs(1);
      } else {
        alert(`Failed to send: ${data.error}`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      alert(`Error: ${msg}`);
    } finally {
      setQsSending(false);
    }
  };

  // ─── Status Computation ───────────────────────────────────────────────────

  const isRunning = targetStatus?.pipelineRunning || todayRun?.status === 'RUNNING';
  const totalTarget = config.dailyQualifiedLeadTarget || targetStatus?.target || 10;
  const currentQualified = targetStatus?.qualified ?? todayRun?.qualified ?? 0;
  const existingQualified = targetStatus?.existingQualified ?? todayRun?.existingQualified ?? 0;
  const remainingRequired = Math.max(0, totalTarget - currentQualified);
  const extraQualified = Math.max(0, currentQualified - totalTarget);
  const progressPercent = Math.min(100, Math.round((currentQualified / totalTarget) * 100));

  // Determine Primary Status Badge Text
  let pipelineDisplayStatus = 'READY';
  let badgeClass = 'dp-status-ready';

  if (isRunning) {
    if (currentQualified >= totalTarget) {
      pipelineDisplayStatus = 'PROCESSING_OUTREACH';
      badgeClass = 'dp-status-reached';
    } else {
      pipelineDisplayStatus = 'FINDING_MORE_LEADS';
      badgeClass = 'dp-status-finding';
    }
  } else if (todayRun?.stopReason === 'WAITING_FOR_WHATSAPP' || targetStatus?.runStatus === 'WAITING' || (todayRun?.status === 'BLOCKED' && todayRun?.stopReason === 'WAITING_FOR_WHATSAPP')) {
    pipelineDisplayStatus = 'WAITING_FOR_WHATSAPP';
    badgeClass = 'dp-status-waiting';
  } else if (todayRun?.status === 'COMPLETED' || currentQualified >= totalTarget) {
    pipelineDisplayStatus = 'TARGET_REACHED';
    badgeClass = 'dp-status-completed';
  } else if (todayRun?.status === 'PARTIAL') {
    pipelineDisplayStatus = 'PARTIAL';
    badgeClass = 'dp-status-partial';
  } else if (todayRun?.status === 'CANCELLED') {
    pipelineDisplayStatus = 'CANCELLED';
    badgeClass = 'dp-status-cancelled';
  } else if (todayRun?.status === 'FAILED') {
    pipelineDisplayStatus = 'FAILED';
    badgeClass = 'dp-status-failed';
  } else if (todayRun?.status === 'BLOCKED') {
    pipelineDisplayStatus = 'BLOCKED';
    badgeClass = 'dp-status-blocked';
  } else {
    pipelineDisplayStatus = 'READY';
    badgeClass = 'dp-status-ready';
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="as-root animate-in fade-in duration-500">
      {/* ── STEP 1: Main Header & Primary Identity ── */}
      <div className="as-header">
        <div className="as-header-left">
          <div className="as-header-icon" style={{ background: 'linear-gradient(135deg, #0284c7, #06b6d4)' }}>
            <Play className="w-7 h-7 fill-white text-white" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h1 className="as-title">DAILY PIPELINE</h1>
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', border: '1px solid rgba(56, 189, 248, 0.25)', fontWeight: 600 }}>
                Control Center
              </span>
              <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 6, background: '#1c1917', color: '#a8a29e', fontFamily: 'monospace' }}>
                Role: {userRole}
              </span>
            </div>
            <p className="as-subtitle">
              Find qualified leads every day and automatically move them into personalized WhatsApp outreach.
            </p>
          </div>
        </div>

        <div className="as-header-right" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={fetchTargetStatus}
            disabled={statusLoading}
            className="as-btn as-btn-ghost text-xs"
            title="Refresh status"
            style={{ padding: '8px 12px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canUpdateConfig && (
            <button
              onClick={handleSaveConfig}
              disabled={saving}
              className="as-btn as-btn-secondary text-xs"
              style={{ padding: '8px 14px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          )}

          {isRunning ? (
            <button
              onClick={() => setShowStopConfirmModal(true)}
              disabled={stopping || !canCancel}
              className="as-btn as-btn-secondary text-xs"
              style={{ background: '#7f1d1d', color: '#fca5a5', border: '1px solid #991b1b', padding: '8px 16px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {stopping ? 'Stopping...' : 'Stop Pipeline'}
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {(targetStatus?.existingQualified || 0) > 0 && (
                <button
                  onClick={handleOutreachPendingLeads}
                  disabled={triggering || outreachingPending || !canRun}
                  className="as-btn as-btn-primary text-xs"
                  style={{
                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                    border: 'none',
                    padding: '8px 18px',
                    borderRadius: 10,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    color: '#ffffff',
                    fontWeight: 600,
                  }}
                  title="Directly outreach to existing qualified leads without scraping"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  {outreachingPending ? 'Starting Outreach...' : `Outreach Pending (${targetStatus?.existingQualified})`}
                </button>
              )}
              <button
                onClick={() => setShowRunConfirmModal(true)}
                disabled={triggering || outreachingPending || !canRun}
                className="as-btn as-btn-primary text-xs"
                style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '8px 18px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {triggering ? 'Starting...' : 'Run Daily Pipeline'}
              </button>
            </div>
          )}
        </div>
      </div>

      {saveSuccess && (
        <div style={{ marginBottom: 16, padding: '10px 16px', borderRadius: 10, background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', color: '#4ade80', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 className="w-4 h-4" />
          Daily Pipeline Configuration successfully saved!
        </div>
      )}

      {saveError && (
        <div style={{ marginBottom: 16, padding: '10px 16px', borderRadius: 10, background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
          <XCircle className="w-4 h-4" />
          {saveError}
        </div>
      )}

      {/* ── STEP 2: Top Status Bar ── */}
      <div className="dp-top-bar">
        <div className="dp-top-summary">
          <div className="dp-metric-pill">
            <span className="dp-metric-label">Daily Target</span>
            <span className="dp-metric-val" style={{ color: '#38bdf8' }}>{totalTarget}</span>
          </div>

          <div style={{ width: 1, height: 28, background: '#272733' }} />

          <div className="dp-metric-pill">
            <span className="dp-metric-label">Eligible Qualified</span>
            <span className="dp-metric-val" style={{ color: '#4ade80' }}>{currentQualified}</span>
          </div>

          <div style={{ width: 1, height: 28, background: '#272733' }} />

          <div className="dp-metric-pill">
            <span className="dp-metric-label">Still Remaining</span>
            <span className="dp-metric-val" style={{ color: remainingRequired > 0 ? '#facc15' : '#4ade80' }}>
              {remainingRequired}
            </span>
          </div>

          <div style={{ width: 1, height: 28, background: '#272733' }} />

          <div className="dp-metric-pill">
            <span className="dp-metric-label">Pipeline Status</span>
            <div style={{ marginTop: 2 }}>
              <span className={`dp-status-badge ${badgeClass}`}>
                <span className="as-status-dot" style={{ width: 7, height: 7 }} />
                {pipelineDisplayStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setShowTargetInfoModal(true)}
            className="as-btn as-btn-ghost text-xs"
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#38bdf8',
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
            }}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Target: <strong style={{ color: '#f4f4f5' }}>{((config.businessType as string) || 'Dental Clinic').toUpperCase()}</strong> in <strong style={{ color: '#f4f4f5' }}>{(config.location as string) || 'Pune'}</strong></span>
          </button>
          <button
            onClick={() => setShowExplainModal(true)}
            className="as-btn as-btn-ghost text-xs"
            style={{ padding: '6px 12px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 5, color: '#38bdf8' }}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Explain Numbers
          </button>
        </div>
      </div>

      {/* ── TODAY'S SCRAPING TARGET BANNER ── */}
      <div
        style={{
          marginBottom: 20,
          padding: '14px 18px',
          borderRadius: 12,
          background: 'linear-gradient(135deg, rgba(20, 20, 26, 0.95), rgba(28, 28, 38, 0.95))',
          border: '1px solid rgba(56, 189, 248, 0.28)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.35)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.2), rgba(16, 185, 129, 0.2))',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#38bdf8',
            }}
          >
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Today&apos;s Active Scraping Target:
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  padding: '2px 10px',
                  borderRadius: 6,
                  background: 'rgba(56, 189, 248, 0.15)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  color: '#38bdf8',
                  letterSpacing: '0.04em',
                }}
              >
                🏢 {((config.businessType as string) || 'DENTAL CLINIC').toUpperCase()}
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '2px 10px',
                  borderRadius: 6,
                  background: 'rgba(244, 63, 94, 0.15)',
                  border: '1px solid rgba(244, 63, 94, 0.4)',
                  color: '#fb7185',
                }}
              >
                📍 {(config.location as string) || 'Pune'}
              </span>
            </div>
            <p style={{ fontSize: 12, color: '#cbd5e1', margin: '4px 0 0' }}>
              Scraping Query:{' '}
              <code style={{ color: '#a5f3fc', background: '#09090b', padding: '2px 6px', borderRadius: 4, fontSize: 11 }}>
                {`"${((config.businessType as string) || 'DENTAL CLINIC').toUpperCase()} in ${(config.location as string) || 'Pune'}"`}
              </code>{' '}
              · Rating: {config.minRating as number}★–{config.maxRating as number}★ · Reviews: {config.minReviews as number}+ · Hot Leads Only: {config.onlyHotLeads ? 'Yes' : 'No'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setShowTargetInfoModal(true)}
            className="as-btn as-btn-ghost text-xs"
            style={{ padding: '7px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#38bdf8', border: '1px solid #272733' }}
          >
            <Info className="w-3.5 h-3.5" />
            Scraping Details
          </button>
          <button
            onClick={() => setActiveTab('targeting')}
            className="as-btn as-btn-ghost text-xs"
            style={{ padding: '7px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6, color: '#a1a1aa', border: '1px solid #272733' }}
          >
            <Sliders className="w-3.5 h-3.5" />
            Change Target
          </button>
        </div>
      </div>

      {/* ── STEP 2.5: PARTIAL RUN EXPLANATION BANNER ── */}
      {todayRun?.status === 'PARTIAL' && (
        <div
          style={{
            marginBottom: 20,
            padding: '16px 20px',
            borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.12), rgba(245, 158, 11, 0.06))',
            border: '1px solid rgba(234, 179, 8, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'rgba(234, 179, 8, 0.2)',
                  border: '1px solid rgba(234, 179, 8, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#eab308',
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#fef08a' }}>
                    {(todayRun.qualified ?? currentQualified) >= (todayRun.target ?? totalTarget)
                      ? `Acquisition Target Satisfied (${todayRun.qualified ?? currentQualified} / ${todayRun.target ?? totalTarget} Qualified Leads)`
                      : `Pipeline Completed With Partial Leads (${todayRun.qualified ?? currentQualified} / ${todayRun.target ?? totalTarget} Qualified Leads)`}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'rgba(234, 179, 8, 0.2)',
                      color: '#facc15',
                      border: '1px solid rgba(234, 179, 8, 0.35)',
                    }}
                  >
                    PARTIAL RUN
                  </span>
                </div>
                <p style={{ fontSize: 12, color: '#fef9c3', margin: '4px 0 0', lineHeight: 1.5 }}>
                  {todayRun.error || (
                    (todayRun.qualified ?? currentQualified) >= (todayRun.target ?? totalTarget)
                      ? `All ${todayRun.target ?? totalTarget} qualified leads were secured in acquisition. Run marked partial due to outreach/availability delivery outcomes.`
                      : `Target of ${todayRun.target ?? totalTarget} qualified leads was not fully satisfied. Discovered and qualified ${todayRun.qualified ?? currentQualified} leads before stopping.`
                  )}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('targeting')}
              className="as-btn as-btn-secondary text-xs"
              style={{ padding: '6px 14px', borderRadius: 8, background: '#1e1b4b', color: '#c7d2fe', border: '1px solid #3730a3', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              Adjust Safety Limits / Sources
            </button>
          </div>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: 8,
              background: 'rgba(0, 0, 0, 0.45)',
              border: '1px solid rgba(234, 179, 8, 0.2)',
              fontSize: 11,
              color: '#d4d4d8',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 10,
            }}
          >
            <div>
              <span style={{ color: '#facc15', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Acquisition Status: </span>
              <span style={{ color: '#f4f4f5' }}>
                {todayRun.stopReason === 'TARGET_REACHED'
                  ? 'Target reached: All qualified leads acquired.'
                  : todayRun.stopReason === 'NO_MORE_CONFIGURED_SOURCES'
                  ? ((todayRun.qualified ?? currentQualified) === 0
                      ? 'All configured sources exhausted without discovering new qualified leads.'
                      : 'All configured sources processed before reaching target.')
                  : todayRun.stopReason === 'SCRAPER_FAILED'
                  ? 'Scraper failure: Search source timed out or failed to return listings.'
                  : todayRun.stopReason === 'MAX_BUSINESSES_REACHED'
                  ? 'Safety limit reached: Maximum businesses to scrape per run exceeded.'
                  : todayRun.stopReason === 'MAX_RUNTIME_REACHED'
                  ? 'Safety limit reached: Maximum pipeline runtime in minutes exceeded.'
                  : todayRun.stopReason === 'ZERO_QUALIFIED_LEADS'
                  ? 'Zero qualified leads discovered during acquisition.'
                  : (todayRun.stopReason || 'Configured sources processed.')}
              </span>
            </div>

            <div>
              <span style={{ color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Outreach Action: </span>
              <span style={{ color: '#f4f4f5' }}>
                {(todayRun.sent ?? 0) > 0 ? (
                  <>Outreach dispatched to {todayRun.sent} verified WhatsApp leads (available inventory sent).</>
                ) : (todayRun.failed ?? 0) > 0 ? (
                  <>
                    Outreach attempted for {todayRun.sendable ?? todayRun.selected ?? 1} sendable lead(s), but encountered delivery failure ({todayRun.error || 'Gateway/Tenant error'}). All {todayRun.qualified ?? currentQualified} qualified leads are saved in database inventory.
                  </>
                ) : (todayRun.whatsappAvailable === 0 && (todayRun.whatsappChecked ?? 0) > 0) ? (
                  <>
                    Outreach evaluated {todayRun.whatsappChecked} qualified leads: 0 had registered WhatsApp numbers ({todayRun.whatsappUnavailable ?? 0} numbers checked were unavailable). All leads remain saved in inventory.
                  </>
                ) : (todayRun.qualified ?? currentQualified) === 0 ? (
                  'Outreach was not started because 0 qualified leads were found in acquisition.'
                ) : Boolean(config.allowPartialOutreach ?? targetStatus?.safetyLimits?.allowPartialOutreach) ? (
                  <>
                    Partial outreach is active. Available qualified leads are dispatched to WhatsApp gateway. All {todayRun.qualified ?? currentQualified} qualified leads are saved in inventory.
                  </>
                ) : (
                  <>
                    Outreach was safely held because <em>&ldquo;Do not send partial outreach&rdquo;</em> is active. All {todayRun.qualified ?? currentQualified} qualified leads are saved in your database inventory.
                  </>
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── STEP 16: Sandesh WhatsApp Connection Bar ── */}
      <div style={{ marginBottom: 20, padding: '14px 18px', borderRadius: 12, background: '#111', border: '1px solid #222', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22c55e', fontSize: 18 }}>
            💬
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>Sandesh WhatsApp Engine</span>
              {sandeshConnection?.status === 'CONNECTED' ? (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid rgba(34, 197, 94, 0.3)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80' }} />
                  Connected ({sandeshConnection.phoneNumber || '+917057393983'})
                </span>
              ) : (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                  ● Disconnected
                </span>
              )}
            </div>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0' }}>
              {sandeshConnection?.status === 'CONNECTED'
                ? 'Outreach ready. Automated campaigns and manual dispatches will send via live gateway.'
                : 'Outreach cannot start until WhatsApp is connected. The pipeline will qualify leads, but won&apos;t queue/send outreach until reconnected.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link
            href="/messages"
            className="as-btn as-btn-ghost text-xs"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8 }}
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open Message Room
          </Link>
          <button
            onClick={handleSendNow}
            disabled={sendingNow || sandeshConnection?.status !== 'CONNECTED'}
            className="as-btn as-btn-secondary text-xs"
            style={{ padding: '6px 12px', borderRadius: 8 }}
          >
            {sendingNow ? 'Sending...' : '⚡ Send Now'}
          </button>
        </div>
      </div>

      {/* ── STEP 3 & STEP 4: Hero Cards (Today's Qualified Lead Target & Target Fulfillment) ── */}
      <div className="dp-hero-grid">
        {/* CARD 1: TODAY'S QUALIFIED LEAD TARGET */}
        <div className="dp-card" style={{ borderLeft: '4px solid #38bdf8' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Target className="w-5 h-5 text-sky-400" />
              <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>
                Today&apos;s Qualified Lead Target
              </h3>
            </div>
            <span style={{ fontSize: 11, color: '#38bdf8', fontWeight: 600 }}>
              Primary Goal
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 12 }}>
            <div className="dp-target-stepper">
              <button
                type="button"
                className="dp-stepper-btn"
                onClick={() => setConfig((p) => ({ ...p, dailyQualifiedLeadTarget: Math.max(1, p.dailyQualifiedLeadTarget - 1) }))}
              >
                -
              </button>
              <input
                type="number"
                min="1"
                max="500"
                className="dp-target-input"
                value={config.dailyQualifiedLeadTarget}
                onChange={(e) => setConfig((p) => ({ ...p, dailyQualifiedLeadTarget: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
              />
              <button
                type="button"
                className="dp-stepper-btn"
                onClick={() => setConfig((p) => ({ ...p, dailyQualifiedLeadTarget: p.dailyQualifiedLeadTarget + 1 }))}
              >
                +
              </button>
            </div>
            <span style={{ fontSize: 13, color: '#94a3b8' }}>
              Eligible qualified leads required today
            </span>
          </div>

          {/* Toggle: Scrape until target is reached */}
          <div style={{ marginTop: 14, padding: '12px 14px', background: '#141418', borderRadius: 10, border: '1px solid #22222b', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0' }}>Scrape until target is reached</div>
              <p style={{ fontSize: 11, color: '#71717a', margin: '2px 0 0' }}>
                The pipeline will continue discovering, analyzing, and qualifying leads until the target is reached.
              </p>
            </div>
            <button
              type="button"
              className={`as-toggle ${config.scrapeUntilTarget ? 'as-toggle-on' : 'as-toggle-off'}`}
              onClick={() => setConfig((p) => ({ ...p, scrapeUntilTarget: !p.scrapeUntilTarget }))}
            >
              <span className="as-toggle-thumb" />
            </button>
          </div>

          {/* Progress Bar & Breakdown */}
          <div className="dp-progress-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
              <span style={{ color: '#94a3b8' }}>
                Progress: <b style={{ color: '#f4f4f5' }}>{currentQualified}</b> / {totalTarget}
              </span>
              <span style={{ color: currentQualified >= totalTarget ? '#4ade80' : '#38bdf8', fontWeight: 700 }}>
                {progressPercent}%
              </span>
            </div>
            <div className="dp-progress-bar">
              <div className="dp-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a', marginTop: 10 }}>
            <span>Target: <b>{totalTarget}</b></span>
            <span>Existing Qualified: <b>{existingQualified}</b></span>
            <span>Remaining: <b style={{ color: remainingRequired > 0 ? '#facc15' : '#4ade80' }}>{remainingRequired}</b></span>
          </div>
        </div>

        {/* CARD 2: TARGET FULFILLMENT ENGINE STATUS */}
        <div className="dp-card" style={{ borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Layers className="w-5 h-5 text-emerald-400" />
              <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>
                Target Fulfillment Engine
              </h3>
            </div>
            <span style={{ fontSize: 11, color: currentQualified >= totalTarget ? '#4ade80' : '#facc15', fontWeight: 600 }}>
              {currentQualified >= totalTarget ? 'TARGET REACHED' : 'ADAPTIVE DISCOVERY'}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 14 }}>
            <div style={{ background: '#141418', padding: '10px 12px', borderRadius: 8, border: '1px solid #22222b' }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#71717a', fontWeight: 700 }}>Target</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#f4f4f5', marginTop: 2 }}>{totalTarget}</div>
            </div>
            <div style={{ background: '#141418', padding: '10px 12px', borderRadius: 8, border: '1px solid #22222b' }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#71717a', fontWeight: 700 }}>Qualified</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#4ade80', marginTop: 2 }}>{currentQualified}</div>
            </div>
            <div style={{ background: '#141418', padding: '10px 12px', borderRadius: 8, border: '1px solid #22222b' }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#71717a', fontWeight: 700 }}>Still Needed</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: remainingRequired > 0 ? '#facc15' : '#4ade80', marginTop: 2 }}>
                {remainingRequired}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, padding: '12px 14px', background: '#141418', borderRadius: 10, border: '1px solid #22222b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: '#71717a' }}>Current Stage:</span>
              <span style={{ color: '#f4f4f5', fontWeight: 600 }}>
                {isRunning ? (todayRun?.currentStage || 'Analyzing new businesses') : (currentQualified >= totalTarget ? 'Target Fulfilled' : 'Idle / Scheduled')}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ color: '#71717a' }}>Estimated Next Action:</span>
              <span style={{ color: '#38bdf8', fontWeight: 600 }}>
                {currentQualified >= totalTarget
                  ? 'Select leads for outreach limit & dispatch'
                  : (isRunning ? 'Continue scraping next batch' : `Run scheduled at ${config.scheduleTime}`)}
              </span>
            </div>
          </div>

          <div style={{ marginTop: 14, fontSize: 12, color: currentQualified >= totalTarget ? '#4ade80' : '#cbd5e1', lineHeight: 1.5 }}>
            {currentQualified >= totalTarget ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Target reached. <b>{currentQualified} qualified found</b> ({totalTarget} required{extraQualified > 0 ? `, ${extraQualified} extra eligible leads` : ''}). Scraping has stopped and outreach is ready to begin.
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <b>{remainingRequired} more eligible qualified leads</b> are required before outreach starts. The pipeline will scrape and qualify automatically.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── STEP 5: P6.6 Stage-by-Stage Funnel Status (7 Stages) ── */}
      <div className="dp-flow-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers className="w-4 h-4 text-emerald-400" />
            <h3 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>
              Stage Progression & Checkpoints
            </h3>
          </div>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>
            Current Stage: <strong style={{ color: '#38bdf8' }}>{todayRun?.currentStage || (isRunning ? 'SCRAPING' : 'IDLE')}</strong>
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
          {(() => {
            const stageStatuses: Record<string, string> = targetStatus?.stageStatuses || todayRun?.metadata?.stageStatuses || {};
            const retryCounts: Record<string, number> = targetStatus?.retryCounts || todayRun?.metadata?.retryCounts || {};
            const timelineEntries: any[] = todayRun?.metadata?.timeline || [];

            const isScrapingFailed = todayRun?.currentStage === 'SCRAPING_FAILED' || stageStatuses['DISCOVERY'] === 'FAILED';
            const isScrapingRetrying = stageStatuses['DISCOVERY'] === 'RETRYING' || stageStatuses['BUSINESS_PERSISTENCE'] === 'RETRYING';
            const isScrapingActive = isRunning && (todayRun?.currentStage === 'SCRAPING' || todayRun?.currentStage === 'DEDUPLICATION' || stageStatuses['DISCOVERY'] === 'RUNNING');
            const isScrapingDone = (todayRun?.scraped ?? 0) > 0 || ['ANALYSIS', 'QUALIFICATION', 'TARGET_REACHED', 'SELECTION', 'WHATSAPP_CHECK', 'WHATSAPP_AVAILABILITY_CHECK', 'MESSAGE_GENERATION', 'SENDING', 'COMPLETE'].includes(todayRun?.currentStage || '') || stageStatuses['DISCOVERY'] === 'COMPLETED';
            const scrapeRetries = (retryCounts['DISCOVERY'] || 0) + (retryCounts['BUSINESS_PERSISTENCE'] || 0);

            const isAnalysisFailed = todayRun?.currentStage === 'ANALYSIS_FAILED' || stageStatuses['ANALYSIS'] === 'FAILED';
            const isAnalysisRetrying = stageStatuses['ANALYSIS'] === 'RETRYING';
            const isAnalysisActive = isRunning && (todayRun?.currentStage === 'ANALYSIS' || stageStatuses['ANALYSIS'] === 'RUNNING');
            const isAnalysisDone = (todayRun?.analyzed ?? 0) > 0 || ['QUALIFICATION', 'TARGET_REACHED', 'SELECTION', 'WHATSAPP_CHECK', 'WHATSAPP_AVAILABILITY_CHECK', 'MESSAGE_GENERATION', 'SENDING', 'COMPLETE'].includes(todayRun?.currentStage || '') || stageStatuses['ANALYSIS'] === 'COMPLETED';
            const analysisRetries = retryCounts['ANALYSIS'] || 0;

            const isQualFailed = todayRun?.currentStage === 'QUALIFICATION_FAILED' || stageStatuses['QUALIFICATION'] === 'FAILED';
            const isQualRetrying = stageStatuses['QUALIFICATION'] === 'RETRYING';
            const isQualActive = isRunning && (todayRun?.currentStage === 'QUALIFICATION' || stageStatuses['QUALIFICATION'] === 'RUNNING');
            const isQualDone = currentQualified > 0 || ['TARGET_REACHED', 'SELECTION', 'WHATSAPP_CHECK', 'WHATSAPP_AVAILABILITY_CHECK', 'MESSAGE_GENERATION', 'SENDING', 'COMPLETE'].includes(todayRun?.currentStage || '') || stageStatuses['QUALIFICATION'] === 'COMPLETED';
            const qualRetries = retryCounts['QUALIFICATION'] || 0;

            const isTargetReached = currentQualified >= totalTarget;

            const isWaDisconnected = todayRun?.status === 'BLOCKED' || todayRun?.stopReason === 'WAITING_FOR_WHATSAPP' || todayRun?.currentStage === 'WHATSAPP_FAILED' || stageStatuses['WHATSAPP_CONNECTION'] === 'WAITING';
            const isWaRetrying = stageStatuses['WHATSAPP_AVAILABILITY'] === 'RETRYING' || stageStatuses['WHATSAPP_CONNECTION'] === 'RETRYING';
            const isWaActive = isRunning && (todayRun?.currentStage === 'WHATSAPP_CHECK' || todayRun?.currentStage === 'WHATSAPP_AVAILABILITY_CHECK' || stageStatuses['WHATSAPP_AVAILABILITY'] === 'RUNNING');
            const isWaDone = !isWaDisconnected && ((todayRun?.whatsappAvailable ?? 0) > 0 || ['SELECTION', 'MESSAGE_GENERATION', 'SENDING', 'COMPLETE'].includes(todayRun?.currentStage || '') || stageStatuses['WHATSAPP_AVAILABILITY'] === 'COMPLETED');
            const waRetries = (retryCounts['WHATSAPP_CONNECTION'] || 0) + (retryCounts['WHATSAPP_AVAILABILITY'] || 0);

            const isMsgRetrying = stageStatuses['MESSAGE_GENERATION'] === 'RETRYING' || stageStatuses['MESSAGE_VALIDATION'] === 'RETRYING';
            const isMsgActive = isRunning && (todayRun?.currentStage === 'MESSAGE_GENERATION' || stageStatuses['MESSAGE_GENERATION'] === 'RUNNING');
            const isMsgDone = (todayRun?.generated ?? 0) > 0 || ['SENDING', 'COMPLETE'].includes(todayRun?.currentStage || '') || stageStatuses['MESSAGE_GENERATION'] === 'COMPLETED';
            const msgRetries = (retryCounts['MESSAGE_GENERATION'] || 0) + (retryCounts['MESSAGE_VALIDATION'] || 0);

            const isSendRetrying = stageStatuses['SEND'] === 'RETRYING' || stageStatuses['OUTREACH_QUEUE'] === 'RETRYING';
            const isSendActive = isRunning && (todayRun?.currentStage === 'SENDING' || stageStatuses['SEND'] === 'RUNNING');
            const isSendDone = (todayRun?.sent ?? (logStats.SENT || 0)) > 0 || todayRun?.currentStage === 'COMPLETE' || stageStatuses['SEND'] === 'COMPLETED';
            const sendRetries = (retryCounts['SEND'] || 0) + (retryCounts['OUTREACH_QUEUE'] || 0);

            const stagesList = [
              {
                id: 'scraping',
                label: '1. Scraping',
                icon: isScrapingFailed ? '[!]' : isScrapingRetrying ? '[↻]' : isScrapingActive ? '[→]' : isScrapingDone ? '[✓]' : '[ ]',
                color: isScrapingFailed ? '#ef4444' : isScrapingRetrying ? '#38bdf8' : isScrapingActive ? '#38bdf8' : isScrapingDone ? '#4ade80' : '#71717a',
                detail: isScrapingRetrying ? `Retrying discovery...` : `${targetStatus?.scraped ?? todayRun?.scraped ?? 0} found${scrapeRetries > 0 ? ` (${scrapeRetries} retries)` : ''}`,
              },
              {
                id: 'analysis',
                label: '2. Analysis',
                icon: isAnalysisFailed ? '[!]' : isAnalysisRetrying ? '[↻]' : isAnalysisActive ? '[→]' : isAnalysisDone ? '[✓]' : '[ ]',
                color: isAnalysisFailed ? '#ef4444' : isAnalysisRetrying ? '#38bdf8' : isAnalysisActive ? '#38bdf8' : isAnalysisDone ? '#4ade80' : '#71717a',
                detail: isAnalysisRetrying ? `Retrying failed items...` : `${targetStatus?.analyzed ?? todayRun?.analyzed ?? 0} analyzed${analysisRetries > 0 ? ` (${analysisRetries} retries)` : ''}`,
              },
              {
                id: 'qualification',
                label: '3. Qualification',
                icon: isQualFailed ? '[!]' : isQualRetrying ? '[↻]' : isQualActive ? '[→]' : isQualDone ? '[✓]' : '[ ]',
                color: isQualFailed ? '#ef4444' : isQualRetrying ? '#38bdf8' : isQualActive ? '#38bdf8' : isQualDone ? '#4ade80' : '#71717a',
                detail: isQualRetrying ? `Retrying qualification...` : `${currentQualified} qualified${qualRetries > 0 ? ` (${qualRetries} retries)` : ''}`,
              },
              {
                id: 'target',
                label: '4. Target',
                icon: isTargetReached ? '[✓]' : isRunning ? '[→]' : '[ ]',
                color: isTargetReached ? '#4ade80' : isRunning ? '#38bdf8' : '#71717a',
                detail: `${currentQualified} / ${totalTarget} ${isTargetReached ? 'reached' : 'needed'}`,
              },
              {
                id: 'whatsapp',
                label: '5. WhatsApp',
                icon: isWaDisconnected ? '[⏸]' : isWaRetrying ? '[↻]' : isWaActive ? '[→]' : isWaDone ? '[✓]' : '[ ]',
                color: isWaDisconnected ? '#facc15' : isWaRetrying ? '#38bdf8' : isWaActive ? '#38bdf8' : isWaDone ? '#4ade80' : '#71717a',
                detail: isWaDisconnected ? 'Disconnected (waiting)' : isWaRetrying ? 'Retrying check...' : (isWaActive ? 'Checking availability' : `${targetStatus?.whatsappAvailable ?? todayRun?.whatsappAvailable ?? 0} available`),
              },
              {
                id: 'message',
                label: '6. Message Gen',
                icon: isMsgRetrying ? '[↻]' : isMsgActive ? '[→]' : isMsgDone ? '[✓]' : '[ ]',
                color: isMsgRetrying ? '#38bdf8' : isMsgActive ? '#38bdf8' : isMsgDone ? '#4ade80' : '#71717a',
                detail: isMsgRetrying ? 'Regenerating failed...' : `${todayRun?.generated ?? 0} generated${msgRetries > 0 ? ` (${msgRetries} retries)` : ''}`,
              },
              {
                id: 'sending',
                label: '7. Sending',
                icon: isSendRetrying ? '[↻]' : isSendActive ? '[→]' : isSendDone ? '[✓]' : '[ ]',
                color: isSendRetrying ? '#38bdf8' : isSendActive ? '#38bdf8' : isSendDone ? '#4ade80' : '#71717a',
                detail: isSendRetrying ? 'Retrying send...' : `${todayRun?.sent ?? (logStats.SENT || 0)} sent${sendRetries > 0 ? ` (${sendRetries} retries)` : ''}`,
              },
            ];

            return (
              <>
                {stagesList.map((stg) => (
                  <div
                    key={stg.id}
                    style={{
                      background: '#141418',
                      border: `1px solid ${stg.color === '#71717a' ? '#22222b' : stg.color + '44'}`,
                      borderRadius: 8,
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#f4f4f5' }}>{stg.label}</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: stg.color }}>{stg.icon}</span>
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8', lineHeight: 1.3 }}>{stg.detail}</div>
                  </div>
                ))}

                {timelineEntries && timelineEntries.length > 0 && (
                  <div style={{ gridColumn: '1 / -1', marginTop: 10, paddingTop: 10, borderTop: '1px solid #22222b' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Recovery & Retry Timeline
                      </span>
                      <span style={{ fontSize: 10, color: '#64748b' }}>
                        {timelineEntries.length} checkpoint events
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 150, overflowY: 'auto' }}>
                      {timelineEntries.slice(-6).map((entry: any, i: number) => {
                        const isErr = entry.status === 'FAILED' || Boolean(entry.error);
                        const isRetry = entry.status === 'RETRYING' || (entry.attempt && entry.attempt > 1);
                        const isSuccess = entry.status === 'COMPLETED';
                        const isWait = entry.status === 'WAITING';
                        const color = isErr ? '#ef4444' : isRetry ? '#38bdf8' : isWait ? '#facc15' : isSuccess ? '#4ade80' : '#94a3b8';
                        const icon = isErr ? '✕' : isRetry ? '↻' : isWait ? '⏸' : isSuccess ? '✓' : '•';
                        return (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, background: '#101014', padding: '4px 8px', borderRadius: 6, border: '1px solid #1c1c24' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                              <span style={{ color, fontWeight: 800, width: 14 }}>{icon}</span>
                              <span style={{ color: '#f4f4f5', fontWeight: 600 }}>{entry.stage}</span>
                              {entry.attempt ? <span style={{ color: '#38bdf8', fontSize: 10 }}>(Attempt {entry.attempt})</span> : null}
                              {entry.message ? <span style={{ color: '#94a3b8', fontSize: 10, textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: 280 }}>{entry.message}</span> : null}
                            </div>
                            <span style={{ color: '#64748b', fontSize: 10, flexShrink: 0 }}>
                              {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* ── STEP 5: Visual Pipeline Flow ── */}
      <div className="dp-flow-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h3 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>
              End-to-End Daily Pipeline Flow
            </h3>
          </div>
          <span style={{ fontSize: 11, color: '#64748b' }}>
            Adaptive batches stop immediately when qualified target is reached
          </span>
        </div>

        <div className="dp-flow-track">
          {[
            { label: 'Target', val: totalTarget, active: true },
            { label: 'Existing DB', val: existingQualified, active: true },
            { label: 'Discover', val: todayRun?.discovered ?? '—', active: isRunning },
            { label: 'Scrape', val: targetStatus?.scraped ?? todayRun?.scraped ?? 0, active: isRunning },
            { label: 'Deduplicate', val: todayRun?.skipped ? `-${todayRun.skipped}` : '0', active: isRunning },
            { label: 'Analyze', val: targetStatus?.analyzed ?? todayRun?.analyzed ?? 0, active: isRunning },
            { label: 'Qualify', val: currentQualified, active: currentQualified > 0 },
            { label: 'WA Avail', val: targetStatus?.whatsappAvailable ?? todayRun?.whatsappAvailable ?? 0, active: (targetStatus?.whatsappAvailable ?? todayRun?.whatsappAvailable ?? 0) > 0 },
            { label: 'Sendable', val: targetStatus?.sendable ?? todayRun?.sendable ?? 0, active: (targetStatus?.sendable ?? todayRun?.sendable ?? 0) > 0 },
            { label: 'Reached?', val: currentQualified >= totalTarget ? 'YES' : 'NO', active: currentQualified >= totalTarget },
            { label: 'Select', val: Math.min(targetStatus?.sendable ?? todayRun?.sendable ?? currentQualified, (config.dailySendLimit as number) || totalTarget), active: (targetStatus?.sendable ?? todayRun?.sendable ?? currentQualified) >= totalTarget },
            { label: 'Generate AI', val: todayRun?.generated ?? 0, active: (todayRun?.generated ?? 0) > 0 },
            { label: 'Queue WhatsApp', val: todayRun?.queued ?? 0, active: (todayRun?.queued ?? 0) > 0 },
            { label: 'Sent', val: todayRun?.sent ?? (logStats.SENT || 0), active: (todayRun?.sent || logStats.SENT || 0) > 0 },
            { label: 'Replies', val: todayRun?.replied ?? 0, active: (todayRun?.replied || 0) > 0 },
          ].map((stage, idx, arr) => (
            <React.Fragment key={stage.label}>
              <div className={`dp-flow-step ${stage.active ? 'dp-flow-step-active' : ''}`}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#71717a', fontWeight: 700 }}>{stage.label}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: stage.active ? '#38bdf8' : '#e2e8f0', marginTop: 2 }}>{stage.val}</div>
              </div>
              {idx < arr.length - 1 && <span className="dp-flow-arrow">→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ── STEP 17: Dashboard KPI Grid ── */}
      <div className="as-stats-bar" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', marginBottom: 24 }}>
        <div className="as-stat-card as-stat-blue">
          <div className="as-stat-num">{totalTarget}</div>
          <div className="as-stat-label">Target Qualified</div>
        </div>
        <div className="as-stat-card as-stat-green">
          <div className="as-stat-num">{currentQualified}</div>
          <div className="as-stat-label">Eligible Qualified</div>
        </div>
        <div className="as-stat-card as-stat-green">
          <div className="as-stat-num">🟢 {targetStatus?.whatsappAvailable ?? todayRun?.whatsappAvailable ?? 0}</div>
          <div className="as-stat-label">WhatsApp Available</div>
        </div>
        <div className="as-stat-card as-stat-red">
          <div className="as-stat-num">🔴 {targetStatus?.whatsappUnavailable ?? todayRun?.whatsappUnavailable ?? 0}</div>
          <div className="as-stat-label">WhatsApp Unavailable</div>
        </div>
        <div className="as-stat-card as-stat-blue">
          <div className="as-stat-num">{targetStatus?.sendable ?? todayRun?.sendable ?? 0}</div>
          <div className="as-stat-label">Sendable Leads</div>
        </div>
        <div className="as-stat-card as-stat-purple">
          <div className="as-stat-num">{targetStatus?.scraped ?? todayRun?.scraped ?? 0}</div>
          <div className="as-stat-label">Scraped Businesses</div>
        </div>
        <div className="as-stat-card as-stat-blue">
          <div className="as-stat-num">{targetStatus?.analyzed ?? todayRun?.analyzed ?? 0}</div>
          <div className="as-stat-label">AI Analyzed</div>
        </div>
        <div className="as-stat-card as-stat-green">
          <div className="as-stat-num">{todayRun?.selected ?? Math.min(targetStatus?.sendable ?? currentQualified, (config.dailySendLimit as number) || totalTarget)}</div>
          <div className="as-stat-label">Selected for Send</div>
        </div>
        <div className="as-stat-card as-stat-green">
          <div className="as-stat-num">{todayRun?.sent ?? (logStats.SENT || 0)}</div>
          <div className="as-stat-label">WhatsApp Sent</div>
        </div>
        <div className="as-stat-card as-stat-purple">
          <div className="as-stat-num">{todayRun?.replied ?? 0}</div>
          <div className="as-stat-label">Replies Received</div>
        </div>
        <div className="as-stat-card as-stat-red">
          <div className="as-stat-num">{todayRun?.failed ?? (logStats.FAILED || 0)}</div>
          <div className="as-stat-label">Failed / Skipped</div>
        </div>
      </div>

      {/* ── Navigation Tabs (STEP 22: Progressive Disclosure) ── */}
      <div className="as-tabs" style={{ flexWrap: 'wrap', gap: 4 }}>
        {[
          { key: 'overview', label: 'Overview & Activity', icon: '📊' },
          { key: 'targeting', label: 'Lead Discovery & Targeting', icon: '🎯' },
          { key: 'qualification', label: 'Qualification Rules', icon: '⚖️' },
          { key: 'scraping', label: 'Adaptive Scraping & Safety', icon: '🔄' },
          { key: 'outreach', label: 'Outreach & AI Message', icon: '🚀' },
          { key: 'schedule', label: 'Daily Schedule', icon: '⏰' },
          { key: 'logs', label: `Logs (${logMeta.total})`, icon: '📋' },
          { key: 'history', label: 'Run History', icon: '📜' },
          { key: 'quick-send', label: 'Quick Send', icon: '⚡' },
        ].map((t) => (
          <button
            key={t.key}
            className={`as-tab ${activeTab === t.key ? 'as-tab-active' : ''}`}
            onClick={() => setActiveTab(t.key)}
          >
            <span>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {/* ──────────────────────────── TAB 1: OVERVIEW ──────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="as-panel">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 24 }}>
            <div style={{ padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Active Discovery Scope</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', marginTop: 4 }}>
                📍 {(config.location as string) || 'Pune'} · 🏢 {config.businessType ? (config.businessType as string).toUpperCase() : 'All Categories'}
              </div>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0' }}>
                Google Rating: {config.minRating as number}★ – {config.maxRating as number}★ · Min Reviews: {config.minReviews as number}+
              </p>
            </div>

            <div style={{ padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Next Scheduled Execution</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', marginTop: 4 }}>
                ⏰ {(config.scheduleTime as string) || '10:00'} IST ({(config.timezone as string) || 'Asia/Kolkata'})
              </div>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0' }}>
                Next Run: {(config.nextScheduledRun as string) || 'Tomorrow at 10:00 AM IST'}
              </p>
            </div>

            <div style={{ padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Outreach Limits</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', marginTop: 4 }}>
                🚀 Send Limit: {(config.dailySendLimit as number) || 10} / day
              </div>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0' }}>
                Separate from Qualified Target ({totalTarget} target vs {(config.dailySendLimit as number) || 10} outreach limit)
              </p>
            </div>
          </div>

          {/* STEP 18: Recent Activity */}
          <div className="as-section-title" style={{ marginTop: 24 }}>Recent Pipeline Activity</div>
          {logs.slice(0, 8).map((log) => (
            <div key={log.id} className="as-log-row">
              <span className={`as-badge ${log.status === 'SENT' ? 'as-badge-sent' : (log.status === 'FAILED' ? 'as-badge-failed' : 'as-badge-skipped')}`}>
                {log.status}
              </span>
              <div className="as-log-business">{log.business?.name || '—'}</div>
              <div className="as-log-phone">{log.phone}</div>
              <div className="as-log-time">{new Date(log.createdAt).toLocaleString()}</div>
            </div>
          ))}
          {logs.length === 0 && (
            <div className="as-empty">No automated messages recorded yet. Click &quot;Run Daily Pipeline&quot; to start.</div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 2: TARGETING (STEP 6) ──────────────────────────── */}
      {activeTab === 'targeting' && (
        <div className="as-panel">
          <div className="as-section-title">🎯 Lead Discovery & Targeting</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            These filters control which businesses are discovered and analyzed from search and directory sources. They do not directly determine whether a lead is qualified.
          </p>

          <div className="as-form-grid">
            <div className="as-field">
              <label className="as-label">Target Location / City</label>
              <input
                className="as-input"
                value={(config.location as string) || ''}
                onChange={(e) => setConfig((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Pune, Mumbai, Bangalore"
              />
              <span className="as-hint">Scraper searches exclusively within this city or geographic cluster</span>
            </div>

            <div className="as-field">
              <label className="as-label">Business Category / Industry</label>
              <select
                className="as-input as-select"
                value={
                  BUSINESS_TYPES.includes(((config.businessType as string) || '').toLowerCase())
                    ? ((config.businessType as string) || '').toLowerCase()
                    : (config.businessType ? 'custom' : '')
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    setConfig((p) => ({ ...p, businessType: p.businessType && !BUSINESS_TYPES.includes(String(p.businessType).toLowerCase()) ? p.businessType : '' }));
                  } else {
                    setConfig((p) => ({ ...p, businessType: val }));
                  }
                }}
              >
                <option value="">— All Business Types —</option>
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>{t.toUpperCase()}</option>
                ))}
              </select>

              {(!BUSINESS_TYPES.includes(((config.businessType as string) || '').toLowerCase()) ||
                ((config.businessType as string) || '').toLowerCase() === 'custom') && (
                <div style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    className="as-input"
                    value={(config.businessType as string) === 'custom' ? '' : (config.businessType as string) || ''}
                    onChange={(e) => setConfig((p) => ({ ...p, businessType: e.target.value }))}
                    placeholder="Type custom business category (e.g. Dental Clinic, Orthodontist)"
                  />
                </div>
              )}
              <span className="as-hint">Industry vertical to prioritize during automated search</span>
            </div>

            <div className="as-field">
              <label className="as-label">Google Rating Range (★)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  step="0.1"
                  min="1.0"
                  max="5.0"
                  className="as-input"
                  value={(config.minRating as number) ?? ''}
                  onChange={(e) => setConfig((p) => ({ ...p, minRating: parseFloat(e.target.value) || 0 }))}
                  placeholder="Min (e.g. 3.5)"
                />
                <span style={{ color: '#64748b', fontSize: 13 }}>to</span>
                <input
                  type="number"
                  step="0.1"
                  min="1.0"
                  max="5.0"
                  className="as-input"
                  value={(config.maxRating as number) ?? ''}
                  onChange={(e) => setConfig((p) => ({ ...p, maxRating: parseFloat(e.target.value) || 5.0 }))}
                  placeholder="Max (e.g. 5.0)"
                />
              </div>
              <span className="as-hint">Only discover businesses within this star rating range</span>
            </div>

            <div className="as-field">
              <label className="as-label">Minimum Review Count</label>
              <input
                type="number"
                min="0"
                className="as-input"
                value={(config.minReviews as number) ?? ''}
                onChange={(e) => setConfig((p) => ({ ...p, minReviews: parseInt(e.target.value, 10) || 0 }))}
                placeholder="e.g. 50"
              />
              <span className="as-hint">Filters out brand new or inactive business listings</span>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Require Verified Website</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.onlyWithWebsite ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, onlyWithWebsite: !p.onlyWithWebsite }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.onlyWithWebsite ? 'Yes — must have website' : 'No — discover all with phone'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Hot Leads Only</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.onlyHotLeads ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, onlyHotLeads: !p.onlyHotLeads }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.onlyHotLeads ? 'Yes — high-opportunity leads only' : 'No — standard outreach'}</span>
              </div>
            </div>
          </div>

          {canUpdateConfig && (
            <div className="as-form-footer">
              <button className="as-btn as-btn-primary" onClick={handleSaveConfig} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Targeting Settings'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 3: QUALIFICATION (STEP 7) ──────────────────────────── */}
      {activeTab === 'qualification' && (
        <div className="as-panel">
          <div className="as-section-title">⚖️ Qualification Rules</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            These settings enforce strict quality thresholds. Leads must satisfy all enabled criteria to count toward your daily qualified target and receive outreach.
          </p>

          <div className="as-form-grid">
            <div className="as-field">
              <label className="as-label">Minimum Qualification Score (0 - 100)</label>
              <input
                type="number"
                min="0"
                max="100"
                className="as-input"
                value={config.minimumQualificationScore ?? 40}
                onChange={(e) => setConfig((p) => ({ ...p, minimumQualificationScore: parseInt(e.target.value, 10) || 40 }))}
              />
              <span className="as-hint">AI scoring threshold calculated during business & website analysis</span>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Require Valid E.164 Phone</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.requireValidPhone ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, requireValidPhone: !p.requireValidPhone }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.requireValidPhone ? 'ON — must have valid normalized phone' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Duplicate Leads</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeDuplicates ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeDuplicates: !p.excludeDuplicates }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeDuplicates ? 'ON — exclude existing matching phone/domain' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Recently Contacted (Last 30 Days)</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeRecentlyContacted ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeRecentlyContacted: !p.excludeRecentlyContacted }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeRecentlyContacted ? 'ON — cooldown prevents spamming' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Blocked / Opted Out</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeBlocked ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeBlocked: !p.excludeBlocked, excludeOptedOut: !p.excludeBlocked }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeBlocked ? 'ON — strictly respect unsubscribes' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Already Contacted</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeAlreadyContacted ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeAlreadyContacted: !p.excludeAlreadyContacted }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeAlreadyContacted ? 'ON — exclude previously messaged leads' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Existing Customers</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeCustomers ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeCustomers: !p.excludeCustomers }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeCustomers ? 'ON — prevent cold outreach to active clients' : 'OFF'}</span>
              </div>
            </div>

            <div className="as-field as-field-inline">
              <label className="as-label">Exclude Lost Leads</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.excludeLost ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, excludeLost: !p.excludeLost }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.excludeLost ? 'ON — do not retarget permanently lost leads' : 'OFF'}</span>
              </div>
            </div>
          </div>

          {canUpdateConfig && (
            <div className="as-form-footer">
              <button className="as-btn as-btn-primary" onClick={handleSaveConfig} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Qualification Rules'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 4: ADAPTIVE SCRAPING & SAFETY (STEP 8, 9, 10) ──────────────────────────── */}
      {activeTab === 'scraping' && (
        <div className="as-panel">
          <div className="as-section-title">🔄 Adaptive Scraping & Safety Engine</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            The pipeline does not scrape a fixed number of businesses. It dynamically discovers and qualifies in batches until the target is fulfilled or a safety ceiling halts execution.
          </p>

          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#38bdf8', marginBottom: 14 }}>
              Adaptive Batch Controls
            </h4>
            <div className="as-form-grid">
              <div className="as-field as-field-inline">
                <label className="as-label">Scrape Until Qualified Target Reached</label>
                <div className="as-toggle-wrap">
                  <button
                    type="button"
                    className={`as-toggle ${config.scrapeUntilTarget ? 'as-toggle-on' : 'as-toggle-off'}`}
                    onClick={() => setConfig((p) => ({ ...p, scrapeUntilTarget: !p.scrapeUntilTarget }))}
                  >
                    <span className="as-toggle-thumb" />
                  </button>
                  <span className="as-toggle-label">{config.scrapeUntilTarget ? 'Active — loop until target reached' : 'Disabled'}</span>
                </div>
              </div>

              <div className="as-field">
                <label className="as-label">Scrape Batch Size</label>
                <input
                  type="number"
                  min="5"
                  max="100"
                  className="as-input"
                  value={config.scrapeBatchSize ?? 20}
                  onChange={(e) => setConfig((p) => ({ ...p, scrapeBatchSize: parseInt(e.target.value, 10) || 20 }))}
                />
                <span className="as-hint">Number of businesses fetched per discovery page request</span>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#facc15', marginBottom: 14 }}>
              Pipeline Safety Ceilings (Hard Guardrails)
            </h4>
            <div className="as-form-grid">
              <div className="as-field">
                <label className="as-label">Maximum Businesses Per Run</label>
                <input
                  type="number"
                  min="10"
                  max="2000"
                  className="as-input"
                  value={config.maxBusinesses ?? 200}
                  onChange={(e) => setConfig((p) => ({ ...p, maxBusinesses: parseInt(e.target.value, 10) || 200 }))}
                />
                <span className="as-hint">Stops scraping immediately once this total raw business ceiling is met</span>
              </div>

              <div className="as-field">
                <label className="as-label">Maximum Pages Per Run</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="as-input"
                  value={config.maxPages ?? 50}
                  onChange={(e) => setConfig((p) => ({ ...p, maxPages: parseInt(e.target.value, 10) || 50 }))}
                />
                <span className="as-hint">Maximum directory / SERP pages crawled</span>
              </div>

              <div className="as-field">
                <label className="as-label">Maximum Pipeline Runtime (Minutes)</label>
                <input
                  type="number"
                  min="5"
                  max="240"
                  className="as-input"
                  value={config.maxRuntime ?? 30}
                  onChange={(e) => setConfig((p) => ({ ...p, maxRuntime: parseInt(e.target.value, 10) || 30 }))}
                />
                <span className="as-hint">Hard timeout to terminate background execution</span>
              </div>

              <div className="as-field">
                <label className="as-label">Maximum Scrape Attempts</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  className="as-input"
                  value={config.maxScrapeAttempts ?? 10}
                  onChange={(e) => setConfig((p) => ({ ...p, maxScrapeAttempts: parseInt(e.target.value, 10) || 10 }))}
                />
                <span className="as-hint">Retry attempts per source before rotation</span>
              </div>
            </div>
          </div>

          {/* STEP 10: Partial Target Behavior */}
          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#f87171', marginBottom: 14 }}>
              If Target Cannot Be Reached (Partial Behavior)
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, color: '#f4f4f5' }}>
                <input
                  type="radio"
                  name="partialMode"
                  checked={!config.allowPartialOutreach}
                  onChange={() => setConfig((p) => ({ ...p, allowPartialOutreach: false }))}
                />
                <span><b>Do not send partial outreach (Recommended)</b> — Holds outreach if safety limits stop the run short of the qualified target. Never downgrades standards.</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, color: '#f4f4f5' }}>
                <input
                  type="radio"
                  name="partialMode"
                  checked={Boolean(config.allowPartialOutreach)}
                  onChange={() => setConfig((p) => ({ ...p, allowPartialOutreach: true }))}
                />
                <span><b>Send available qualified leads</b> — Dispatches whatever qualified leads were secured, even if short of the configured target.</span>
              </label>
            </div>
          </div>

          {canUpdateConfig && (
            <div className="as-form-footer">
              <button className="as-btn as-btn-primary" onClick={handleSaveConfig} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Scraping & Safety Settings'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 5: OUTREACH & AI MESSAGE (STEP 11, 12) ──────────────────────────── */}
      {activeTab === 'outreach' && (
        <div className="as-panel">
          <div className="as-section-title">🚀 Outreach & AI Message Personalization</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            Configure your daily dispatch limits and AI prompt template. Messages are generated dynamically using Gemma AI only after qualified leads are selected.
          </p>

          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#4ade80', marginBottom: 12 }}>
              Daily Outreach Send Limit
            </h4>
            <div className="as-form-grid">
              <div className="as-field">
                <label className="as-label">Daily Send Limit</label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  className="as-input"
                  value={config.dailySendLimit ?? 10}
                  onChange={(e) => setConfig((p) => ({ ...p, dailySendLimit: parseInt(e.target.value, 10) || 10 }))}
                />
                <span className="as-hint">Maximum WhatsApp messages dispatched per daily run</span>
              </div>

              <div style={{ padding: 14, background: '#161618', borderRadius: 10, border: '1px solid #222' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#f4f4f5' }}>
                  Target vs. Outreach Limit Distinction
                </div>
                <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0', lineHeight: 1.5 }}>
                  Qualified target ({totalTarget}) and send limit ({(config.dailySendLimit as number) || 10}) are separate. The pipeline can find {totalTarget} qualified leads and select the top {(config.dailySendLimit as number) || 10} for immediate dispatch.
                </p>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: '#38bdf8', marginBottom: 14 }}>
              Product Demo & Personalization Settings
            </h4>
            <div className="as-field">
              <label className="as-label">Product Demo URL</label>
              <input
                className="as-input"
                value={(config.demoUrl as string) || ''}
                onChange={(e) => setConfig((p) => ({ ...p, demoUrl: e.target.value }))}
                placeholder="https://extractly.ai/demo"
              />
              <span className="as-hint">Dynamic link inserted into {'{{demoUrl}}'}</span>
            </div>

            <div className="as-field" style={{ marginTop: 16 }}>
              <label className="as-label">
                AI Message Guidance Template
                <span className="as-label-hint"> (Gemma AI personalizes each dispatch using these variables)</span>
              </label>
              <div className="as-template-vars" style={{ marginBottom: 10 }}>
                <span className="as-var">{'{{name}}'}</span>
                <span className="as-var">{'{{businessType}}'}</span>
                <span className="as-var">{'{{city}}'}</span>
                <span className="as-var">{'{{demoUrl}}'}</span>
                <span className="as-var">{'{{rating}}'}</span>
              </div>
              <textarea
                className="as-textarea"
                rows={9}
                value={(config.messageTemplate as string) || DEFAULT_TEMPLATE}
                onChange={(e) => setConfig((p) => ({ ...p, messageTemplate: e.target.value }))}
              />
            </div>

            <div className="as-preview-section">
              <button className="as-btn as-btn-ghost" onClick={handlePreviewAI} disabled={previewLoading}>
                {previewLoading ? <span className="as-spinner-sm" /> : '✨'} Preview AI Message
              </button>

              {previewMsg && (
                <div className="as-preview-bubble">
                  <div className="as-preview-header">
                    <span>💬</span> AI Personalized Preview
                  </div>
                  <pre className="as-preview-text">{previewMsg}</pre>
                </div>
              )}
            </div>
          </div>

          {canUpdateConfig && (
            <div className="as-form-footer">
              <button className="as-btn as-btn-primary" onClick={handleSaveConfig} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Outreach Settings'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 6: SCHEDULE (STEP 13) ──────────────────────────── */}
      {activeTab === 'schedule' && (
        <div className="as-panel">
          <div className="as-section-title">⏰ Daily Pipeline Automation Schedule</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            Unified background cron triggers the complete pipeline once per day, checking existing leads first and scraping only the exact shortage.
          </p>

          <div className="as-form-grid">
            <div className="as-field as-field-inline">
              <label className="as-label">Daily Schedule Automation Status</label>
              <div className="as-toggle-wrap">
                <button
                  type="button"
                  className={`as-toggle ${config.enabled ? 'as-toggle-on' : 'as-toggle-off'}`}
                  onClick={() => setConfig((p) => ({ ...p, enabled: !p.enabled }))}
                >
                  <span className="as-toggle-thumb" />
                </button>
                <span className="as-toggle-label">{config.enabled ? 'Active — automated cron will run' : 'Paused'}</span>
              </div>
            </div>

            <div className="as-field">
              <label className="as-label">Scheduled Run Time</label>
              <input
                type="time"
                className="as-input"
                value={(config.scheduleTime as string) || '10:00'}
                onChange={(e) => setConfig((p) => ({ ...p, scheduleTime: e.target.value }))}
              />
              <span className="as-hint">Default is 10:00 AM IST</span>
            </div>

            <div className="as-field">
              <label className="as-label">Pipeline Timezone</label>
              <input
                className="as-input"
                value={(config.timezone as string) || 'Asia/Kolkata'}
                disabled
              />
              <span className="as-hint">Indian Standard Time (IST / UTC+5:30)</span>
            </div>

            <div className="as-field">
              <label className="as-label">Next Scheduled Run</label>
              <input
                className="as-input"
                value={(config.nextScheduledRun as string) || 'Tomorrow at 10:00 AM IST'}
                disabled
              />
              <span className="as-hint">Calculated based on current server clock</span>
            </div>
          </div>

          {canUpdateConfig && (
            <div className="as-form-footer">
              <button className="as-btn as-btn-primary" onClick={handleSaveConfig} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Schedule Settings'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 7: LOGS (STEP 20) ──────────────────────────── */}
      {activeTab === 'logs' && (
        <div className="as-panel">
          <div className="as-logs-header">
            <div>
              <div className="as-section-title">📋 Execution & Outreach Logs</div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '2px 0 0' }}>
                Full record of every dispatched, failed, or skipped outreach action
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search business or phone..."
                  className="as-input"
                  style={{ width: 220, paddingLeft: 30, height: 32, fontSize: 12 }}
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchLogs(1)}
                />
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
              </div>

              <div className="as-log-filters">
                {['', 'SENT', 'FAILED', 'SKIPPED'].map((s) => (
                  <button
                    key={s}
                    className={`as-filter-btn ${logFilter === s ? 'as-filter-active' : ''}`}
                    onClick={() => { setLogFilter(s); fetchLogs(1); }}
                  >
                    {s || 'All'}
                    {s && logStats[s as keyof LogStats] ? ` (${logStats[s as keyof LogStats]})` : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="as-logs-table">
            <div className="as-logs-thead">
              <div>Business</div>
              <div>Phone</div>
              <div>Status</div>
              <div>Message Preview</div>
              <div>Time</div>
            </div>
            {logs.map((log) => (
              <div key={log.id} className="as-logs-trow">
                <div className="as-log-biz">
                  <div className="as-log-biz-name">{log.business?.name || '—'}</div>
                  <div className="as-log-biz-meta">{log.business?.city || ''} · {log.business?.category || ''}</div>
                </div>
                <div className="as-log-phone">{log.phone}</div>
                <div>
                  <span className={`as-badge ${log.status === 'SENT' ? 'as-badge-sent' : (log.status === 'FAILED' ? 'as-badge-failed' : 'as-badge-skipped')}`}>
                    {log.status}
                  </span>
                </div>
                <div className="as-log-preview" title={log.message}>
                  {log.error ? <span className="as-log-error">{log.error}</span> : log.message?.substring(0, 80) + (log.message?.length > 80 ? '…' : '')}
                </div>
                <div className="as-log-ts">{new Date(log.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</div>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="as-empty">No message logs found.</div>
            )}
          </div>

          {logMeta.totalPages > 1 && (
            <div className="as-pagination">
              <button
                className="as-page-btn"
                disabled={logMeta.page <= 1}
                onClick={() => fetchLogs(logMeta.page - 1)}
              >
                ← Prev
              </button>
              <span className="as-page-info">Page {logMeta.page} / {logMeta.totalPages}</span>
              <button
                className="as-page-btn"
                disabled={logMeta.page >= logMeta.totalPages}
                onClick={() => fetchLogs(logMeta.page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── TAB 8: RUN HISTORY (STEP 19) ──────────────────────────── */}
      {activeTab === 'history' && (
        <div className="as-panel">
          <div className="as-section-title">📜 Pipeline Run History</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>
            Chronological audit log of all automated daily pipeline triggers, safety stop reasons, and conversion statistics.
          </p>

          <div className="as-logs-table">
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 80px 80px 80px 90px 80px 100px 1fr', background: '#0d0d0d', borderBottom: '1px solid #1a1a1a', padding: '10px 16px', fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>
              <div>Date</div>
              <div>Target</div>
              <div>Existing</div>
              <div>New Qual</div>
              <div>Total Qual</div>
              <div>Sent</div>
              <div>Status</div>
              <div>Stop Reason</div>
            </div>

            {historyRuns.map((run) => (
              <div
                key={run.id}
                onClick={() => setSelectedRunDetails(run)}
                style={{ display: 'grid', gridTemplateColumns: '1.2fr 80px 80px 80px 90px 80px 100px 1fr', padding: '12px 16px', borderBottom: '1px solid #18181b', alignItems: 'center', fontSize: 12, cursor: 'pointer', transition: 'background 0.15s' }}
                className="hover:bg-zinc-900/40"
              >
                <div style={{ fontWeight: 600, color: '#f4f4f5' }}>{run.date}</div>
                <div style={{ color: '#38bdf8' }}>{run.target}</div>
                <div style={{ color: '#a1a1aa' }}>{run.existingQualified ?? 0}</div>
                <div style={{ color: '#4ade80' }}>+{run.newQualified ?? 0}</div>
                <div style={{ fontWeight: 700, color: (run.qualified ?? 0) >= run.target ? '#4ade80' : '#fb923c' }}>
                  {run.qualified ?? 0}
                </div>
                <div>{run.sent ?? 0}</div>
                <div>
                  <span className={`dp-status-badge ${run.status === 'COMPLETED' ? 'dp-status-completed' : (run.status === 'PARTIAL' ? 'dp-status-partial' : (run.status === 'CANCELLED' ? 'dp-status-cancelled' : 'dp-status-ready'))}`} style={{ fontSize: 9, padding: '3px 8px' }}>
                    {run.status}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {run.stopReason || (run.status === 'COMPLETED' ? 'TARGET_REACHED' : '—')}
                </div>
              </div>
            ))}

            {historyRuns.length === 0 && (
              <div className="as-empty">No previous pipeline runs found.</div>
            )}
          </div>
        </div>
      )}

      {/* ──────────────────────────── TAB 9: QUICK SEND (STEP 21) ──────────────────────────── */}
      {activeTab === 'quick-send' && (
        <div className="as-panel">
          <div className="as-section-title">⚡ Quick Send (Manual Outreach)</div>
          <p className="text-sm text-zinc-500 mb-6">
            Search for a business, let AI generate a customized draft, edit it, and send directly.
          </p>

          <div style={{ marginBottom: 20, padding: 12, borderRadius: 10, background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.25)', fontSize: 12, color: '#facc15' }}>
            ⚠️ <b>Note:</b> Quick Send is a manual outreach operation and is separate from the automated Daily Pipeline target fulfillment run.
          </div>

          {!qsSelected ? (
            <div className="relative max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search for a business..."
                  className="as-input w-full pl-10"
                  value={qsSearch}
                  onChange={(e) => setQsSearch(e.target.value)}
                />
              </div>
              {qsBusinesses.length > 0 && (
                <div className="absolute top-full left-0 w-full mt-2 bg-[#111] border border-[#222] rounded-lg shadow-xl z-10 max-h-60 overflow-y-auto">
                  {qsBusinesses.map((b) => (
                    <button
                      key={b.id}
                      className="w-full text-left px-4 py-3 hover:bg-zinc-800/50 border-b border-[#222] last:border-0"
                      onClick={() => handleQsSelect(b)}
                    >
                      <div className="font-medium text-zinc-200">{b.name}</div>
                      <div className="text-xs text-zinc-500 flex items-center gap-2 mt-1">
                        <span className="font-mono text-emerald-400">
                          {b.phone ? formatPhoneDisplay(normalizePhoneNumberSync(b.phone, { city: b.city, location: config.location as string })) : 'No phone'}
                        </span>
                        <span>•</span>
                        <span>{b.city || 'Unknown city'}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6 max-w-2xl">
              <div className="flex items-center justify-between p-4 bg-[#111] rounded-lg border border-[#222]">
                <div>
                  <h3 className="font-medium text-zinc-200">{qsSelected.name}</h3>
                  <div className="flex items-center gap-2 text-sm text-zinc-400 mt-0.5">
                    <span className="font-mono text-emerald-400 font-semibold">{qsSelected.displayPhone || qsSelected.phone}</span>
                    {qsSelected.city && <span>• {qsSelected.city}</span>}
                    <span className="ml-2">
                      {qsWaChecking ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          🟡 Verifying WhatsApp...
                        </span>
                      ) : qsWaStatus === 'AVAILABLE' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          🟢 WhatsApp Available
                        </span>
                      ) : qsWaStatus === 'NOT_AVAILABLE' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          🔴 Not Available
                        </span>
                      ) : qsWaStatus === 'CHECK_FAILED' ? (
                        <button
                          type="button"
                          onClick={() => checkQsAvailability(qsSelected.id, true)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
                        >
                          ⚠️ Check Failed (Retry)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => checkQsAvailability(qsSelected.id, true)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 hover:bg-zinc-500/20"
                        >
                          🟡 Verify Status
                        </button>
                      )}
                    </span>
                  </div>
                </div>
                <button
                  className="as-btn as-btn-ghost text-xs py-1.5 px-3"
                  onClick={() => { setQsSelected(null); setQsMessage(''); setQsWaStatus('UNKNOWN'); }}
                >
                  Change Business
                </button>
              </div>

              {qsWaStatus === 'NOT_AVAILABLE' && (
                <div style={{ padding: 12, borderRadius: 10, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: 12, color: '#f87171' }}>
                  🚫 <b>Outreach Blocked:</b> Verified that this number does not exist on WhatsApp. Automated and manual dispatch are disabled.
                </div>
              )}

              {qsLoading ? (
                <div className="flex items-center gap-3 text-zinc-400 p-4">
                  <span className="as-spinner-sm" /> Generating AI personalized message...
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="as-label">Message Content</label>
                  <textarea
                    className="as-textarea h-48"
                    value={qsMessage}
                    onChange={(e) => setQsMessage(e.target.value)}
                    placeholder="AI is writing your message..."
                  />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                    <Link
                      href={`/messages?phone=${encodeURIComponent(qsSelected.phone || '')}&name=${encodeURIComponent(qsSelected.name || '')}`}
                      className="as-btn as-btn-ghost text-xs"
                      style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      💬 Open in Message Room
                    </Link>
                    <button
                      type="button"
                      className="as-btn as-btn-secondary text-xs"
                      disabled={qsWaStatus === 'NOT_AVAILABLE'}
                      onClick={() => setActiveDirectWhatsApp({
                        id: qsSelected.id,
                        name: qsSelected.name,
                        phone: qsSelected.phone || '',
                        city: qsSelected.city,
                        category: qsSelected.category,
                      })}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <span>⚡</span> Direct Send Dialog
                    </button>
                    <button
                      className="as-btn as-btn-primary"
                      onClick={handleQsSend}
                      disabled={qsSending || !qsMessage || !qsSelected.phone || qsWaChecking || qsWaStatus === 'NOT_AVAILABLE'}
                    >
                      {qsSending
                        ? <><span className="as-spinner-sm" /> Sending...</>
                        : qsWaStatus === 'NOT_AVAILABLE'
                        ? 'Blocked (Not on WA)'
                        : '🚀 Send via AutoSender'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── MODALS ──────────────────────────── */}

      {/* STEP 14: Run Confirmation Modal — WITH CLEAR TARGET INFO */}
      {showRunConfirmModal && (
        <div className="dp-modal-overlay">
          <div className="dp-modal-content" style={{ maxWidth: 620 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
                <Play className="w-6 h-6 fill-current" />
              </div>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#f4f4f5', margin: 0 }}>Start Today&apos;s Daily Discovery & Outreach?</h3>
                <p style={{ fontSize: 12, color: '#94a3b8', margin: '3px 0 0' }}>Review which business category we are scraping today before starting</p>
              </div>
            </div>

            {/* Target Business Banner Box */}
            <div style={{ padding: 16, background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.08), rgba(16, 185, 129, 0.05))', borderRadius: 12, border: '1px solid rgba(56, 189, 248, 0.3)', marginBottom: 18 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Building2 className="w-4 h-4" />
                Target Business We Are Scraping Today
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <div style={{ padding: '6px 14px', borderRadius: 8, background: 'rgba(56, 189, 248, 0.18)', border: '1px solid rgba(56, 189, 248, 0.45)', color: '#38bdf8', fontSize: 14, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span>🏢</span>
                  <span>{((config.businessType as string) || 'DENTAL CLINIC').toUpperCase()}</span>
                </div>
                <div style={{ padding: '6px 14px', borderRadius: 8, background: 'rgba(244, 63, 94, 0.18)', border: '1px solid rgba(244, 63, 94, 0.45)', color: '#fb7185', fontSize: 14, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin className="w-4 h-4" />
                  <span>{(config.location as string) || 'Pune'}</span>
                </div>
              </div>

              <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>
                  <span style={{ color: '#94a3b8' }}>Search Query: </span>
                  <code style={{ color: '#a5f3fc', background: '#09090b', padding: '2px 6px', borderRadius: 4, fontSize: 11 }}>
                    {`https://www.google.com/maps/search/${((config.businessType as string) || 'DENTAL CLINIC').replace(/ /g, '+')}+in+${encodeURIComponent((config.location as string) || 'Pune')}/`}
                  </code>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 4, fontSize: 11, color: '#94a3b8' }}>
                  <span>⭐ Rating: <strong style={{ color: '#f4f4f5' }}>{config.minRating as number}★–{config.maxRating as number}★</strong></span>
                  <span>💬 Min Reviews: <strong style={{ color: '#f4f4f5' }}>{config.minReviews as number}+</strong></span>
                  <span>🔥 Hot Leads Only: <strong style={{ color: config.onlyHotLeads ? '#f43f5e' : '#94a3b8' }}>{config.onlyHotLeads ? 'Yes' : 'No'}</strong></span>
                  <span>🌐 Website: <strong style={{ color: '#f4f4f5' }}>{config.onlyWithWebsite ? 'Verified Required' : 'Not Required'}</strong></span>
                </div>
              </div>
            </div>

            {/* Target Fulfillment Plan */}
            <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #22222b', marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span style={{ color: '#94a3b8' }}>Daily Target:</span>
                <b style={{ color: '#38bdf8' }}>{totalTarget} qualified leads</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span style={{ color: '#94a3b8' }}>Existing Eligible {((config.businessType as string) || 'Dental Clinic').toUpperCase()} Leads:</span>
                <b style={{ color: '#4ade80' }}>{currentQualified} in database</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span style={{ color: '#94a3b8' }}>Shortage to Scrape Live Today:</span>
                <b style={{ color: remainingRequired > 0 ? '#facc15' : '#4ade80' }}>
                  {remainingRequired > 0 ? `${remainingRequired} leads to be scraped` : '0 (Target already satisfied)'}
                </b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ color: '#94a3b8' }}>WhatsApp Outreach Cap:</span>
                <b style={{ color: '#f4f4f5' }}>{(config.dailySendLimit as number) || totalTarget} sends</b>
              </div>
            </div>

            <p style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5, marginBottom: 20 }}>
              {remainingRequired === 0
                ? `✓ Satisified: ${currentQualified} matching ${(config.businessType as string) || 'Dental Clinic'} leads exist in your database. The pipeline will verify them and skip external scraping.`
                : `🔍 Live Scraping: The scraper will search Google Maps for "${((config.businessType as string) || 'Dental Clinic').toUpperCase()} in ${(config.location as string) || 'Pune'}" to acquire ${remainingRequired} new qualified leads.`}
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="as-btn as-btn-ghost text-xs"
                onClick={() => {
                  setShowRunConfirmModal(false);
                  setActiveTab('targeting');
                }}
                disabled={triggering}
                style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Sliders className="w-3.5 h-3.5" />
                Change Category / Filters
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="as-btn as-btn-ghost text-xs"
                  onClick={() => setShowRunConfirmModal(false)}
                  disabled={triggering}
                >
                  Cancel
                </button>
                <button
                  className="as-btn as-btn-primary text-xs"
                  onClick={handleRunPipeline}
                  disabled={triggering}
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '8px 18px' }}
                >
                  {triggering ? 'Starting Live Pipeline...' : `Confirm & Scrape ${((config.businessType as string) || 'Dental Clinic').toUpperCase()}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED DIALOG: Today's Scraping Target & Discovery Scope Details */}
      {showTargetInfoModal && (
        <div className="dp-modal-overlay">
          <div className="dp-modal-content" style={{ maxWidth: 640 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(56, 189, 248, 0.15)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38bdf8' }}>
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: '#f4f4f5', margin: 0 }}>Today&apos;s Scraping Target Information</h3>
                  <p style={{ fontSize: 12, color: '#94a3b8', margin: '2px 0 0' }}>Detailed overview of active business category, location, and queries</p>
                </div>
              </div>
              <button
                onClick={() => setShowTargetInfoModal(false)}
                className="as-btn as-btn-ghost text-xs"
                style={{ padding: '4px 8px' }}
              >
                ✕
              </button>
            </div>

            {/* Target Vertical Highlight */}
            <div style={{ padding: 18, background: '#141418', borderRadius: 12, border: '1px solid #272733', marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Target Industry / Vertical</span>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#38bdf8', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>🏢</span>
                    <span>{((config.businessType as string) || 'DENTAL CLINIC').toUpperCase()}</span>
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Target Location / City</span>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#fb7185', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin className="w-4 h-4" />
                    <span>{(config.location as string) || 'Pune'}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #22222b' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#71717a', textTransform: 'uppercase' }}>Search Query Being Executed</span>
                <div style={{ marginTop: 6 }}>
                  <code style={{ display: 'block', padding: '8px 12px', background: '#09090b', borderRadius: 6, fontSize: 12, color: '#a5f3fc', wordBreak: 'break-all' }}>
                    {`https://www.google.com/maps/search/${((config.businessType as string) || 'DENTAL CLINIC').replace(/ /g, '+')}+in+${encodeURIComponent((config.location as string) || 'Pune')}/`}
                  </code>
                </div>
              </div>
            </div>

            {/* Quality & Qualification Rules */}
            <div style={{ padding: 16, background: '#141418', borderRadius: 12, border: '1px solid #22222b', marginBottom: 16 }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, color: '#f4f4f5', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles className="w-4 h-4 text-amber-400" />
                Active Lead Qualification Rules
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, fontSize: 12 }}>
                <div style={{ padding: 10, background: '#0d0d12', borderRadius: 8, border: '1px solid #1e1e28' }}>
                  <span style={{ color: '#94a3b8' }}>Google Rating Filter:</span>
                  <div style={{ fontWeight: 700, color: '#f4f4f5', marginTop: 2 }}>{config.minRating as number}★ to {config.maxRating as number}★</div>
                </div>
                <div style={{ padding: 10, background: '#0d0d12', borderRadius: 8, border: '1px solid #1e1e28' }}>
                  <span style={{ color: '#94a3b8' }}>Minimum Reviews:</span>
                  <div style={{ fontWeight: 700, color: '#f4f4f5', marginTop: 2 }}>{config.minReviews as number}+ reviews</div>
                </div>
                <div style={{ padding: 10, background: '#0d0d12', borderRadius: 8, border: '1px solid #1e1e28' }}>
                  <span style={{ color: '#94a3b8' }}>Verified Website:</span>
                  <div style={{ fontWeight: 700, color: config.onlyWithWebsite ? '#4ade80' : '#a1a1aa', marginTop: 2 }}>
                    {config.onlyWithWebsite ? 'Required (Active domain)' : 'Optional (Scrape anyway)'}
                  </div>
                </div>
                <div style={{ padding: 10, background: '#0d0d12', borderRadius: 8, border: '1px solid #1e1e28' }}>
                  <span style={{ color: '#94a3b8' }}>Hot Leads Priority:</span>
                  <div style={{ fontWeight: 700, color: config.onlyHotLeads ? '#f43f5e' : '#a1a1aa', marginTop: 2 }}>
                    {config.onlyHotLeads ? 'Active (Hot Leads Only)' : 'All Qualified Leads'}
                  </div>
                </div>
              </div>
            </div>

            {/* Inventory Status */}
            <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #22222b', marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>Daily Target:</span>
                <strong style={{ color: '#38bdf8' }}>{totalTarget} qualified leads</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>Currently Eligible in Database:</span>
                <strong style={{ color: '#4ade80' }}>{currentQualified} leads</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: '#94a3b8' }}>Live Scraping Shortage:</span>
                <strong style={{ color: remainingRequired > 0 ? '#facc15' : '#4ade80' }}>
                  {remainingRequired > 0 ? `${remainingRequired} more to scrape` : '0 (Fully satisfied)'}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={() => {
                  setShowTargetInfoModal(false);
                  setActiveTab('targeting');
                }}
                className="as-btn as-btn-ghost text-xs"
                style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Sliders className="w-3.5 h-3.5" />
                Change Target Category / City
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => setShowTargetInfoModal(false)}
                  className="as-btn as-btn-ghost text-xs"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setShowTargetInfoModal(false);
                    setShowRunConfirmModal(true);
                  }}
                  className="as-btn as-btn-primary text-xs"
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Run Pipeline with This Target
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 15: Stop Confirmation Modal */}
      {showStopConfirmModal && (
        <div className="dp-modal-overlay">
          <div className="dp-modal-content">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(239, 68, 68, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f87171' }}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', margin: 0 }}>Stop Running Daily Pipeline?</h3>
                <p style={{ fontSize: 12, color: '#94a3b8', margin: '2px 0 0' }}>Destructive emergency abort action</p>
              </div>
            </div>

            <p style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.6, marginBottom: 20 }}>
              Are you sure you want to stop the currently running pipeline? This will:
              <br />• Cancel any active scraping jobs
              <br />• Abort pending discovery and qualification
              <br />• Cancel unsent queued WhatsApp actions
              <br />• Preserve all already qualified leads and delivered messages safely
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                className="as-btn as-btn-ghost text-xs"
                onClick={() => setShowStopConfirmModal(false)}
                disabled={stopping}
              >
                Nevermind
              </button>
              <button
                className="as-btn as-btn-secondary text-xs"
                onClick={handleStopPipeline}
                disabled={stopping}
                style={{ background: '#7f1d1d', color: '#fca5a5', border: '1px solid #991b1b' }}
              >
                {stopping ? 'Stopping...' : 'Yes, Stop Pipeline'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 23: Explainability Modal */}
      {showExplainModal && (
        <div className="dp-modal-overlay">
          <div className="dp-modal-content">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', margin: 0 }}>
                💡 Pipeline Explainability Breakdown
              </h3>
              <button
                onClick={() => setShowExplainModal(false)}
                className="as-btn as-btn-ghost text-xs"
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #222' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>WHAT DOES THIS NUMBER MEAN?</div>
                <p style={{ fontSize: 12, color: '#cbd5e1', margin: '4px 0 0' }}>
                  Target is <b>{totalTarget} qualified leads</b>. Currently <b>{currentQualified} leads</b> meet all strict qualification rules (valid phone, uncontacted, not opted out, qualification score ≥ {config.minimumQualificationScore}).
                </p>
              </div>

              <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #222' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#4ade80' }}>WHY DID SCRAPING STOP / CONTINUE?</div>
                <p style={{ fontSize: 12, color: '#cbd5e1', margin: '4px 0 0' }}>
                  {currentQualified >= totalTarget
                    ? `Target reached! ${currentQualified} qualified leads found (≥ ${totalTarget} required). The pipeline stopped scraping immediately to prevent waste.`
                    : `${remainingRequired} more eligible qualified leads are still needed. Scraping will continue in batches until ${totalTarget} leads are secured.`}
                </p>
              </div>

              <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #222' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#facc15' }}>SAFETY & CEILING STATUS</div>
                <p style={{ fontSize: 12, color: '#cbd5e1', margin: '4px 0 0' }}>
                  Ceilings enforced: Max {(config.maxBusinesses as number) || 200} businesses, Max {(config.maxPages as number) || 50} pages, Max {(config.maxRuntime as number) || 30} minutes. Duplicate runs prevented: ON.
                </p>
              </div>

              <div style={{ padding: 14, background: '#141418', borderRadius: 10, border: '1px solid #222' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#c084fc' }}>NEXT ACTION</div>
                <p style={{ fontSize: 12, color: '#cbd5e1', margin: '4px 0 0' }}>
                  {isRunning
                    ? 'Pipeline is currently executing background adaptive scraping.'
                    : `Next automated daily pipeline execution scheduled for ${(config.nextScheduledRun as string)}.`}
                </p>
              </div>
            </div>

            <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="as-btn as-btn-primary text-xs"
                onClick={() => setShowExplainModal(false)}
              >
                Close Breakdown
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selected Run Details Modal */}
      {selectedRunDetails && (
        <div className="dp-modal-overlay">
          <div className="dp-modal-content">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#f4f4f5', margin: 0 }}>
                  Run Details: {selectedRunDetails.date}
                </h3>
                <span style={{ fontSize: 11, color: '#71717a', fontFamily: 'monospace' }}>ID: {selectedRunDetails.id}</span>
              </div>
              <button
                onClick={() => setSelectedRunDetails(null)}
                className="as-btn as-btn-ghost text-xs"
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div style={{ padding: 12, background: '#141418', borderRadius: 8 }}>
                <span style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase' }}>Status</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#f4f4f5' }}>{selectedRunDetails.status}</div>
              </div>
              <div style={{ padding: 12, background: '#141418', borderRadius: 8 }}>
                <span style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase' }}>Stop Reason</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#38bdf8' }}>{selectedRunDetails.stopReason || 'COMPLETED'}</div>
              </div>
              <div style={{ padding: 12, background: '#141418', borderRadius: 8 }}>
                <span style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase' }}>Target / Qualified</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#4ade80' }}>
                  {selectedRunDetails.qualified ?? 0} / {selectedRunDetails.target}
                </div>
              </div>
              <div style={{ padding: 12, background: '#141418', borderRadius: 8 }}>
                <span style={{ fontSize: 10, color: '#71717a', textTransform: 'uppercase' }}>Outreach Sent / Replies</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#f4f4f5' }}>
                  {selectedRunDetails.sent ?? 0} sent · {selectedRunDetails.replied ?? 0} replies
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="as-btn as-btn-primary text-xs" onClick={() => setSelectedRunDetails(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct WhatsApp Modal from AutoSender */}
      {activeDirectWhatsApp && (
        <DirectWhatsAppModal
          isOpen={!!activeDirectWhatsApp}
          onClose={() => setActiveDirectWhatsApp(null)}
          businessId={activeDirectWhatsApp.id}
          businessName={activeDirectWhatsApp.name}
          phone={activeDirectWhatsApp.phone || ''}
          city={activeDirectWhatsApp.city}
          category={activeDirectWhatsApp.category}
        />
      )}
    </div>
  );
}
