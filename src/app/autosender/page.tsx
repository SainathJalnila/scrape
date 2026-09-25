'use client';

import './autosender.css';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Search } from 'lucide-react';
import { DirectWhatsAppModal } from '@/components/dashboard/direct-whatsapp-modal';
import { normalizePhoneNumberSync, formatPhoneDisplay } from '@/lib/phone-normalizer';

// ─── Types ─────────────────────────────────────────────────────────────────
interface AutosenderConfig {
  id?: number;
  channelId: string;
  apiToken: string;
  messageTemplate: string;
  businessType: string;
  location: string;
  minRating: number;
  maxRating: number;
  minReviews: number;
  onlyWithWebsite: boolean;
  onlyHotLeads: boolean;
  demoUrl: string;
  isActive: boolean;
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

interface LogStats { SENT?: number; FAILED?: number; SKIPPED?: number; }

// ─── Helpers ────────────────────────────────────────────────────────────────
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

export default function AutoSenderPage() {
  const [tab, setTab] = useState<'dashboard' | 'quick-send' | 'config' | 'logs'>('dashboard');
  const [qsSearch, setQsSearch] = useState('');
  const [qsBusinesses, setQsBusinesses] = useState<any[]>([]);
  const [qsSelected, setQsSelected] = useState<any | null>(null);
  const [qsMessage, setQsMessage] = useState('');
  const [qsLoading, setQsLoading] = useState(false);
  const [qsSending, setQsSending] = useState(false);
  const [config, setConfig] = useState<AutosenderConfig>({
    channelId: '48303',
    apiToken: '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e',
    messageTemplate: DEFAULT_TEMPLATE,
    businessType: '',
    location: 'Pune',
    minRating: 3.5,
    maxRating: 5.0,
    minReviews: 5,
    onlyWithWebsite: false,
    onlyHotLeads: false,
    demoUrl: '',
    isActive: true,
  });
  const [logs, setLogs] = useState<AutosenderLog[]>([]);
  const [logStats, setLogStats] = useState<LogStats>({});
  const [logMeta, setLogMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [logFilter, setLogFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ sent: number; failed: number; errors?: string[] } | null>(null);
  const [previewMsg, setPreviewMsg] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [refreshingCron, setRefreshingCron] = useState(false);
  const [activeJob, setActiveJob] = useState<any | null>(null);
  const [triggeringJob, setTriggeringJob] = useState(false);
  const [stoppingJob, setStoppingJob] = useState(false);
  const [sandeshConnection, setSandeshConnection] = useState<any | null>(null);
  const [activeDirectWhatsApp, setActiveDirectWhatsApp] = useState<{ id: number; name: string; phone: string; city?: string; category?: string } | null>(null);

  const fetchSandeshConnection = useCallback(async () => {
    try {
      const res = await fetch('/api/sandesh/connections');
      const data = await res.json();
      if (data.activeConnection) {
        setSandeshConnection(data.activeConnection);
      }
    } catch (e) {
      console.error('Failed to fetch Sandesh WhatsApp connection status', e);
    }
  }, []);

  // ─── Quick Send Search ───────────────────────────────────────────────────
  useEffect(() => {
    if (tab === 'quick-send' && qsSearch.length > 2) {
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
    } else if (tab === 'quick-send' && qsSearch.length <= 2) {
      setQsBusinesses([]);
    }
  }, [qsSearch, tab]);

  const handleQsSelect = async (b: any) => {
    const cleanPhone = normalizePhoneNumberSync(b.phone || '', { city: b.city, location: config.location });
    const displayPhone = formatPhoneDisplay(cleanPhone);
    setQsSelected({ ...b, phone: cleanPhone, rawPhone: b.phone, displayPhone });
    setQsSearch('');
    setQsBusinesses([]);
    setQsLoading(true);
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
        fetchLogs();
      } else {
        alert(`Failed to send: ${data.error}`);
      }
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setQsSending(false);
    }
  };

  // ─── Fetch Config ───────────────────────────────────────────────────────
  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/autosender/config');
      const data = await res.json();
      if (data.config) {
        setConfig({
          channelId: data.config.channelId || '48303',
          apiToken: data.config.apiToken || '',
          messageTemplate: data.config.messageTemplate || DEFAULT_TEMPLATE,
          businessType: data.config.businessType || '',
          location: data.config.location || 'Pune',
          minRating: data.config.minRating ?? 3.5,
          maxRating: data.config.maxRating ?? 5.0,
          minReviews: data.config.minReviews ?? 5,
          onlyWithWebsite: data.config.onlyWithWebsite ?? false,
          onlyHotLeads: data.config.onlyHotLeads ?? false,
          demoUrl: data.config.demoUrl || '',
          isActive: data.config.isActive ?? true,
        });
      }
    } catch (e) { console.error(e); }
  }, []);

  // ─── Fetch Logs ─────────────────────────────────────────────────────────
  const fetchLogs = useCallback(async (page = 1) => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (logFilter) params.set('status', logFilter);
      const res = await fetch(`/api/autosender/logs?${params}`);
      const data = await res.json();
      setLogs(data.logs || []);
      setLogStats(data.stats || {});
      setLogMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (e) { console.error(e); }
  }, [logFilter]);

  // ─── Fetch Pending Count ─────────────────────────────────────────────────
  const fetchPendingCount = useCallback(async () => {
    try {
      const res = await fetch('/api/cron/daily-refresh', {
        headers: { Authorization: `Bearer ${process.env.NEXT_PUBLIC_CRON_SECRET || 'cron_secret_extractly_2026'}` },
      });
      const data = await res.json();
      const values = Object.values(data.pendingMessagesByUser || {}) as number[];
      setPendingCount(values.reduce((a, b) => a + b, 0));
    } catch { setPendingCount(null); }
  }, []);

  // ─── Check Job Status ──────────────────────────────────────────────────
  const checkJobStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/autosender/cron-status');
      const data = await res.json();
      if (data.job) {
        setActiveJob(data.job);
      } else {
        setActiveJob(null);
      }
    } catch (e) {
      console.error('Failed to fetch job status', e);
    }
  }, []);

  // ─── Start Automation Campaign ──────────────────────────────────────────
  const startAutomationCampaign = async () => {
    if (!confirm('This will start the full automation campaign: Scrape Pune -> Analyze -> Send WhatsApp messages. Start now?')) return;
    setTriggeringJob(true);
    try {
      const res = await fetch('/api/autosender/cron-trigger', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        alert('Automation campaign started successfully in the background!');
        checkJobStatus();
      } else {
        alert(`Failed to start: ${data.error}`);
      }
    } catch (e: any) {
      alert(`Error starting campaign: ${e.message}`);
    } finally {
      setTriggeringJob(false);
    }
  };

  // ─── Stop Automation Campaign ───────────────────────────────────────────
  const stopAutomationCampaign = async () => {
    if (!activeJob) return;
    if (!confirm('Are you sure you want to stop the currently running automation campaign?')) return;
    setStoppingJob(true);
    try {
      const res = await fetch('/api/scrape/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: activeJob.id }),
      });
      const data = await res.json();
      alert(data.message || 'Stop signal sent.');
      checkJobStatus();
    } catch (e: any) {
      alert(`Error stopping campaign: ${e.message}`);
    } finally {
      setStoppingJob(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchConfig(), fetchLogs(), fetchPendingCount(), checkJobStatus(), fetchSandeshConnection()]).finally(() => setLoading(false));
  }, [fetchConfig, fetchLogs, fetchPendingCount, checkJobStatus, fetchSandeshConnection]);

  useEffect(() => {
    // Poll status every 4 seconds
    const interval = setInterval(() => {
      checkJobStatus();
    }, 4000);
    return () => clearInterval(interval);
  }, [checkJobStatus]);

  useEffect(() => { fetchLogs(1); }, [logFilter, fetchLogs]);

  // ─── Save Config ─────────────────────────────────────────────────────────
  const saveConfig = async () => {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch('/api/autosender/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) setSaveMsg('✅ Settings saved successfully!');
      else setSaveMsg(`❌ ${data.error}`);
    } catch (e: any) {
      setSaveMsg(`❌ ${e.message}`);
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(''), 4000);
    }
  };

  // ─── Preview AI Message ─────────────────────────────────────────────────
  const generatePreview = async () => {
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
          city: 'Pune',
          demoUrl: config.demoUrl || 'https://extractly.ai/demo',
          template: config.messageTemplate,
        }),
      });
      const data = await res.json();
      setPreviewMsg(data.message || data.error || 'No message generated');
    } catch (e: any) {
      setPreviewMsg(`Error: ${e.message}`);
    } finally {
      setPreviewLoading(false);
    }
  };

  // ─── Send All Now ────────────────────────────────────────────────────────
  const sendAllNow = async () => {
    if (!confirm(`This will send AI-personalized WhatsApp messages to all unsent businesses. Continue?`)) return;
    setSending(true);
    setSendResult(null);
    try {
      const res = await fetch('/api/autosender/send-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      const data = await res.json();
      setSendResult({ sent: data.sent || 0, failed: data.failed || 0, errors: data.errors });
      await fetchLogs();
      await fetchPendingCount();
    } catch (e: any) {
      setSendResult({ sent: 0, failed: 0, errors: [e.message] });
    } finally {
      setSending(false);
    }
  };

  // ─── Trigger Cron ────────────────────────────────────────────────────────
  const triggerCron = async () => {
    setRefreshingCron(true);
    try {
      await fetch('/api/cron/daily-refresh', {
        headers: { Authorization: 'Bearer cron_secret_extractly_2026' },
      });
      await fetchPendingCount();
    } finally {
      setRefreshingCron(false);
    }
  };

  // ─── Status Badge ────────────────────────────────────────────────────────
  const StatusBadge = ({ status }: { status: string }) => {
    const colors: Record<string, string> = {
      SENT: 'as-badge-sent',
      FAILED: 'as-badge-failed',
      SKIPPED: 'as-badge-skipped',
    };
    return <span className={`as-badge ${colors[status] || 'as-badge-skipped'}`}>{status}</span>;
  };

  if (loading) {
    return (
      <div className="as-loading">
        <div className="as-spinner" />
        <p>Loading AutoSender...</p>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="as-root animate-in fade-in duration-500">
      {/* ── Header ── */}
      <div className="as-header">
        <div className="as-header-left">
          <div className="as-header-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div>
            <h1 className="as-title">AutoSender</h1>
            <p className="as-subtitle">AI-Powered WhatsApp Campaign Engine</p>
          </div>
        </div>
        <div className="as-header-right">
          <div className={`as-status-pill ${config.isActive ? 'as-status-active' : 'as-status-paused'}`}>
            <span className="as-status-dot" />
            {config.isActive ? 'Active' : 'Paused'}
          </div>
        </div>
      </div>

      {/* ── Sandesh WhatsApp Engine Connection Bar ── */}
      <div style={{ marginBottom: 20, padding: '16px 20px', borderRadius: 14, background: '#111', border: '1px solid #222', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22c55e', fontSize: 20 }}>
            💬
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc', letterSpacing: '0.02em' }}>Sandesh WhatsApp Engine</span>
              {sandeshConnection?.status === 'CONNECTED' ? (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid rgba(34, 197, 94, 0.3)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80' }} />
                  Live Connected ({sandeshConnection.phoneNumber || '+917057393983'})
                </span>
              ) : (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(234, 179, 8, 0.15)', color: '#facc15', border: '1px solid rgba(234, 179, 8, 0.3)' }}>
                  Active Engine
                </span>
              )}
            </div>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '3px 0 0' }}>
              Integrated Sandesh Baileys gateway · Direct 1-to-1 messaging, automated campaign dispatches, & unified Message Room
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link
            href="/messages"
            className="as-btn as-btn-secondary text-xs"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 10 }}
          >
            <span>💬</span> Open Message Room
          </Link>
        </div>
      </div>

      {/* ── Stats Bar ── */}
      <div className="as-stats-bar">
        <div className="as-stat-card as-stat-green">
          <div className="as-stat-num">{logStats.SENT || 0}</div>
          <div className="as-stat-label">Messages Sent</div>
        </div>
        <div className="as-stat-card as-stat-red">
          <div className="as-stat-num">{logStats.FAILED || 0}</div>
          <div className="as-stat-label">Failed</div>
        </div>
        <div className="as-stat-card as-stat-blue">
          <div className="as-stat-num">{pendingCount ?? '—'}</div>
          <div className="as-stat-label">Pending</div>
        </div>
        <div className="as-stat-card as-stat-purple">
          <div className="as-stat-num">{logMeta.total}</div>
          <div className="as-stat-label">Total Logs</div>
        </div>
        <div className="as-cron-info">
          <div className="as-cron-row">
            <span className="as-cron-icon">⏰</span>
            <span>Cron 1: <b>10:00 AM IST</b> — Daily Business Refresh</span>
          </div>
          <div className="as-cron-row">
            <span className="as-cron-icon">🚀</span>
            <span>Cron 2: <b>10:30 AM IST</b> — WhatsApp Campaign Fire</span>
          </div>
        </div>
      </div>

      {/* ── Action Buttons ── */}
      <div className="as-action-bar">
        <button className="as-btn as-btn-primary" onClick={sendAllNow} disabled={sending}>
          {sending ? (
            <><span className="as-spinner-sm" /> Sending...</>
          ) : (
            <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> Send Now</>
          )}
        </button>
        <button className="as-btn as-btn-secondary" onClick={triggerCron} disabled={refreshingCron}>
          {refreshingCron ? <><span className="as-spinner-sm" /> Refreshing...</> : '🔄 Refresh Data'}
        </button>
        {sendResult && (
          <div className={`as-send-result ${sendResult.failed > 0 && sendResult.sent === 0 ? 'as-result-error' : 'as-result-success'}`}>
            ✅ {sendResult.sent} sent &nbsp;|&nbsp; ❌ {sendResult.failed} failed
            {sendResult.errors && sendResult.errors.length > 0 && (
              <details className="as-errors-detail">
                <summary>View errors</summary>
                {sendResult.errors.map((e, i) => <div key={i} className="as-error-item">{e}</div>)}
              </details>
            )}
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="as-tabs">
        {(['dashboard', 'quick-send', 'config', 'logs'] as const).map(t => (
          <button
            key={t}
            className={`as-tab ${tab === t ? 'as-tab-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'dashboard' && '📊 '}
            {t === 'quick-send' && '⚡ '}
            {t === 'config' && '⚙️ '}
            {t === 'logs' && '📋 '}
            {t === 'quick-send' ? 'Quick Send' : t.charAt(0).toUpperCase() + t.slice(1)}
            {t === 'logs' && logMeta.total > 0 && <span className="as-tab-badge">{logMeta.total}</span>}
          </button>
        ))}
      </div>

      {/* ──────────────────────────── QUICK SEND TAB ──────────────────────────── */}
      {tab === 'quick-send' && (
        <div className="as-panel">
          <div className="as-section-title">⚡ Quick Send</div>
          <p className="text-sm text-zinc-500 mb-6">Manually search for a business, let AI generate the perfect message, edit it, and send it instantly.</p>
          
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
                          {b.phone ? formatPhoneDisplay(normalizePhoneNumberSync(b.phone, { city: b.city, location: config.location })) : 'No phone'}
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
                  </div>
                </div>
                <button 
                  className="as-btn as-btn-ghost text-xs py-1.5 px-3"
                  onClick={() => { setQsSelected(null); setQsMessage(''); }}
                >
                  Change Business
                </button>
              </div>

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
                      disabled={qsSending || !qsMessage || !qsSelected.phone}
                    >
                      {qsSending ? <><span className="as-spinner-sm" /> Sending...</> : '🚀 Send via AutoSender'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────── DASHBOARD TAB ──────────────────────────── */}
      {tab === 'dashboard' && (
        <div className="as-panel">
          {/* 🎯 Active Persistent Targeting Criteria Card */}
          <div style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px solid #222' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18 }}>🎯</span>
                <div>
                  <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>Active Lead Targeting Filters</h3>
                  <p style={{ fontSize: 11, color: '#64748b', margin: '2px 0 0' }}>Permanent criteria used for all automated campaigns and Send Now runs until you change them</p>
                </div>
              </div>
              <button 
                onClick={() => setTab('config')}
                className="as-btn as-btn-ghost text-xs"
                style={{ padding: '6px 12px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <span>⚙️</span> Configure Filters
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
              <div style={{ padding: '10px 14px', background: '#161616', borderRadius: 10, border: '1px solid #262626' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717a', fontWeight: 700 }}>Target Location</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>📍</span> {config.location || 'Pune'}
                </div>
              </div>

              <div style={{ padding: '10px 14px', background: '#161616', borderRadius: 10, border: '1px solid #262626' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717a', fontWeight: 700 }}>Business Category</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>🏢</span> {config.businessType ? config.businessType.toUpperCase() : 'All Business Types'}
                </div>
              </div>

              <div style={{ padding: '10px 14px', background: '#161616', borderRadius: 10, border: '1px solid #262626' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717a', fontWeight: 700 }}>Rating Threshold</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>⭐</span> {config.minRating || 3.5} - {config.maxRating || 5.0} Stars
                </div>
              </div>

              <div style={{ padding: '10px 14px', background: '#161616', borderRadius: 10, border: '1px solid #262626' }}>
                <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717a', fontWeight: 700 }}>Min Reviews / Quality</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>📊</span> {config.minReviews ? `${config.minReviews}+ Reviews` : 'Any'} {config.onlyWithWebsite ? '· Web req.' : ''}
                </div>
              </div>
            </div>
          </div>

          {/* ⚡ Campaign Controller (Start / Stop / Status) */}
          <div className="as-campaign-controller" style={{ marginBottom: 24, padding: 18, background: '#111', borderRadius: 12, border: '1px dashed #2a2a2a' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="as-cron-icon" style={{ fontSize: 20 }}>🤖</span>
                <div>
                  <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#f1f5f9', margin: 0 }}>Campaign Automation Controller</h3>
                  <p style={{ fontSize: 11, color: '#64748b', margin: '2px 0 0' }}>Triggers/stops the full background flow (Scrape &rarr; Analyze &rarr; Shoot WhatsApp)</p>
                </div>
              </div>
              <div>
                {activeJob?.status === 'running' ? (
                  <span style={{ fontSize: 12, color: '#4ade80', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span className="as-status-dot" style={{ width: 8, height: 8, borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} /> Running
                  </span>
                ) : (
                  <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#64748b', display: 'inline-block' }} /> Idle
                  </span>
                )}
              </div>
            </div>

            {activeJob && (
              <div style={{ padding: 12, background: '#0a0a0a', borderRadius: 8, border: '1px solid #1e1e1e', marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
                  <span><b>Current Status:</b> {activeJob.current || 'Processing...'}</span>
                  <span><b>Job ID:</b> <code style={{ fontSize: 10 }}>{activeJob.id.substring(0, 8)}...</code></span>
                </div>
                {activeJob.status === 'running' && (
                  <div style={{ height: 4, background: '#1e1e1e', borderRadius: 99, overflow: 'hidden', marginTop: 8 }}>
                    <div className="as-rate-fill" style={{ width: `${activeJob.total > 0 ? (activeJob.saved / activeJob.total) * 100 : 0}%`, height: '100%' }} />
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="as-btn as-btn-primary"
                onClick={startAutomationCampaign}
                disabled={activeJob?.status === 'running' || triggeringJob}
                style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none' }}
              >
                {triggeringJob ? <span className="as-spinner-sm" /> : '▶️'} Start Campaign (Run Cron Job)
              </button>

              <button
                className="as-btn as-btn-secondary"
                onClick={stopAutomationCampaign}
                disabled={activeJob?.status !== 'running' || stoppingJob}
                style={{ background: '#7f1d1d', color: '#fca5a5', border: '1px solid #991b1b' }}
              >
                {stoppingJob ? <span className="as-spinner-sm" /> : '⏹️'} Stop Campaign (Force Cancel)
              </button>
            </div>
          </div>

          <div className="as-section-title">Campaign Overview</div>
          <div className="as-campaign-grid">
            <div className="as-campaign-card">
              <h3>Current Target</h3>
              <p className="as-campaign-value">{config.businessType || 'All businesses'}</p>
              <span className="as-campaign-sub">Business Type Filter</span>
            </div>
            <div className="as-campaign-card">
              <h3>Demo URL</h3>
              <p className="as-campaign-value as-mono">{config.demoUrl || 'Not set'}</p>
              <span className="as-campaign-sub">Product Demo Link in Messages</span>
            </div>
            <div className="as-campaign-card">
              <h3>WhatsApp Channel</h3>
              <p className="as-campaign-value as-mono">#{config.channelId}</p>
              <span className="as-campaign-sub">MessageAutoSender Channel ID</span>
            </div>
            <div className="as-campaign-card">
              <h3>AI Model</h3>
              <p className="as-campaign-value">Gemma 4 31B</p>
              <span className="as-campaign-sub">google/gemma-4-31b-it:free</span>
            </div>
          </div>

          {/* Success Rate */}
          {((logStats.SENT || 0) + (logStats.FAILED || 0)) > 0 && (
            <div className="as-rate-bar-wrap">
              <div className="as-rate-label">
                <span>Success Rate</span>
                <span className="as-rate-pct">
                  {Math.round(((logStats.SENT || 0) / ((logStats.SENT || 0) + (logStats.FAILED || 0))) * 100)}%
                </span>
              </div>
              <div className="as-rate-bar">
                <div
                  className="as-rate-fill"
                  style={{
                    width: `${Math.round(((logStats.SENT || 0) / ((logStats.SENT || 0) + (logStats.FAILED || 0))) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Recent Logs Preview */}
          <div className="as-section-title" style={{ marginTop: 24 }}>Recent Activity</div>
          {logs.slice(0, 5).map(log => (
            <div key={log.id} className="as-log-row">
              <StatusBadge status={log.status} />
              <div className="as-log-business">{log.business?.name || '—'}</div>
              <div className="as-log-phone">{log.phone}</div>
              <div className="as-log-time">{new Date(log.createdAt).toLocaleString()}</div>
            </div>
          ))}
          {logs.length === 0 && <div className="as-empty">No messages sent yet. Click "Send Now" to start your campaign.</div>}
        </div>
      )}

      {/* ──────────────────────────── CONFIG TAB ──────────────────────────── */}
      {tab === 'config' && (
        <div className="as-panel">
          <div className="as-section-title">⚙️ AutoSender Persistent Configuration</div>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 24, marginTop: 4 }}>
            Configure your target location, industry, and rating thresholds. These rules remain permanently active for all background automation crons and manual "Send Now" runs until you change them.
          </p>

          {/* ── Section 1: Lead Targeting & Quality Thresholds ── */}
          <div style={{ marginBottom: 28, padding: 20, background: '#111', borderRadius: 14, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#38bdf8', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>🎯</span> 1. Targeting & Quality Thresholds
            </h4>

            <div className="as-form-grid">
              {/* Location */}
              <div className="as-field">
                <label className="as-label">Target Location / City</label>
                <input
                  className="as-input"
                  value={config.location || ''}
                  onChange={e => setConfig(p => ({ ...p, location: e.target.value }))}
                  placeholder="e.g. Pune, Mumbai, Bangalore"
                />
                <span className="as-hint">Scraping & messaging will exclusively target businesses in this city/region</span>
              </div>

              {/* Business Type */}
              <div className="as-field">
                <label className="as-label">Target Business Industry / Category</label>
                <select
                  className="as-input as-select"
                  value={config.businessType}
                  onChange={e => setConfig(p => ({ ...p, businessType: e.target.value }))}
                >
                  <option value="">— All Business Types —</option>
                  {BUSINESS_TYPES.map(t => (
                    <option key={t} value={t}>{t.toUpperCase()}</option>
                  ))}
                </select>
                <span className="as-hint">Leave blank to target all categorized leads</span>
              </div>

              {/* Rating Range */}
              <div className="as-field">
                <label className="as-label">Google Rating Range (★)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="number"
                    step="0.1"
                    min="1.0"
                    max="5.0"
                    className="as-input"
                    value={config.minRating ?? ''}
                    onChange={e => setConfig(p => ({ ...p, minRating: parseFloat(e.target.value) || 0 }))}
                    placeholder="Min (e.g. 3.5)"
                  />
                  <span style={{ color: '#64748b', fontSize: 13 }}>to</span>
                  <input
                    type="number"
                    step="0.1"
                    min="1.0"
                    max="5.0"
                    className="as-input"
                    value={config.maxRating ?? ''}
                    onChange={e => setConfig(p => ({ ...p, maxRating: parseFloat(e.target.value) || 5.0 }))}
                    placeholder="Max (e.g. 5.0)"
                  />
                </div>
                <span className="as-hint">Only message businesses within this star rating range</span>
              </div>

              {/* Min Reviews */}
              <div className="as-field">
                <label className="as-label">Minimum Review Count</label>
                <input
                  type="number"
                  min="0"
                  className="as-input"
                  value={config.minReviews ?? ''}
                  onChange={e => setConfig(p => ({ ...p, minReviews: parseInt(e.target.value, 10) || 0 }))}
                  placeholder="e.g. 5"
                />
                <span className="as-hint">Filters out brand new or inactive business listings</span>
              </div>

              {/* Only With Website */}
              <div className="as-field as-field-inline">
                <label className="as-label">Require Verified Website</label>
                <div className="as-toggle-wrap">
                  <button
                    type="button"
                    className={`as-toggle ${config.onlyWithWebsite ? 'as-toggle-on' : 'as-toggle-off'}`}
                    onClick={() => setConfig(p => ({ ...p, onlyWithWebsite: !p.onlyWithWebsite }))}
                  >
                    <span className="as-toggle-thumb" />
                  </button>
                  <span className="as-toggle-label">{config.onlyWithWebsite ? 'Yes — must have website' : 'No — message all with phone'}</span>
                </div>
              </div>

              {/* Only Hot Leads */}
              <div className="as-field as-field-inline">
                <label className="as-label">Hot Leads Priority Only</label>
                <div className="as-toggle-wrap">
                  <button
                    type="button"
                    className={`as-toggle ${config.onlyHotLeads ? 'as-toggle-on' : 'as-toggle-off'}`}
                    onClick={() => setConfig(p => ({ ...p, onlyHotLeads: !p.onlyHotLeads }))}
                  >
                    <span className="as-toggle-thumb" />
                  </button>
                  <span className="as-toggle-label">{config.onlyHotLeads ? 'Only high-opportunity leads' : 'Standard outreach across all'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Section 2: Campaign & Product Setup ── */}
          <div style={{ marginBottom: 28, padding: 20, background: '#111', borderRadius: 14, border: '1px solid #222' }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#4ade80', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>🚀</span> 2. Campaign & Demo Settings
            </h4>

            <div className="as-form-grid">
              {/* Demo URL */}
              <div className="as-field">
                <label className="as-label">Product Demo URL</label>
                <input
                  className="as-input"
                  value={config.demoUrl}
                  onChange={e => setConfig(p => ({ ...p, demoUrl: e.target.value }))}
                  placeholder="https://yoursite.ai/demo"
                />
                <span className="as-hint">This link will be dynamically inserted into AI messages ({'{{demoUrl}}'})</span>
              </div>

              {/* Active Toggle */}
              <div className="as-field as-field-inline">
                <label className="as-label">Campaign Automation Status</label>
                <div className="as-toggle-wrap">
                  <button
                    type="button"
                    className={`as-toggle ${config.isActive ? 'as-toggle-on' : 'as-toggle-off'}`}
                    onClick={() => setConfig(p => ({ ...p, isActive: !p.isActive }))}
                  >
                    <span className="as-toggle-thumb" />
                  </button>
                  <span className="as-toggle-label">{config.isActive ? 'Active — automated cron will run' : 'Paused — cron suspended'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Message Template */}
          <div className="as-field" style={{ marginTop: 16 }}>
            <label className="as-label">
              AI Message Template
              <span className="as-label-hint">(used as guidance — AI personalizes each message)</span>
            </label>
            <div className="as-template-vars">
              <span className="as-var">{'{{name}}'}</span>
              <span className="as-var">{'{{businessType}}'}</span>
              <span className="as-var">{'{{city}}'}</span>
              <span className="as-var">{'{{demoUrl}}'}</span>
              <span className="as-var">{'{{rating}}'}</span>
            </div>
            <textarea
              className="as-textarea"
              rows={10}
              value={config.messageTemplate}
              onChange={e => setConfig(p => ({ ...p, messageTemplate: e.target.value }))}
              placeholder={DEFAULT_TEMPLATE}
            />
          </div>

          {/* Preview */}
          <div className="as-preview-section">
            <button className="as-btn as-btn-ghost" onClick={generatePreview} disabled={previewLoading}>
              {previewLoading ? <><span className="as-spinner-sm" /> Generating...</> : '✨ Preview AI Message'}
            </button>
            {previewMsg && (
              <div className="as-preview-bubble">
                <div className="as-preview-header">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
                  AI Preview Message
                </div>
                <pre className="as-preview-text">{previewMsg}</pre>
              </div>
            )}
          </div>

          {/* Save Button */}
          <div className="as-form-footer">
            {saveMsg && <span className="as-save-msg">{saveMsg}</span>}
            <button className="as-btn as-btn-primary" onClick={saveConfig} disabled={saving}>
              {saving ? <><span className="as-spinner-sm" /> Saving...</> : '💾 Save Configuration'}
            </button>
          </div>
        </div>
      )}

      {/* ──────────────────────────── LOGS TAB ──────────────────────────── */}
      {tab === 'logs' && (
        <div className="as-panel">
          <div className="as-logs-header">
            <div className="as-section-title">📋 Message Logs</div>
            <div className="as-log-filters">
              {['', 'SENT', 'FAILED', 'SKIPPED'].map(s => (
                <button
                  key={s}
                  className={`as-filter-btn ${logFilter === s ? 'as-filter-active' : ''}`}
                  onClick={() => setLogFilter(s)}
                >
                  {s || 'All'}
                  {s && logStats[s as keyof LogStats] ? ` (${logStats[s as keyof LogStats]})` : ''}
                </button>
              ))}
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
            {logs.map(log => (
              <div key={log.id} className="as-logs-trow">
                <div className="as-log-biz">
                  <div className="as-log-biz-name">{log.business?.name || '—'}</div>
                  <div className="as-log-biz-meta">{log.business?.city || ''} · {log.business?.category || ''}</div>
                </div>
                <div className="as-log-phone">{log.phone}</div>
                <div><StatusBadge status={log.status} /></div>
                <div className="as-log-preview" title={log.message}>
                  {log.error ? <span className="as-log-error">{log.error}</span> : log.message?.substring(0, 80) + (log.message?.length > 80 ? '…' : '')}
                </div>
                <div className="as-log-ts">{new Date(log.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</div>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="as-empty">No logs found{logFilter ? ` for status: ${logFilter}` : ''}.</div>
            )}
          </div>

          {/* Pagination */}
          {logMeta.totalPages > 1 && (
            <div className="as-pagination">
              <button
                className="as-page-btn"
                disabled={logMeta.page <= 1}
                onClick={() => fetchLogs(logMeta.page - 1)}
              >← Prev</button>
              <span className="as-page-info">Page {logMeta.page} / {logMeta.totalPages}</span>
              <button
                className="as-page-btn"
                disabled={logMeta.page >= logMeta.totalPages}
                onClick={() => fetchLogs(logMeta.page + 1)}
              >Next →</button>
            </div>
          )}
        </div>
      )}
      </div>

      {activeDirectWhatsApp && (
        <DirectWhatsAppModal
          isOpen={!!activeDirectWhatsApp}
          onClose={() => setActiveDirectWhatsApp(null)}
          businessId={activeDirectWhatsApp.id}
          businessName={activeDirectWhatsApp.name}
          phone={activeDirectWhatsApp.phone}
          city={activeDirectWhatsApp.city}
          category={activeDirectWhatsApp.category}
        />
      )}
    </DashboardLayout>
  );
}
