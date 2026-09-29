'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DashboardFunnelOverview } from '@/components/dashboard/dashboard-funnel-overview';
import { RevenueAnalyticsDashboard } from '@/components/dashboard/revenue-analytics-dashboard';
import { AnalyticsView } from '@/components/dashboard/analytics-view';
import { InteractionsReport } from '@/components/dashboard/interactions-report';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, BarChart3, TrendingUp, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'revenue' | 'discovery'>('revenue');
  const [showExtendedTelemetry, setShowExtendedTelemetry] = useState(false);

  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-700 space-y-8 pb-12">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <button
            onClick={() => setActiveTab('revenue')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              activeTab === 'revenue'
                ? 'bg-emerald-500 text-black shadow-md'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900'
            )}
          >
            <TrendingUp className="h-4 w-4" />
            Revenue & Conversion Analytics (P4.7)
          </button>
          <button
            onClick={() => setActiveTab('discovery')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              activeTab === 'discovery'
                ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-md'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900'
            )}
          >
            <Layers className="h-4 w-4" />
            Discovery & Enrichment Funnel
          </button>
        </div>

        {activeTab === 'revenue' ? (
          <RevenueAnalyticsDashboard />
        ) : (
          <div className="space-y-10">
            {/* Core Funnel, KPIs, Active Jobs, Outreach Leads, and System Warnings */}
            <DashboardFunnelOverview />

            {/* Collapsible Extended Analytics Section */}
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                    Extended Telemetry & Geospatial Dossier
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowExtendedTelemetry(!showExtendedTelemetry)}
                  className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-zinc-950 dark:hover:text-white flex items-center gap-1.5"
                >
                  <span>{showExtendedTelemetry ? 'Hide Telemetry' : 'View Deep Telemetry'}</span>
                  {showExtendedTelemetry ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </div>

              {showExtendedTelemetry && (
                <div className="space-y-8 mt-6 animate-in fade-in duration-500">
                  <InteractionsReport />
                  <AnalyticsView />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

