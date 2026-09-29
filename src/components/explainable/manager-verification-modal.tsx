'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Search,
  Filter,
  Eye,
  FileText
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface VerificationRecord {
  id: string | number;
  title: string;
  subtitle?: string;
  metricGroup: string;
  reason: string;
  criteriaStatus: 'MATCHED' | 'UNMATCHED' | 'PARTIAL';
  evidenceSource: string;
  evidenceSnippet: string;
  confidenceScore?: number;
  evaluatedAt: string;
  actionRequired: string;
  drillDownHref?: string;
}

export interface ManagerVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  metricTitle: string;
  totalRecordsCount: number;
  records: VerificationRecord[];
}

export function ManagerVerificationModal({
  isOpen,
  onClose,
  metricTitle,
  totalRecordsCount,
  records,
}: ManagerVerificationModalProps) {
  const [search, setSearch] = useState('');
  const [filterCriteria, setFilterCriteria] = useState<'ALL' | 'MATCHED' | 'PARTIAL'>('ALL');
  const [selectedRecord, setSelectedRecord] = useState<VerificationRecord | null>(records[0] || null);

  const filtered = records.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.reason.toLowerCase().includes(search.toLowerCase());
    const matchesCriteria =
      filterCriteria === 'ALL' || r.criteriaStatus === filterCriteria;
    return matchesSearch && matchesCriteria;
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Manager Verification Audit: ${metricTitle}`}
    >
      <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300 max-h-[82vh] overflow-y-auto pr-1">
        {/* Verification Overview Banner */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Manager Verification Flow
            </span>
            <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 tabular-nums">
              Total Audited: {totalRecordsCount} records
            </span>
          </div>
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Trace from high-level metric aggregate → individual records → decision reason → evaluated criteria → source evidence → final action.
          </p>
        </div>

        {/* Filter / Search Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative w-full sm:flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" />
            <input
              type="text"
              placeholder="Search by company name, reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-1 self-start sm:self-auto">
            {(['ALL', 'MATCHED', 'PARTIAL'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterCriteria(tab)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                  filterCriteria === tab
                    ? "bg-primary text-primary-foreground"
                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Inspector: List on left, Full Audit Trail on right */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
          {/* List */}
          <div className="md:col-span-5 space-y-2 max-h-80 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                No records matching search.
              </div>
            ) : (
              filtered.map((rec) => {
                const isSelected = selectedRecord?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedRecord(rec)}
                    className={cn(
                      "p-3 rounded-xl border text-left cursor-pointer transition-all",
                      isSelected
                        ? "bg-primary/10 border-primary shadow-sm"
                        : "bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <h4 className="font-bold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                        {rec.title}
                      </h4>
                      <span
                        className={cn(
                          "text-[9px] font-bold px-1.5 py-0.2 rounded uppercase",
                          rec.criteriaStatus === 'MATCHED'
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                        )}
                      >
                        {rec.criteriaStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1">
                      {rec.reason}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* Detailed Audit Inspector */}
          <div className="md:col-span-7 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
            {selectedRecord ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200/60 dark:border-zinc-800 pb-2">
                  <div>
                    <h3 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100">
                      {selectedRecord.title}
                    </h3>
                    {selectedRecord.subtitle && (
                      <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        {selectedRecord.subtitle}
                      </span>
                    )}
                  </div>
                  {selectedRecord.confidenceScore !== undefined && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 tabular-nums">
                      Confidence: {selectedRecord.confidenceScore}%
                    </span>
                  )}
                </div>

                {/* 1. Reason */}
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                    1. Why Included in Metric
                  </span>
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {selectedRecord.reason}
                  </p>
                </div>

                {/* 2. Evaluated Criteria */}
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                    2. Evaluated Criteria Status
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      ✓ Criteria Verification: {selectedRecord.criteriaStatus}
                    </span>
                    <span className="text-[10px] text-zinc-600 dark:text-zinc-400">
                      (Checked on {selectedRecord.evaluatedAt})
                    </span>
                  </div>
                </div>

                {/* 3. Source Evidence */}
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 block">
                    3. Verification Source Evidence
                  </span>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 font-mono bg-white dark:bg-zinc-950 p-2 rounded-lg border border-zinc-200/60 dark:border-zinc-800 break-words">
                    [{selectedRecord.evidenceSource}] {selectedRecord.evidenceSnippet}
                  </p>
                </div>

                {/* 4. Action */}
                <div className="space-y-1 pt-1 border-t border-zinc-200/60 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                    4. Operational Action
                  </span>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">
                    {selectedRecord.actionRequired}
                  </p>
                  {selectedRecord.drillDownHref && (
                    <div className="pt-1">
                      <a
                        href={selectedRecord.drillDownHref}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                      >
                        <span>Open Complete Record</span>
                        <ArrowRight className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-zinc-600 dark:text-zinc-400">
                Select a record on the left to verify its criteria and evidence trail.
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold rounded-xl"
          >
            Close Audit View
          </Button>
        </div>
      </div>
    </Modal>
  );
}
