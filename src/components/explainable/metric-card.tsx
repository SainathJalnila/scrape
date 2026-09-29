'use client';

import React, { useState } from 'react';
import { HelpCircle, Calculator, ArrowRight, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export interface CalculationDetails {
  formula: string;
  period: string;
  numeratorLabel?: string;
  numeratorValue?: number | string;
  denominatorLabel?: string;
  denominatorValue?: number | string;
  multiplier?: number;
  resultLabel?: string;
  resultValue?: number | string;
  explanationNotes?: string;
}

export interface MetricCardProps {
  title: string;
  value: string | number;
  meaning: string;
  period?: string;
  definition: string;
  viewRecordsHref?: string;
  viewRecordsLabel?: string;
  onViewRecords?: () => void;
  howCalculated?: CalculationDetails;
  badge?: string;
  icon?: React.ReactNode;
  className?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
}

export function MetricCard({
  title,
  value,
  meaning,
  period = 'Last 30 days',
  definition,
  viewRecordsHref,
  viewRecordsLabel = 'View Records',
  onViewRecords,
  howCalculated,
  badge,
  icon,
  className,
  trend,
}: MetricCardProps) {
  const [showDefinitionModal, setShowDefinitionModal] = useState(false);
  const [showCalculationModal, setShowCalculationModal] = useState(false);

  return (
    <div
      className={cn(
        "group relative flex flex-col justify-between p-5 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-sm transition-all duration-200",
        className
      )}
    >
      <div>
        {/* Top Header: Title, Icon, Info */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
              {title}
            </span>
            <button
              type="button"
              onClick={() => setShowDefinitionModal(true)}
              className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors p-0.5 rounded cursor-pointer"
              title="What does this metric mean?"
              aria-label={`Definition of ${title}`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {badge && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                {badge}
              </span>
            )}
            {icon && (
              <div className="text-zinc-600 dark:text-zinc-400">
                {icon}
              </div>
            )}
          </div>
        </div>

        {/* Primary Value */}
        <div className="flex items-baseline gap-2 mb-1.5">
          <span className="text-3xl sm:text-4xl font-black text-zinc-900 dark:text-zinc-50 tracking-tight tabular-nums">
            {value}
          </span>
          {trend && (
            <span
              className={cn(
                "text-xs font-bold flex items-center gap-0.5",
                trend.isPositive ? "text-emerald-500" : "text-amber-500"
              )}
            >
              {trend.value}
            </span>
          )}
        </div>

        {/* Meaning in Business Language */}
        <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2 leading-relaxed">
          {meaning}
        </p>

        {/* Period badge */}
        <div className="flex items-center gap-2 mb-4">
          <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-200/60 dark:border-zinc-800">
            {period}
          </span>
        </div>
      </div>

      {/* Actions: View Records & How calculated */}
      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2 flex-wrap">
        {howCalculated ? (
          <button
            type="button"
            onClick={() => setShowCalculationModal(true)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <Calculator className="h-3 w-3" />
            <span>How calculated?</span>
          </button>
        ) : (
          <span />
        )}

        {(viewRecordsHref || onViewRecords) && (
          viewRecordsHref ? (
            <a
              href={viewRecordsHref}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline group-hover:translate-x-0.5 transition-transform"
            >
              <span>{viewRecordsLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onViewRecords}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline group-hover:translate-x-0.5 transition-transform cursor-pointer"
            >
              <span>{viewRecordsLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )
        )}
      </div>

      {/* Metric Definition Modal */}
      <Modal
        isOpen={showDefinitionModal}
        onClose={() => setShowDefinitionModal(false)}
        title={`What is "${title}"?`}
      >
        <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
              Business Definition
            </span>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              {definition}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
              Active Scope
            </span>
            <p className="font-medium text-xs text-zinc-700 dark:text-zinc-300">
              Measured over: <strong className="text-zinc-900 dark:text-zinc-100">{period}</strong>
            </p>
            <p className="font-medium text-xs text-zinc-700 dark:text-zinc-300">
              Current recorded count: <strong className="text-zinc-900 dark:text-zinc-100 tabular-nums">{value}</strong>
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDefinitionModal(false)}
              className="text-xs font-semibold rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* How Calculated Modal */}
      {howCalculated && (
        <Modal
          isOpen={showCalculationModal}
          onClose={() => setShowCalculationModal(false)}
          title={`How "${title}" is Calculated`}
        >
          <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                Mathematical Formula
              </span>
              <p className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-950 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                {howCalculated.formula}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                Live Data Breakdown ({howCalculated.period})
              </span>

              {howCalculated.numeratorLabel && (
                <div className="flex items-center justify-between text-xs py-1 border-b border-zinc-200/60 dark:border-zinc-800">
                  <span className="text-zinc-600 dark:text-zinc-400">{howCalculated.numeratorLabel}:</span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">{howCalculated.numeratorValue ?? '—'}</span>
                </div>
              )}

              {howCalculated.denominatorLabel && (
                <div className="flex items-center justify-between text-xs py-1 border-b border-zinc-200/60 dark:border-zinc-800">
                  <span className="text-zinc-600 dark:text-zinc-400">{howCalculated.denominatorLabel}:</span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">{howCalculated.denominatorValue ?? '—'}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs font-bold pt-1 text-emerald-600 dark:text-emerald-400">
                <span>{howCalculated.resultLabel || 'Calculated Result'}:</span>
                <span className="text-base tabular-nums">{howCalculated.resultValue ?? value}</span>
              </div>
            </div>

            {howCalculated.explanationNotes && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 italic font-medium">
                Note: {howCalculated.explanationNotes}
              </p>
            )}

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCalculationModal(false)}
                className="text-xs font-semibold rounded-xl"
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
