'use client';

import { useState, useEffect } from 'react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  Globe, Shield, ShieldCheck, ShieldAlert, Server, Layers, Code2,
  BarChart2, ShoppingCart, CreditCard, Lock, Mail, Type, Zap,
  Smartphone, Activity, FileText, CheckCircle2, XCircle,
  RefreshCw, AlertTriangle, Tag, Cpu, ExternalLink, Search,
  Database, Cloud, TrendingUp, MonitorSmartphone, Download,
  FileCode, FileJson, FileText as FileTextIcon
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TechAnalysisResult {
  url: string;
  domain: string;
  status: string;
  ssl: boolean;
  platform: string | null;
  cms: string | null;
  server: string | null;
  hosting: string | null;
  cdn: string[];
  categories: {
    frontend: string[];
    backend: string[];
    database: string[];
    cms: string[];
    ecommerce: string[];
    analytics: string[];
    advertising: string[];
    email: string[];
    payment: string[];
    security: string[];
    social: string[];
    tracking: string[];
    frameworks: string[];
    libraries: string[];
    fonts: string[];
    other: string[];
  };
  seo: {
    title: string | null;
    description: string | null;
    hasStructuredData: boolean;
    hasOpenGraph: boolean;
    hasCanonical: boolean;
    hasSitemap: boolean;
    hasRobotsTxt: boolean;
    signals: string[];
  };
  mobile: {
    responsive: boolean;
    pwa: boolean;
    appStore: boolean;
    playStore: boolean;
  };
  performance: {
    grade: 'A' | 'B' | 'C';
    notes: string[];
  };
  compliance: {
    gdpr: boolean;
    cookieNotice: boolean;
    privacyPolicy: boolean;
    hsts: boolean;
  };
  metadata: {
    copyright: string | null;
    developer: string | null;
    externalLinks: string[];
  };
  summary: string;
  confidence: number;
  fetchFailed: boolean;
  signalCount: number;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function TagPill({ label, color = 'default' }: { label: string; color?: 'blue' | 'green' | 'amber' | 'purple' | 'rose' | 'default' }) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    green: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    rose: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    default: 'bg-zinc-800/80 text-zinc-300 border-zinc-700/50',
  };
  return (
    <span className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border',
      colors[color]
    )}>
      {label}
    </span>
  );
}

function SectionHeader({ icon: Icon, label, count }: { icon: React.ElementType; label: string; count?: number }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">{label}</span>
      {count !== undefined && count > 0 && (
        <span className="ml-auto text-[9px] font-bold bg-zinc-800 text-zinc-400 border border-zinc-700 rounded-full px-1.5 py-0.5">
          {count}
        </span>
      )}
    </div>
  );
}

function BoolRow({ label, value, good = true }: { label: string; value: boolean; good?: boolean }) {
  const positive = good ? value : !value;
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-500">{label}</span>
      {value
        ? <CheckCircle2 className={cn('h-3.5 w-3.5', positive ? 'text-emerald-400' : 'text-amber-400')} />
        : <XCircle className="h-3.5 w-3.5 text-zinc-700" />
      }
    </div>
  );
}

function TagGroup({ tags, color }: { tags: string[]; color?: 'blue' | 'green' | 'amber' | 'purple' | 'rose' | 'default' }) {
  if (!tags.length) return <span className="text-[10px] text-zinc-700 italic">None detected</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map(t => <TagPill key={t} label={t} color={color} />)}
    </div>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  const color = value >= 80 ? 'bg-emerald-500' : value >= 50 ? 'bg-amber-500' : 'bg-rose-500';
  const textColor = value >= 80 ? 'text-emerald-400' : value >= 50 ? 'text-amber-400' : 'text-rose-400';
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Signal Confidence</span>
        <span className={cn('text-sm font-black tabular-nums', textColor)}>{value}%</span>
      </div>
      <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-700', color)}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function GradeBadge({ grade }: { grade: 'A' | 'B' | 'C' }) {
  const styles = {
    A: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    B: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    C: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  };
  return (
    <span className={cn('inline-flex items-center justify-center w-8 h-8 rounded-lg border font-black text-base', styles[grade])}>
      {grade}
    </span>
  );
}

function StatusBadge({ status, ssl }: { status: string; ssl: boolean }) {
  const isActive = status === 'active';
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className={cn(
        'text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border',
        isActive
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
          : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
      )}>
        {status.toUpperCase()}
      </span>
      {ssl
        ? <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full"><ShieldCheck className="h-3 w-3" /> SSL</span>
        : <span className="flex items-center gap-1 text-[10px] font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full"><ShieldAlert className="h-3 w-3" /> No SSL</span>
      }
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

interface TechAnalysisProps {
  url: string;
  businessName?: string;
  /** If provided, the component renders inline without the trigger button */
  autoLoad?: boolean;
  className?: string;
}

export function TechAnalysis({ url, businessName, autoLoad = false, className }: TechAnalysisProps) {
  const [data, setData] = useState<TechAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [triggered, setTriggered] = useState(autoLoad);

  const runAnalysis = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    setTriggered(true);
    try {
      const res = await fetch('/api/tech-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, businessName }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: TechAnalysisResult = await res.json();
      setData(json);
    } catch (e: any) {
      setError(e.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!data) return;
    const reportData = {
      ...data,
      exportedAt: new Date().toISOString(),
      reportSource: 'Extractly Tech Scanner'
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tech-report-${data.domain.replace(/\./g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadReportAsWord = () => {
    if (!data) return;
    
    const content = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>Tech Intelligence Report - ${data.domain}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
        h1 { color: #1e40af; border-bottom: 2px solid #1e40af; padding-bottom: 10px; }
        h2 { color: #1e3a8a; margin-top: 30px; border-bottom: 1px solid #ddd; }
        .grid { display: block; margin: 20px 0; }
        .metric { font-weight: bold; color: #444; }
        .value { color: #111; margin-bottom: 5px; }
        .tag { background: #f3f4f6; padding: 2px 8px; border-radius: 4px; font-size: 11px; margin-right: 5px; border: 1px solid #e5e7eb; }
      </style>
      </head>
      <body>
        <h1>Technical Intelligence Report: ${data.domain}</h1>
        <p><strong>URL:</strong> ${data.url}</p>
        <p><strong>Generated On:</strong> ${new Date().toLocaleString()}</p>
        <p><strong>Confidence:</strong> ${data.confidence}%</p>
        <p><strong>Performance Grade:</strong> ${data.performance.grade}</p>

        <h2>1. Technology Stack</h2>
        <p><strong>CMS/Platform:</strong> ${data.cms || 'None detected'}</p>
        <p><strong>Server:</strong> ${data.server || 'None detected'}</p>
        <p><strong>Frontend Frameworks:</strong> ${data.categories.frameworks.join(', ') || 'None'}</p>
        <p><strong>Analytics:</strong> ${data.categories.analytics.join(', ') || 'None'}</p>
        <p><strong>eCommerce:</strong> ${data.categories.ecommerce.join(', ') || 'None'}</p>

        <h2>2. SEO & Presence</h2>
        <p><strong>Page Title:</strong> ${data.seo.title || 'N/A'}</p>
        <p><strong>Meta Description:</strong> ${data.seo.description || 'N/A'}</p>
        <p><strong>Social Card Support:</strong> ${data.seo.hasOpenGraph ? 'Yes' : 'No'}</p>
        
        <h2>3. Brand & Authorship</h2>
        <p><strong>Copyright notice:</strong> ${data.metadata?.copyright || 'None'}</p>
        <p><strong>Developer:</strong> ${data.metadata?.developer || 'None'}</p>

        <h2>4. External Connections</h2>
        <ul>
          ${data.metadata?.externalLinks?.map((l: string) => `<li>${l}</li>`).join('') || '<li>None detected</li>'}
        </ul>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tech-report-${data.domain.slice(0, 15)}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadReportAsPdf = () => {
    // For PDF, we'll use window.print with a hidden report element
    // This is the most reliable client-side way without adding 500kb jspdf library
    const printWindow = window.open('', '_blank');
    if (!printWindow || !data) return;

    const html = `
      <html>
        <head>
          <title>Tech Intelligence Report - ${data.domain}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #111; max-width: 800px; margin: 0 auto; }
            .header { border-bottom: 4px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
            h1 { margin: 0; color: #1e3a8a; text-transform: uppercase; letter-spacing: -0.025em; }
            .meta { display: flex; justify-content: space-between; font-size: 12px; color: #666; margin-top: 10px; }
            h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.1em; color: #3b82f6; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-top: 40px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .card { padding: 15px; border: 1px solid #f3f4f6; border-radius: 8px; }
            .label { font-size: 10px; color: #9ca3af; font-weight: bold; text-transform: uppercase; }
            .val { font-size: 14px; font-weight: 600; margin-top: 4px; }
            .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
            .tag { font-size: 11px; background: #eff6ff; color: #1e40af; border: 1px solid #dbeafe; padding: 2px 8px; rounded: 4px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Intelligence Report</h1>
            <div class="meta">
              <span>Domain: ${data.domain}</span>
              <span>Generated: ${new Date().toLocaleDateString()}</span>
            </div>
          </div>

          <div class="grid">
            <div class="card">
              <div class="label">Primary Infrastructure</div>
              <div class="val">${data.cms || 'None'} / ${data.server || 'None'}</div>
            </div>
            <div class="card">
              <div class="label">Market Presence</div>
              <div class="val">Confidence: ${data.confidence}% • Signals: ${data.signalCount}</div>
            </div>
          </div>

          <h2>Technology Components</h2>
          <div class="tags">
            ${[...data.categories.frameworks, ...data.categories.libraries, ...data.cms ? [data.cms] : []].map(t => `<span class="tag">${t}</span>`).join('')}
          </div>

          <h2>Analytics & Marketing</h2>
          <div class="tags">
            ${[...data.categories.analytics, ...data.categories.advertising].map(t => `<span class="tag">${t}</span>`).join('')}
          </div>

          <h2>Digital Footprint</h2>
          <p><strong>Copyright:</strong> ${data.metadata?.copyright || 'Not detected'}</p>
          <p><strong>Verified Developer:</strong> ${data.metadata?.developer || 'Not detected'}</p>

          <h2>Asset Connections</h2>
          <div style="font-size: 12px; color: #444;">
            ${data.metadata?.externalLinks?.map((l: string) => `<div style="margin-bottom: 4px;">• ${l}</div>`).join('') || 'No external networking links found.'}
          </div>
          
          <script>
            window.onload = () => { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  useEffect(() => {
    if (autoLoad) {
      runAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Trigger state ─────────────────────────────────────────────────────────
  if (!triggered) {
    return (
      <button
        onClick={runAnalysis}
        className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded-lg border border-blue-500/40 text-blue-400 text-[10px] font-bold uppercase tracking-widest hover:bg-blue-500/10 transition-all',
          className
        )}
      >
        <Search className="h-3 w-3" />
        Scan Tech Stack
      </button>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className={cn('bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6', className)}>
        <div className="flex flex-col items-center justify-center py-8 gap-4">
          <div className="relative">
            <div className="h-10 w-10 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
            <Cpu className="absolute inset-0 m-auto h-4 w-4 text-blue-400" />
          </div>
          <div className="text-center space-y-1">
            <p className="text-xs font-bold text-zinc-300 uppercase tracking-widest">Scanning Tech Stack</p>
            <p className="text-[10px] text-zinc-600 italic">Fetching HTML • Parsing headers • Matching signals…</p>
          </div>
          <div className="flex gap-1 mt-1">
            {['CMS', 'ANALYTICS', 'CDN', 'SEO', 'PERF'].map((label, i) => (
              <span
                key={label}
                className="text-[8px] font-bold text-zinc-600 uppercase px-1.5 py-0.5 rounded border border-zinc-800 animate-pulse"
                style={{ animationDelay: `${i * 150}ms` }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className={cn('bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6', className)}>
        <div className="flex items-center gap-3 text-rose-400">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest">Scan Failed</p>
            <p className="text-[10px] text-zinc-500 mt-0.5">{error}</p>
          </div>
          <button
            onClick={runAnalysis}
            className="ml-auto flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-white border border-zinc-700 hover:border-zinc-500 px-2.5 py-1.5 rounded-lg transition-all"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      </div>
    );
  }

  // ── No data yet (autoLoad triggered but nothing to show) ──────────────────
  if (!data) return null;

  const { categories: cat, seo, mobile, performance, compliance } = data;

  const allTechCount = [
    ...cat.frameworks, ...cat.cms, ...cat.backend, ...cat.libraries,
    ...cat.analytics, ...cat.advertising, ...cat.payment, ...cat.ecommerce,
    ...cat.email, ...cat.security, ...cat.fonts, ...data.cdn,
  ].length;

  return (
    <div className={cn('space-y-4', className)}>

      {/* ── Header bar ─────────────────────────────────────────────────────── */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="h-3.5 w-3.5 text-blue-400 shrink-0" />
              <span className="text-xs font-bold text-white truncate">{data.domain}</span>
              <a
                href={data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-600 hover:text-zinc-400 transition-colors shrink-0"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <StatusBadge status={data.status} ssl={data.ssl} />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex flex-col items-center gap-1 group"
                  title="Export Intel Report"
                >
                  <div className="h-8 w-8 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-all">
                    <Download className="h-4 w-4" />
                  </div>
                  <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-tighter">Export</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-zinc-900 border-zinc-800 text-zinc-300">
                <DropdownMenuItem onClick={downloadReportAsPdf} className="flex items-center gap-2 cursor-pointer hover:bg-zinc-800 focus:bg-zinc-800">
                  <FileTextIcon className="h-4 w-4 text-rose-400" />
                  <span>Download PDF Report</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={downloadReportAsWord} className="flex items-center gap-2 cursor-pointer hover:bg-zinc-800 focus:bg-zinc-800">
                  <FileCode className="h-4 w-4 text-blue-400" />
                  <span>Download Word File</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={downloadReport} className="flex items-center gap-2 cursor-pointer hover:bg-zinc-800 focus:bg-zinc-800">
                  <FileJson className="h-4 w-4 text-amber-400" />
                  <span>Export raw JSON</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="text-center">
              <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block">Signals</span>
              <span className="text-xl font-black text-white tabular-nums">{data.signalCount}</span>
            </div>
            <div className="text-center">
              <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block">Perf</span>
              <GradeBadge grade={performance.grade} />
            </div>
          </div>
        </div>
        <ConfidenceBar value={data.confidence} />
        {data.summary && (
          <p className="text-[10px] text-zinc-500 italic leading-relaxed border-t border-zinc-800 pt-3">
            {data.summary}
          </p>
        )}
        {data.fetchFailed && (
          <div className="flex items-center gap-2 text-amber-400 text-[10px] font-bold bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            Site blocked server-side requests. Data may be incomplete.
          </div>
        )}
        <button
          onClick={runAnalysis}
          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-600 hover:text-zinc-300 transition-colors"
        >
          <RefreshCw className="h-3 w-3" /> Re-scan
        </button>
      </div>

      {/* ── Platform / Server row ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Platform', value: data.platform, icon: Layers },
          { label: 'CMS', value: data.cms, icon: FileText },
          { label: 'Server', value: data.server, icon: Server },
          { label: 'Hosting', value: data.hosting, icon: Cloud },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Icon className="h-3 w-3 text-zinc-600" />
              <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest">{label}</span>
            </div>
            <span className={cn('text-xs font-bold', value ? 'text-white' : 'text-zinc-700')}>
              {value || '—'}
            </span>
          </div>
        ))}
      </div>

      {/* ── Main grid ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">

        {/* Frameworks */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Code2} label="Frameworks" count={cat.frameworks.length} />
          <TagGroup tags={cat.frameworks} color="blue" />
        </div>

        {/* Libraries */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Cpu} label="Libraries" count={cat.libraries.length} />
          <TagGroup tags={cat.libraries} color="purple" />
        </div>

        {/* CMS Detection */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Layers} label="CMS / Platform" count={cat.cms.length} />
          <TagGroup tags={cat.cms} color="green" />
        </div>

        {/* Analytics */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={BarChart2} label="Analytics" count={cat.analytics.length} />
          <TagGroup tags={cat.analytics} color="amber" />
        </div>

        {/* Advertising */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={TrendingUp} label="Advertising" count={cat.advertising.length} />
          <TagGroup tags={cat.advertising} color="rose" />
        </div>

        {/* eCommerce */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={ShoppingCart} label="eCommerce" count={cat.ecommerce.length} />
          <TagGroup tags={cat.ecommerce} color="green" />
        </div>

        {/* Payment */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={CreditCard} label="Payment" count={cat.payment.length} />
          <TagGroup tags={cat.payment} color="purple" />
        </div>

        {/* Email / Chat */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Mail} label="Email / Chat" count={cat.email.length} />
          <TagGroup tags={cat.email} color="blue" />
        </div>

        {/* Backend */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Database} label="Backend" count={cat.backend.length} />
          <TagGroup tags={cat.backend} />
        </div>

        {/* CDN */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Cloud} label="CDN" count={data.cdn.length} />
          <TagGroup tags={data.cdn} color="amber" />
        </div>

        {/* Security */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Lock} label="Security" count={cat.security.length} />
          <TagGroup tags={cat.security} color="rose" />
        </div>

        {/* Fonts */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
          <SectionHeader icon={Type} label="Fonts" count={cat.fonts.length} />
          <TagGroup tags={cat.fonts} color="purple" />
        </div>
      </div>

      {/* ── SEO + Mobile + Performance + Compliance ───────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

        {/* SEO */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
          <SectionHeader icon={Search} label="SEO Signals" />
          <div className="space-y-2">
            <BoolRow label="Open Graph Tags" value={seo.hasOpenGraph} />
            <BoolRow label="Structured Data (LD+JSON)" value={seo.hasStructuredData} />
            <BoolRow label="Canonical URL" value={seo.hasCanonical} />
            <BoolRow label="XML Sitemap" value={seo.hasSitemap} />
            <BoolRow label="Robots.txt" value={seo.hasRobotsTxt} />
          </div>
          {seo.title && (
            <div className="pt-2 border-t border-zinc-800">
              <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block mb-1">Page Title</span>
              <p className="text-[10px] text-zinc-400 italic leading-relaxed line-clamp-2">{seo.title}</p>
            </div>
          )}
          {seo.description && (
            <div>
              <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block mb-1">Meta Description</span>
              <p className="text-[10px] text-zinc-500 italic leading-relaxed line-clamp-3">{seo.description}</p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {/* Mobile */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-2">
            <SectionHeader icon={MonitorSmartphone} label="Mobile & PWA" />
            <BoolRow label="Responsive Design" value={mobile.responsive} />
            <BoolRow label="Progressive Web App" value={mobile.pwa} />
            <BoolRow label="App Store Link" value={mobile.appStore} />
            <BoolRow label="Play Store Link" value={mobile.playStore} />
          </div>

          {/* Performance */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <SectionHeader icon={Zap} label="Performance" />
              <GradeBadge grade={performance.grade} />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {performance.notes.map(n => (
                <span
                  key={n}
                  className={cn(
                    'text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border',
                    n.toLowerCase().includes('blocking')
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  )}
                >
                  {n}
                </span>
              ))}
            </div>
          </div>

          {/* Compliance */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-2">
            <SectionHeader icon={Shield} label="Compliance" />
            <BoolRow label="GDPR Indicators" value={compliance.gdpr} />
            <BoolRow label="Cookie Notice" value={compliance.cookieNotice} />
            <BoolRow label="Privacy Policy" value={compliance.privacyPolicy} />
            <BoolRow label="HSTS (HTTPS Strict)" value={compliance.hsts} />
          </div>

          {/* Authorship */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3">
            <SectionHeader icon={ExternalLink} label="Brand & Authorship" />
            <div className="space-y-3">
              <div>
                <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block mb-1">Copyright Info</span>
                <p className="text-[10px] text-zinc-300 font-medium italic break-words">
                  {data.metadata?.copyright || 'No copyright notice detected'}
                </p>
              </div>
              <div>
                <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block mb-1">Developer Creds</span>
                <p className="text-[10px] text-zinc-300 font-medium italic break-words">
                  {data.metadata?.developer || 'No developer credits found'}
                </p>
              </div>
              {data.metadata?.externalLinks && data.metadata.externalLinks.length > 0 && (
                <div>
                  <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block mb-2">Outgoing Connections</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.metadata.externalLinks.map(link => (
                      <a 
                        key={link} 
                        href={link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[9px] px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-blue-400 hover:border-blue-500/30 transition-all flex items-center gap-1.5"
                      >
                        <Globe className="h-2.5 w-2.5" />
                        {link.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Tech count footer ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between text-[9px] font-bold text-zinc-600 uppercase tracking-widest border-t border-zinc-800/50 pt-3">
        <span>{allTechCount} technologies detected across {data.signalCount} signals</span>
        <span className="italic">{data.domain}</span>
      </div>
    </div>
  );
}

// ─── Inline embed (for business profile page) ────────────────────────────────

export function TechAnalysisEmbed({ url, businessName }: { url: string; businessName?: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-blue-500/30 text-blue-400 text-xs font-bold uppercase tracking-widest hover:bg-blue-500/5 hover:border-blue-500/50 transition-all group"
      >
        <Activity className="h-3.5 w-3.5 group-hover:animate-pulse" />
        Run Tech Stack Analysis
      </button>
    );
  }

  return <TechAnalysis url={url} businessName={businessName} autoLoad className="mt-2" />;
}
