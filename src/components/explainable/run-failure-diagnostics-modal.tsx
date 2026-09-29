'use client';

import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileText,
  Terminal,
  HelpCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PipelineAlertItem {
  code: string;
  message: string;
  stage?: string;
  timestamp?: string;
  details?: any;
}

export interface PipelineRunDetail {
  id: string;
  tenantId?: string;
  date: string;
  status: string;
  currentStage?: string;
  target?: number;
  discovered?: number;
  scraped?: number;
  analyzed?: number;
  qualified?: number;
  selected?: number;
  generated?: number;
  sent?: number;
  delivered?: number;
  replied?: number;
  failed?: number;
  blocked?: number;
  skipped?: number;
  startedAt?: string;
  completedAt?: string;
  error?: string | null;
  checkpoints?: Array<{ checkpoint: string; timestamp: string; metadata?: any }>;
  metadata?: {
    alerts?: PipelineAlertItem[];
    errors?: string[];
    [key: string]: any;
  } | null;
}

export interface FailureExplanation {
  isFailed: boolean;
  statusType: 'FAILED' | 'BLOCKED' | 'PARTIAL' | 'OK';
  stageName: string;
  title: string;
  mainReason: string;
  troubleshootingTip: string;
  affectedCount: number;
  affectedEntity: string;
  actionHref?: string;
  actionLabel?: string;
  alerts: PipelineAlertItem[];
  rawErrors: string[];
}

export function parseRunFailure(run: PipelineRunDetail | null): FailureExplanation {
  if (!run) {
    return {
      isFailed: false,
      statusType: 'OK',
      stageName: 'None',
      title: '',
      mainReason: '',
      troubleshootingTip: '',
      affectedCount: 0,
      affectedEntity: 'leads',
      alerts: [],
      rawErrors: [],
    };
  }

  const isFailed = run.status === 'FAILED' || run.status === 'BLOCKED' || run.status === 'PARTIAL';
  const alerts: PipelineAlertItem[] = (run.metadata?.alerts as PipelineAlertItem[]) || [];

  const rawErrors: string[] = [];
  if (run.error) rawErrors.push(run.error);
  if (Array.isArray(run.metadata?.errors)) {
    for (const e of run.metadata.errors) {
      if (typeof e === 'string' && !rawErrors.includes(e)) rawErrors.push(e);
    }
  }

  if (!isFailed) {
    return {
      isFailed: false,
      statusType: 'OK',
      stageName: run.currentStage || 'COMPLETE',
      title: 'Run Completed Successfully',
      mainReason: 'All pipeline stages (Scraping → Qualification → Message Generation → WhatsApp Delivery) completed without blockers.',
      troubleshootingTip: 'All eligible leads were successfully processed according to active daily targets.',
      affectedCount: 0,
      affectedEntity: 'leads',
      alerts,
      rawErrors,
    };
  }

  const primaryAlert = alerts[alerts.length - 1] || alerts[0];
  const stage = run.currentStage || primaryAlert?.stage || 'UNKNOWN';
  const affectedCount = (run.blocked ?? 0) > 0 
    ? (run.blocked ?? 0) 
    : (run.failed ?? 0) > 0 
    ? (run.failed ?? 0) 
    : Math.max(0, (run.target ?? 10) - (run.sent ?? 0));

  const errorBlob = (rawErrors.join(' ') + ' ' + alerts.map(a => a.message).join(' ')).toLowerCase();

  // 1. WhatsApp Disconnection / Session Auth Failure
  if (
    alerts.some(a => a.code === 'WHATSAPP_DISCONNECTED') ||
    errorBlob.includes('whatsapp connection') ||
    errorBlob.includes('auth_failed') ||
    errorBlob.includes('no active connected session') ||
    stage === 'WHATSAPP_CHECK'
  ) {
    return {
      isFailed: true,
      statusType: run.status as any,
      stageName: 'Stage 10: WhatsApp Connection Verification (WHATSAPP_CHECK)',
      title: 'Outreach Blocked: WhatsApp Account Not Connected',
      mainReason: 'The automation safely halted because your WhatsApp sending number is offline or the session QR expired. Dispatches were paused to protect your sender reputation and prevent message delivery failures.',
      troubleshootingTip: 'Go to Settings or Sandesh WhatsApp dashboard, reconnect your WhatsApp phone session via QR code, then click Retry.',
      affectedCount: affectedCount > 0 ? affectedCount : (run.target ?? 10),
      affectedEntity: 'qualified leads',
      actionHref: '/settings',
      actionLabel: 'Reconnect WhatsApp Session',
      alerts,
      rawErrors,
    };
  }

  // 2. Insufficient or 0 Qualified Leads
  if (
    alerts.some(a => a.code === 'INSUFFICIENT_LEADS') ||
    errorBlob.includes('zero qualified leads') ||
    errorBlob.includes('insufficient_leads') ||
    (stage === 'QUALIFICATION' && (run.qualified ?? 0) === 0)
  ) {
    return {
      isFailed: true,
      statusType: run.status as any,
      stageName: 'Stage 6: Lead Qualification (QUALIFICATION)',
      title: 'Pipeline Partial: No Qualified Leads Found',
      mainReason: 'The system harvested and audited business listings, but none passed your active qualification criteria (minimum score 70, verified phone, digital footprint gap).',
      troubleshootingTip: 'Adjust your qualification criteria in Lead Targeting (e.g., lower the minimum score threshold or expand category/location filters).',
      affectedCount: run.target ?? 10,
      affectedEntity: 'outreach target slots',
      actionHref: '/lead-targeting',
      actionLabel: 'Review Qualification Rules',
      alerts,
      rawErrors,
    };
  }

  // 3. Scraper Failure or No Data Found
  if (
    alerts.some(a => a.code === 'SCRAPER_FAILURE') ||
    errorBlob.includes('scraper') ||
    errorBlob.includes('no_data') ||
    stage === 'SCRAPING'
  ) {
    return {
      isFailed: true,
      statusType: run.status as any,
      stageName: 'Stage 2: Source Discovery & Scraping (SCRAPING)',
      title: 'Automation Failed: Lead Scraper Error',
      mainReason: 'The lead discovery crawler was unable to retrieve raw business data from external directory sources (Google Maps or directory endpoints).',
      troubleshootingTip: 'Verify internet connectivity and external directory accessibility, or try running with a different target city/niche.',
      affectedCount: run.target ?? 10,
      affectedEntity: 'target leads',
      actionHref: '/business',
      actionLabel: 'Check Lead Sources',
      alerts,
      rawErrors,
    };
  }

  // 4. Stale Run or Timeout
  if (errorBlob.includes('stale') || errorBlob.includes('timeout') || errorBlob.includes('crashed')) {
    return {
      isFailed: true,
      statusType: run.status as any,
      stageName: `Stage: ${stage}`,
      title: 'Automation Interrupted: Process Stalled',
      mainReason: 'The background worker execution timed out or was interrupted. The system recovered the run to prevent database deadlocks.',
      troubleshootingTip: 'You can safely trigger a fresh daily automation run now.',
      affectedCount,
      affectedEntity: 'leads',
      alerts,
      rawErrors,
    };
  }

  // 5. Fallback Generic Error
  const displayMsg = rawErrors[0] || primaryAlert?.message || 'An unexpected error interrupted this automation run.';
  return {
    isFailed: true,
    statusType: run.status as any,
    stageName: `Stage: ${stage}`,
    title: `Automation ${run.status === 'BLOCKED' ? 'Blocked' : 'Failed'}: Execution Halt`,
    mainReason: displayMsg,
    troubleshootingTip: 'Review the diagnostics log below or click Retry Daily Automation to run again.',
    affectedCount,
    affectedEntity: 'leads',
    alerts,
    rawErrors,
  };
}

interface RunFailureDiagnosticsModalProps {
  run: PipelineRunDetail | null;
  isOpen: boolean;
  onClose: () => void;
  onRetry?: (run: PipelineRunDetail) => void;
  retrying?: boolean;
}

export function RunFailureDiagnosticsModal({
  run,
  isOpen,
  onClose,
  onRetry,
  retrying = false,
}: RunFailureDiagnosticsModalProps) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);

  if (!isOpen || !run) return null;

  const analysis = parseRunFailure(run);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED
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
            <ShieldAlert className="w-3.5 h-3.5" /> FAILED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
            <Clock className="w-3.5 h-3.5" /> {status}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                {run.date}
              </span>
              <span className="text-xs font-mono text-zinc-500">
                {run.id}
              </span>
              {getStatusBadge(run.status)}
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Automation Run Diagnostics &amp; Failure Reason
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Level 1: Primary Business Explanation */}
          <div
            className={cn(
              "p-5 rounded-2xl border space-y-3",
              analysis.isFailed
                ? "bg-rose-950/20 border-rose-900/40 text-rose-200"
                : "bg-emerald-950/20 border-emerald-900/40 text-emerald-200"
            )}
          >
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  "p-2.5 rounded-xl shrink-0 mt-0.5",
                  analysis.isFailed ? "bg-rose-500/10 text-rose-400" : "bg-emerald-500/10 text-emerald-400"
                )}
              >
                {analysis.isFailed ? <ShieldAlert className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="font-extrabold text-sm text-white">
                    {analysis.title}
                  </h4>
                  {analysis.affectedCount > 0 && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 tabular-nums">
                      {analysis.affectedCount} {analysis.affectedEntity} affected
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-zinc-300">
                  <strong className="text-white">Why did this happen? </strong>
                  {analysis.mainReason}
                </p>

                <div className="pt-1 text-xs text-zinc-400 flex items-center gap-1.5">
                  <span className="font-semibold text-zinc-300">Halted At:</span>
                  <code className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 text-[11px] font-mono">
                    {analysis.stageName}
                  </code>
                </div>

                {analysis.troubleshootingTip && (
                  <p className="text-xs text-amber-300/90 pt-1">
                    <strong>Recommended Fix: </strong>
                    {analysis.troubleshootingTip}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Level 2: Execution Funnel Progression */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" /> Funnel Progression Before Halt
            </h5>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">Target</span>
                <div className="text-base font-bold text-white mt-0.5">{run.target ?? 10}</div>
                <span className="text-[9px] text-zinc-500">Configured goal</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">Harvested</span>
                <div className="text-base font-bold text-zinc-300 mt-0.5">{run.discovered ?? 0}</div>
                <span className="text-[9px] text-zinc-500">Scraped: {run.scraped ?? 0}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">Qualified</span>
                <div className="text-base font-bold text-amber-400 mt-0.5">{run.qualified ?? 0}</div>
                <span className="text-[9px] text-zinc-500">Selected: {run.selected ?? 0}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">Dispatched</span>
                <div className="text-base font-bold text-emerald-400 mt-0.5">{run.sent ?? 0}</div>
                <span className="text-[9px] text-rose-400 font-semibold">
                  Blocked: {run.blocked ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* Level 3: Recorded Pipeline Alerts */}
          {analysis.alerts.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Recorded Pipeline Alerts ({analysis.alerts.length})
              </h5>

              <div className="space-y-2">
                {analysis.alerts.map((alert, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-start gap-2.5 text-xs"
                  >
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                      {alert.code}
                    </span>
                    <div className="space-y-0.5 flex-1">
                      <p className="text-zinc-200">{alert.message}</p>
                      {alert.timestamp && (
                        <p className="text-[10px] text-zinc-500">
                          {new Date(alert.timestamp).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata' })} IST
                          {alert.stage && ` · Stage: ${alert.stage}`}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Level 4: Progressive Disclosure — Technical Details & Raw Error Log */}
          <div className="border border-zinc-800/80 rounded-2xl overflow-hidden bg-zinc-950">
            <button
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-zinc-400 hover:text-white transition"
            >
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-zinc-500" />
                Technical Details &amp; Raw Execution Log
              </span>
              {showTechnicalDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showTechnicalDetails && (
              <div className="p-4 pt-0 border-t border-zinc-800/80 space-y-3 font-mono text-[11px] text-zinc-300">
                {analysis.rawErrors.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-400">Raw Errors:</span>
                    <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800 text-rose-300 mt-1 whitespace-pre-wrap">
                      {analysis.rawErrors.join('\n')}
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Stage Checkpoints ({run.checkpoints?.length ?? 0}):</span>
                  <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 mt-1 max-h-32 overflow-y-auto space-y-1">
                    {run.checkpoints && run.checkpoints.length > 0 ? (
                      run.checkpoints.map((cp, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[10px]">
                          <span className="text-zinc-300 font-semibold">{cp.checkpoint}</span>
                          <span className="text-zinc-600">{new Date(cp.timestamp).toLocaleTimeString()}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-zinc-600 italic">No checkpoints recorded.</p>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Full Run Metadata JSON:</span>
                  <pre className="p-2.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 mt-1 max-h-40 overflow-y-auto text-[10px]">
                    {JSON.stringify(run.metadata || {}, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer / Next Actions */}
        <div className="p-5 border-t border-zinc-800 bg-zinc-950/80 flex items-center justify-between gap-3 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-xs text-zinc-400 hover:text-white"
          >
            Close
          </Button>

          <div className="flex items-center gap-2.5">
            {analysis.actionHref && (
              <a
                href={analysis.actionHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition"
              >
                <span>{analysis.actionLabel || 'Fix Issue'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            {onRetry && (
              <Button
                size="sm"
                onClick={() => onRetry(run)}
                disabled={retrying}
                className="text-xs font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow gap-1.5 h-8 px-4"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", retrying && "animate-spin")} />
                <span>{retrying ? 'Retrying Automation...' : 'Retry Daily Automation'}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
