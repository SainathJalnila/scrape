'use client';

import { useState, useEffect } from 'react';
import {
  Database,
  RefreshCw,
  Loader2,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Server,
  Layers,
} from 'lucide-react';

interface DbStatus {
  success: boolean;
  status: string;
  database: string;
  counts: {
    users: number;
    businesses: number;
    pipelineRuns: number;
  };
}

export function SeedButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [actionType, setActionType] = useState<'seed' | 'empty' | null>(null);
  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'idle' | 'success' | 'error';
    title: string;
    details?: string;
  }>({ type: 'idle', title: '' });

  const fetchDbStatus = async () => {
    try {
      const res = await fetch('/api/admin/migrate-and-seed');
      if (res.ok) {
        const data = await res.json();
        setDbStatus(data);
      }
    } catch {
      // ignore status check failure
    }
  };

  useEffect(() => {
    fetchDbStatus();
  }, []);

  const handleMigrateAndSeed = async () => {
    if (
      !confirm(
        'This will synchronize the Prisma schema (db push), generate the Prisma client, and seed 40 latest businesses with realistic categories, locations, reviews, and Autosender configurations.\n\nProceed?'
      )
    ) {
      return;
    }

    setIsLoading(true);
    setActionType('seed');
    setStatusMessage({ type: 'idle', title: 'Migrating schema & seeding latest data...' });

    try {
      const res = await fetch('/api/admin/migrate-and-seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          migrate: true,
          generate: true,
          seed: true,
          businessCount: 40,
          cleanFirst: true,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setStatusMessage({
          type: 'success',
          title: 'Database Migrated & Seeded Successfully!',
          details: `Seeded ${data.seed?.counts?.businesses || 40} businesses, ${data.seed?.counts?.timelines || 0} timelines, and active Autosender configuration in ${data.seed?.durationMs || 0}ms.`,
        });
        await fetchDbStatus();
      } else {
        setStatusMessage({
          type: 'error',
          title: 'Operation Failed',
          details: data.error || data.message || 'Unknown error occurred.',
        });
      }
    } catch (error: any) {
      setStatusMessage({
        type: 'error',
        title: 'Network / Execution Error',
        details: error.message || String(error),
      });
    } finally {
      setIsLoading(false);
      setActionType(null);
    }
  };

  const handleEmptyDatabase = async () => {
    if (
      !confirm(
        'WARNING: This will wipe all businesses, scrape jobs, timelines, and pipeline runs, leaving 0 leads in the database for clean testing.\n\nYour admin user account will remain intact.\n\nProceed?'
      )
    ) {
      return;
    }

    setIsLoading(true);
    setActionType('empty');
    setStatusMessage({ type: 'idle', title: 'Wiping database to 0 leads...' });

    try {
      const res = await fetch('/api/admin/migrate-and-seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          migrate: false,
          generate: false,
          empty: true,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setStatusMessage({
          type: 'success',
          title: 'Database Wiped to 0 Leads!',
          details: 'All businesses, reviews, and runs removed. Database is now in a clean state (0 leads) for testing.',
        });
        await fetchDbStatus();
      } else {
        setStatusMessage({
          type: 'error',
          title: 'Wipe Failed',
          details: data.error || data.message || 'Unknown error occurred.',
        });
      }
    } catch (error: any) {
      setStatusMessage({
        type: 'error',
        title: 'Error',
        details: error.message || String(error),
      });
    } finally {
      setIsLoading(false);
      setActionType(null);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-6">
      {/* Live DB Stats Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200/80 dark:border-zinc-800 text-xs">
        <div className="flex items-center gap-2 font-mono text-zinc-600 dark:text-zinc-400">
          <Server className="w-3.5 h-3.5 text-emerald-500" />
          <span>MySQL:</span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-200">127.0.0.1:3306</span>
        </div>
        <div className="flex items-center gap-4 text-zinc-600 dark:text-zinc-400">
          <div>
            Leads in DB:{' '}
            <span className="font-bold text-zinc-900 dark:text-white">
              {dbStatus ? dbStatus.counts.businesses : '...'}
            </span>
          </div>
          <div>
            Runs:{' '}
            <span className="font-bold text-zinc-900 dark:text-white">
              {dbStatus ? dbStatus.counts.pipelineRuns : '...'}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Button 1: Migrate & Seed Latest Data */}
        <button
          onClick={handleMigrateAndSeed}
          disabled={isLoading}
          className="group relative inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-bold text-white uppercase tracking-wider transition-all duration-300 ease-out bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 rounded-xl shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden cursor-pointer"
        >
          <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out" />
          {isLoading && actionType === 'seed' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span className="relative z-10">
            {isLoading && actionType === 'seed' ? 'Migrating & Seeding...' : 'Migrate & Seed Latest Data'}
          </span>
        </button>

        {/* Button 2: Wipe to 0 Leads for Testing */}
        <button
          onClick={handleEmptyDatabase}
          disabled={isLoading}
          className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:text-rose-600 dark:hover:text-rose-400 uppercase tracking-wider transition-all duration-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-rose-500/40 rounded-xl shadow-sm hover:shadow-rose-500/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading && actionType === 'empty' ? (
            <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
          ) : (
            <Trash2 className="w-4 h-4 text-rose-500 group-hover:scale-110 transition-transform" />
          )}
          <span>{isLoading && actionType === 'empty' ? 'Wiping DB...' : 'Wipe to 0 Leads (Test Mode)'}</span>
        </button>
      </div>

      {/* Feedback Alert */}
      {statusMessage.title && (
        <div
          className={`p-4 rounded-xl text-left border transition-all animate-in fade-in duration-300 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : statusMessage.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-300'
              : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-800 dark:text-indigo-300'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
            ) : (
              <Loader2 className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0 animate-spin" />
            )}
            <div className="space-y-1">
              <div className="text-xs font-bold">{statusMessage.title}</div>
              {statusMessage.details && (
                <div className="text-[11px] opacity-90 leading-relaxed font-mono">
                  {statusMessage.details}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
