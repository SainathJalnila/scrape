'use client';

import React from 'react';
import { Search, Filter, RefreshCw, ArrowRight, FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: string;
  description: string;
  reason?: string;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
  };
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  reason,
  primaryAction,
  secondaryAction,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-3xl bg-zinc-50 dark:bg-zinc-900/50 border border-dashed border-zinc-300 dark:border-zinc-800 space-y-4 max-w-xl mx-auto my-6",
        className
      )}
    >
      <div className="h-12 w-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex items-center justify-center shrink-0 shadow-sm">
        {icon || <FileQuestion className="h-6 w-6" />}
      </div>

      <div className="space-y-1.5 max-w-md">
        <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed">
          {description}
        </p>
        {reason && (
          <p className="text-xs text-zinc-600 dark:text-zinc-400 italic pt-1">
            <strong>System context:</strong> {reason}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3 pt-2 flex-wrap justify-center">
        {secondaryAction && (
          secondaryAction.href ? (
            <a
              href={secondaryAction.href}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors shadow-sm"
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 shadow transition-colors"
            >
              {primaryAction.icon || <ArrowRight className="h-4 w-4" />}
              {primaryAction.label}
            </a>
          ) : (
            <Button
              size="sm"
              onClick={primaryAction.onClick}
              className="text-xs font-bold rounded-xl shadow gap-2"
            >
              {primaryAction.icon || <ArrowRight className="h-4 w-4" />}
              {primaryAction.label}
            </Button>
          )
        )}
      </div>
    </div>
  );
}
