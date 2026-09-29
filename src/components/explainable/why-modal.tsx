'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  FileText,
  Phone,
  Globe,
  Building,
  Target
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type CriterionStatus = 'PASSED' | 'FAILED' | 'UNAVAILABLE';

export interface CriterionCheck {
  label: string;
  status: CriterionStatus;
  required?: string;
  found?: string;
  notes?: string;
}

export interface LeadEvidence {
  sourceType: string;
  sourceUrl?: string | null;
  collectedAt?: string | null;
  extractedFields?: Record<string, string | number | boolean | null | undefined>;
}

export interface WhyModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadName: string;
  decisionTitle: string; // e.g. "QUALIFIED", "NOT_QUALIFIED", "NEEDS_REVIEW"
  score?: number | null;
  confidence?: number | null;
  ruleName?: string;
  ruleVersion?: string;
  summaryExplanation: string;
  criteria: CriterionCheck[];
  evidence?: LeadEvidence;
  technicalDetails?: Record<string, any>;
  nextAction?: {
    label: string;
    description: string;
    onClick?: () => void;
    href?: string;
  };
}

export function WhyModal({
  isOpen,
  onClose,
  leadName,
  decisionTitle,
  score,
  confidence,
  ruleName = 'Target Leads Ruleset v3.2',
  ruleVersion = 'Active Production Rule',
  summaryExplanation,
  criteria,
  evidence,
  technicalDetails,
  nextAction,
}: WhyModalProps) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showEvidenceDrawer, setShowEvidenceDrawer] = useState(false);

  const passedCount = criteria.filter((c) => c.status === 'PASSED').length;
  const totalCount = criteria.length;

  const isQualified = decisionTitle.toUpperCase().includes('QUALIFIED');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Decision Breakdown: ${leadName}`}
    >
      <div className="space-y-5 text-sm text-zinc-700 dark:text-zinc-300 max-h-[80vh] overflow-y-auto pr-1">
        {/* Header Summary */}
        <div
          className={cn(
            "p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3",
            isQualified
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-950 dark:text-emerald-100"
              : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
          )}
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider",
                  isQualified
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-600 text-white"
                )}
              >
                {decisionTitle}
              </span>
              {score !== null && score !== undefined && (
                <span className="text-xs font-bold tabular-nums">
                  Score: {score}/100
                </span>
              )}
              {confidence !== null && confidence !== undefined && (
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Confidence: {confidence}%
                </span>
              )}
            </div>
            <p className="font-semibold text-xs leading-relaxed">
              {summaryExplanation}
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
              Criteria Matched
            </span>
            <span className="text-lg font-black text-zinc-900 dark:text-zinc-100 tabular-nums">
              {passedCount} of {totalCount}
            </span>
          </div>
        </div>

        {/* Rule Info */}
        <div className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
          <span>Rule: <strong className="text-zinc-800 dark:text-zinc-200">{ruleName}</strong></span>
          <span>Version: <strong className="text-zinc-800 dark:text-zinc-200">{ruleVersion}</strong></span>
        </div>

        {/* Visual Checklist */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
            Why this decision was made (Evaluation Checklist)
          </span>

          <div className="space-y-2">
            {criteria.map((cr, idx) => (
              <div
                key={idx}
                className={cn(
                  "p-3 rounded-xl border flex items-start gap-3 transition-colors",
                  cr.status === 'PASSED'
                    ? "bg-emerald-500/5 border-emerald-500/20"
                    : cr.status === 'FAILED'
                    ? "bg-red-500/5 border-red-500/20"
                    : "bg-amber-500/5 border-amber-500/20"
                )}
              >
                {cr.status === 'PASSED' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                ) : cr.status === 'FAILED' ? (
                  <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                ) : (
                  <HelpCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                )}

                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-zinc-900 dark:text-zinc-100">
                      {cr.label}
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded",
                        cr.status === 'PASSED'
                          ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                          : cr.status === 'FAILED'
                          ? "bg-red-500/20 text-red-700 dark:text-red-300"
                          : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {cr.status === 'PASSED'
                        ? 'Passed'
                        : cr.status === 'FAILED'
                        ? 'Failed'
                        : 'Unavailable'}
                    </span>
                  </div>

                  {cr.required && cr.found && (
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-0.5 pt-0.5">
                      <div>Required: <span className="font-medium text-zinc-800 dark:text-zinc-200">{cr.required}</span></div>
                      <div>Found: <span className="font-medium text-zinc-800 dark:text-zinc-200">{cr.found}</span></div>
                    </div>
                  )}

                  {cr.notes && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 italic">
                      {cr.notes}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Evidence Button & Section */}
        {evidence && (
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setShowEvidenceDrawer(!showEvidenceDrawer)}
              className="w-full flex items-center justify-between py-2 text-xs font-bold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>{showEvidenceDrawer ? 'Hide Source Evidence' : 'View Source Evidence'}</span>
              </span>
              <ChevronRight
                className={cn(
                  "h-4 w-4 transition-transform",
                  showEvidenceDrawer && "rotate-90"
                )}
              />
            </button>

            {showEvidenceDrawer && (
              <div className="p-3.5 mt-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-zinc-200/60 dark:border-zinc-800">
                  <span className="text-zinc-600 dark:text-zinc-400">Source:</span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">{evidence.sourceType}</span>
                </div>

                {evidence.sourceUrl && (
                  <div className="flex items-center justify-between text-xs pb-1 border-b border-zinc-200/60 dark:border-zinc-800">
                    <span className="text-zinc-600 dark:text-zinc-400">URL:</span>
                    <a
                      href={evidence.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline flex items-center gap-1 truncate max-w-[240px]"
                    >
                      <span>{evidence.sourceUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                )}

                {evidence.collectedAt && (
                  <div className="flex items-center justify-between text-xs pb-1 border-b border-zinc-200/60 dark:border-zinc-800">
                    <span className="text-zinc-600 dark:text-zinc-400">Captured At:</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">{evidence.collectedAt}</span>
                  </div>
                )}

                {evidence.extractedFields && Object.keys(evidence.extractedFields).length > 0 && (
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                      Extracted Data Points
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {Object.entries(evidence.extractedFields).map(([k, v]) => (
                        <div
                          key={k}
                          className="px-2 py-1 rounded bg-white dark:bg-zinc-950 border border-zinc-200/60 dark:border-zinc-800/80 text-[11px]"
                        >
                          <span className="text-zinc-600 dark:text-zinc-400 block">{k}</span>
                          <span className="font-bold text-zinc-900 dark:text-zinc-100 truncate block">
                            {String(v ?? '—')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Technical Details for Admins/Engineers */}
        {technicalDetails && (
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="text-xs font-semibold text-zinc-600 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300 underline cursor-pointer"
            >
              {showTechnicalDetails ? 'Hide Technical Details' : 'View Technical Details'}
            </button>

            {showTechnicalDetails && (
              <pre className="p-3 mt-2 rounded-xl bg-zinc-950 text-zinc-200 font-mono text-[11px] overflow-x-auto max-h-48 border border-zinc-800">
                {JSON.stringify(technicalDetails, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* What Should You Do Next? */}
        {nextAction && (
          <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              Recommended Next Action
            </span>
            <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              {nextAction.description}
            </p>
            <div className="pt-2">
              {nextAction.href ? (
                <a
                  href={nextAction.href}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 shadow transition-colors"
                >
                  <span>{nextAction.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              ) : (
                <Button
                  size="sm"
                  onClick={nextAction.onClick}
                  className="text-xs font-bold rounded-lg shadow gap-1.5"
                >
                  <span>{nextAction.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold rounded-xl"
          >
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
