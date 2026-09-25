'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DashboardFunnelOverview } from '@/components/dashboard/dashboard-funnel-overview';
import { AnalyticsView } from '@/components/dashboard/analytics-view';
import { InteractionsReport } from '@/components/dashboard/interactions-report';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, BarChart3 } from 'lucide-react';

export default function Home() {
  const [showExtendedTelemetry, setShowExtendedTelemetry] = useState(false);

  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-700 space-y-10 pb-12">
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
    </DashboardLayout>
  );
}

