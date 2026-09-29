'use client';

import React, { useState } from 'react';
import { HelpCircle, ChevronRight, CheckCircle2, Sparkles, X, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

export interface WorkflowStep {
  step: number;
  title: string;
  description: string;
}

export interface ScreenHeaderProps {
  title: string;
  subtitle: string;
  badge?: string;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
    disabled?: boolean;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
  };
  howItWorks?: {
    whatIsThis: string;
    whyImportant: string;
    steps: WorkflowStep[];
    whatToDoNext: string;
  };
  statsSummary?: {
    label: string;
    value: string | number;
    sublabel?: string;
  };
  className?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  badge,
  primaryAction,
  secondaryAction,
  howItWorks,
  statsSummary,
  className,
}: ScreenHeaderProps) {
  const [showHelpModal, setShowHelpModal] = useState(false);

  return (
    <div className={cn("space-y-4 pb-6 border-b border-zinc-200 dark:border-zinc-800/80", className)}>
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Left: Titles & Explanation */}
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2.5 flex-wrap">
            {badge && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                {badge}
              </span>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
              {title}
            </h1>
            {howItWorks && (
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/60 transition-all cursor-pointer"
                title="Understand how this screen works"
                aria-label="How this screen works"
              >
                <HelpCircle className="h-3.5 w-3.5 text-primary" />
                <span>How this works</span>
              </button>
            )}
          </div>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Right: Actions & High-level Metric */}
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {statsSummary && (
            <div className="px-3.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 text-right hidden sm:block">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                {statsSummary.label}
              </span>
              <span className="text-lg font-black text-zinc-900 dark:text-zinc-100 tabular-nums">
                {statsSummary.value}
              </span>
              {statsSummary.sublabel && (
                <span className="text-[10px] text-zinc-600 dark:text-zinc-400 block font-medium">
                  {statsSummary.sublabel}
                </span>
              )}
            </div>
          )}

          {secondaryAction && (
            secondaryAction.href ? (
              <a
                href={secondaryAction.href}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
              >
                {secondaryAction.icon}
                {secondaryAction.label}
              </a>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={secondaryAction.onClick}
                className="text-xs font-semibold rounded-xl"
              >
                {secondaryAction.icon}
                {secondaryAction.label}
              </Button>
            )
          )}

          {primaryAction && (
            primaryAction.href ? (
              <a
                href={primaryAction.href}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 shadow-md shadow-primary/20 transition-all"
              >
                {primaryAction.icon || <ArrowRight className="h-4 w-4" />}
                {primaryAction.label}
              </a>
            ) : (
              <Button
                size="sm"
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled}
                className="text-xs font-bold rounded-xl shadow-md shadow-primary/20 bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
              >
                {primaryAction.icon || <ArrowRight className="h-4 w-4" />}
                {primaryAction.label}
              </Button>
            )
          )}
        </div>
      </div>

      {/* Explanatory Help Modal */}
      {howItWorks && (
        <Modal
          isOpen={showHelpModal}
          onClose={() => setShowHelpModal(false)}
          title={`How "${title}" Works`}
        >
          <div className="space-y-6 text-sm text-zinc-700 dark:text-zinc-300">
            {/* 1. What am I looking at? */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                1. What am I looking at?
              </span>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                {howItWorks.whatIsThis}
              </p>
            </div>

            {/* 2. Why is this important? */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500 block">
                2. Why is this important?
              </span>
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                {howItWorks.whyImportant}
              </p>
            </div>

            {/* 3. Step-by-step workflow */}
            <div className="space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                3. Step-by-step operational flow
              </span>
              <div className="space-y-2">
                {howItWorks.steps.map((st) => (
                  <div
                    key={st.step}
                    className="flex items-start gap-3 p-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                  >
                    <span className="flex items-center justify-center h-6 w-6 rounded-full bg-primary/10 text-primary font-bold text-xs shrink-0">
                      {st.step}
                    </span>
                    <div>
                      <h4 className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                        {st.title}
                      </h4>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                        {st.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. What should I do next? */}
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                4. What should you do next?
              </span>
              <p className="font-medium text-emerald-900 dark:text-emerald-200">
                {howItWorks.whatToDoNext}
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowHelpModal(false)}
                className="text-xs font-semibold rounded-xl"
              >
                Close Guide
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
