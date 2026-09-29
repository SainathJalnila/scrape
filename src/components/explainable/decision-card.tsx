'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  HelpCircle,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

export interface DecisionCardProps {
  decision: string; // e.g. "SEND OUTREACH", "HUMAN HANDOFF", "DISQUALIFIED", "SCHEDULE FOLLOW-UP"
  why: string;
  confidence?: number | null;
  evidenceSummary: string;
  sourceUrl?: string | null;
  nextAction: {
    label: string;
    description: string;
    onClick?: () => void;
    href?: string;
  };
  evidenceDetails?: Record<string, any>;
  className?: string;
}

export function DecisionCard({
  decision,
  why,
  confidence,
  evidenceSummary,
  sourceUrl,
  nextAction,
  evidenceDetails,
  className,
}: DecisionCardProps) {
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);

  return (
    <div
      className={cn(
        "p-5 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="p-1 rounded-lg bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            System Automated Decision
          </span>
        </div>

        <div className="flex items-center gap-2">
          {confidence !== null && confidence !== undefined && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 tabular-nums">
              Confidence: {confidence}%
            </span>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-50 uppercase tracking-tight">
          {decision}
        </h3>
        <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
          <strong className="text-zinc-800 dark:text-zinc-200">Why: </strong>
          {why}
        </p>
      </div>

      <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs text-zinc-600 dark:text-zinc-400">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">Evidence: </span>
          <span>{evidenceSummary}</span>
        </div>
        <button
          type="button"
          onClick={() => setShowEvidenceModal(true)}
          className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>View Evidence</span>
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
          Next Recommended Step
        </span>
        <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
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

      <Modal
        isOpen={showEvidenceModal}
        onClose={() => setShowEvidenceModal(false)}
        title="Decision Evidence Verification"
      >
        <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              Observed Signal
            </span>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              {evidenceSummary}
            </p>
          </div>

          {sourceUrl && (
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                Verification Source
              </span>
              <a
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1 break-all"
              >
                <span>{sourceUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          )}

          {evidenceDetails && (
            <pre className="p-3 rounded-xl bg-zinc-950 text-zinc-200 font-mono text-[11px] overflow-x-auto max-h-48 border border-zinc-800">
              {JSON.stringify(evidenceDetails, null, 2)}
            </pre>
          )}

          <div className="flex justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEvidenceModal(false)}
              className="text-xs font-semibold rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
