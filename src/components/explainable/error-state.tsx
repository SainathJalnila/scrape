'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, ExternalLink, ArrowRight, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ErrorStateProps {
  title: string;
  mainReason: string;
  affectedCount?: number;
  affectedEntity?: string;
  onRetry?: () => void;
  retrying?: boolean;
  viewDetailsHref?: string;
  viewDetailsLabel?: string;
  troubleshootingTip?: string;
  className?: string;
}

export function ErrorState({
  title,
  mainReason,
  affectedCount,
  affectedEntity = 'records',
  onRetry,
  retrying = false,
  viewDetailsHref,
  viewDetailsLabel = 'View Failed Records',
  troubleshootingTip,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 text-rose-950 dark:text-rose-200 space-y-3 shadow-sm",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
          <ShieldAlert className="h-5 w-5" />
        </div>

        <div className="space-y-1 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="font-extrabold text-sm text-rose-900 dark:text-rose-100">
              {title}
            </h4>
            {affectedCount !== undefined && (
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-rose-500/20 text-rose-800 dark:text-rose-300 tabular-nums">
                {affectedCount} {affectedEntity} affected
              </span>
            )}
          </div>

          <p className="text-xs font-medium text-rose-800 dark:text-rose-300 leading-relaxed">
            <strong>Main Reason: </strong>
            {mainReason}
          </p>

          {troubleshootingTip && (
            <p className="text-xs text-rose-700 dark:text-rose-400 italic">
              <strong>Tip: </strong>
              {troubleshootingTip}
            </p>
          )}
        </div>
      </div>

      <div className="pt-2 border-t border-rose-200/50 dark:border-rose-900/50 flex items-center justify-end gap-3 flex-wrap">
        {viewDetailsHref && (
          <a
            href={viewDetailsHref}
            className="text-xs font-bold text-rose-700 hover:text-rose-950 dark:text-rose-300 dark:hover:text-rose-100 underline inline-flex items-center gap-1"
          >
            <span>{viewDetailsLabel}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {onRetry && (
          <Button
            size="sm"
            onClick={onRetry}
            disabled={retrying}
            className="text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow gap-1.5 h-8 px-3"
          >
            <RefreshCw className={cn("h-3 w-3", retrying && "animate-spin")} />
            <span>{retrying ? 'Retrying Operation...' : 'Retry Failed Action'}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
