'use client';

import React from 'react';
import {
  AlertTriangle,
  UserCheck,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldAlert,
  Flame,
  MessageSquare
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export type AttentionSeverity = 'URGENT' | 'WARNING' | 'OPPORTUNITY' | 'INFO';

export interface AttentionItem {
  id: string;
  severity: AttentionSeverity;
  count: number;
  title: string;
  reason: string;
  actionLabel: string;
  actionHref?: string;
  onAction?: () => void;
  affectedEntity?: string;
}

export interface PriorityAttentionSectionProps {
  items: AttentionItem[];
  className?: string;
  onRefresh?: () => void;
}

export function PriorityAttentionSection({
  items,
  className,
  onRefresh,
}: PriorityAttentionSectionProps) {
  if (!items || items.length === 0) {
    return (
      <div className={cn("p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between gap-4", className)}>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              All Clear: No Immediate Action Required
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
              Lead pipelines, automation workers, and WhatsApp queues are operating without pending escalations.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const getSeverityMeta = (sev: AttentionSeverity) => {
    switch (sev) {
      case 'URGENT':
        return {
          icon: <ShieldAlert className="h-4 w-4" />,
          badge: '🔴 Urgent Action Required',
          border: 'border-red-500/30 hover:border-red-500/50',
          bg: 'bg-red-500/5 dark:bg-red-950/20',
          textBadge: 'bg-red-500/20 text-red-700 dark:text-red-300',
        };
      case 'WARNING':
        return {
          icon: <AlertTriangle className="h-4 w-4" />,
          badge: '🟠 Needs Attention',
          border: 'border-amber-500/30 hover:border-amber-500/50',
          bg: 'bg-amber-500/5 dark:bg-amber-950/20',
          textBadge: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
        };
      case 'OPPORTUNITY':
        return {
          icon: <Flame className="h-4 w-4" />,
          badge: '🟢 Ready for Action',
          border: 'border-emerald-500/30 hover:border-emerald-500/50',
          bg: 'bg-emerald-500/5 dark:bg-emerald-950/20',
          textBadge: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
        };
      case 'INFO':
      default:
        return {
          icon: <Clock className="h-4 w-4" />,
          badge: '🔵 Scheduled Operation',
          border: 'border-blue-500/30 hover:border-blue-500/50',
          bg: 'bg-blue-500/5 dark:bg-blue-950/20',
          textBadge: 'bg-blue-500/20 text-blue-700 dark:text-blue-300',
        };
    }
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            What Needs Your Attention?
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
            {items.length} items
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => {
          const meta = getSeverityMeta(item.severity);

          return (
            <div
              key={item.id}
              className={cn(
                "p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-3 shadow-sm",
                meta.bg,
                meta.border
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1", meta.textBadge)}>
                    {meta.icon}
                    <span>{meta.badge}</span>
                  </span>
                  <span className="text-sm font-black text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {item.count} {item.affectedEntity || 'records'}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {item.title}
                </h4>

                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  <strong className="text-zinc-700 dark:text-zinc-300">Why: </strong>
                  {item.reason}
                </p>
              </div>

              <div className="pt-2 border-t border-zinc-200/50 dark:border-zinc-800/60 flex items-center justify-end">
                {item.actionHref ? (
                  <a
                    href={item.actionHref}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={item.onAction}
                    className="text-xs font-bold rounded-xl gap-1.5 h-8 px-3"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
