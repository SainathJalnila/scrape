'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Users,
  Search,
  CheckCircle2,
  Send,
  MessageSquare,
  Flame,
  PhoneCall,
  Award,
  Filter,
  ExternalLink
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export interface FunnelStoryStage {
  id: string;
  stageKey: string;
  label: string;
  count: number;
  explanation: string;
  conversionRate?: string;
  filterHref?: string;
  icon?: React.ReactNode;
  statusBadge?: string;
}

export interface LeadStoryFunnelProps {
  stages: FunnelStoryStage[];
  title?: string;
  subtitle?: string;
  periodLabel?: string;
  className?: string;
}

export function LeadStoryFunnel({
  stages,
  title = "Today's Lead Generation Pipeline Story",
  subtitle = "How newly discovered business records progress step-by-step from raw collection to verified sales conversations.",
  periodLabel = "Today's Real-time Operations",
  className,
}: LeadStoryFunnelProps) {
  const [showDetailedNarrative, setShowDetailedNarrative] = useState(false);

  return (
    <div className={cn("p-6 rounded-3xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-6", className)}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-zinc-100 dark:border-zinc-900">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              Pipeline Story
            </span>
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              {periodLabel}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-zinc-900 dark:text-zinc-50 tracking-tight">
            {title}
          </h2>
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mt-0.5">
            {subtitle}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowDetailedNarrative(!showDetailedNarrative)}
          className="text-xs font-bold rounded-xl gap-1.5 self-start sm:self-auto shrink-0"
        >
          <span>{showDetailedNarrative ? 'Hide Narrative' : 'How Did We Get Here?'}</span>
          {showDetailedNarrative ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Visual Pipeline Progression (Horizontal Steps) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {stages.map((st, idx) => {
          return (
            <a
              key={st.id}
              href={st.filterHref || '#'}
              className="group relative p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800/80 hover:border-primary/50 dark:hover:border-primary/50 hover:bg-primary/5 transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Step {idx + 1}</span>
                  {idx < stages.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-zinc-600 dark:text-zinc-400 group-hover:text-primary transition-colors hidden lg:block" />
                  )}
                </div>

                <div className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-zinc-50 tabular-nums mb-0.5 group-hover:text-primary transition-colors">
                  {st.count.toLocaleString()}
                </div>

                <div className="text-xs font-bold uppercase tracking-tight text-zinc-800 dark:text-zinc-200 truncate">
                  {st.label}
                </div>

                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mt-1 leading-snug line-clamp-2">
                  {st.explanation}
                </p>
              </div>

              <div className="pt-2 mt-2 border-t border-zinc-200/50 dark:border-zinc-800/60 flex items-center justify-between text-[10px]">
                {st.conversionRate ? (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {st.conversionRate}
                  </span>
                ) : (
                  <span className="text-zinc-600 dark:text-zinc-400">Baseline</span>
                )}
                <span className="text-primary font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
                  View →
                </span>
              </div>
            </a>
          );
        })}
      </div>

      {/* Expandable "How Did We Get Here?" Story Narrative */}
      {showDetailedNarrative && (
        <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Audit Breakdown: Today's Lead Journey
            </h3>
          </div>

          <div className="space-y-3">
            {stages.map((st, idx) => (
              <div
                key={st.id}
                className="flex items-start gap-4 p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/80"
              >
                <div className="flex items-center justify-center h-7 w-7 rounded-xl bg-primary/10 text-primary font-black text-xs shrink-0">
                  {idx + 1}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-bold text-xs text-zinc-900 dark:text-zinc-100">
                      {st.label}: <span className="font-black text-primary tabular-nums">{st.count.toLocaleString()} leads</span>
                    </h4>
                    {st.filterHref && (
                      <a
                        href={st.filterHref}
                        className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <span>Inspect {st.count} {st.label} records</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                    {st.explanation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
