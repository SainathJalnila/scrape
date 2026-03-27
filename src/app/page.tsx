'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NovaBackground } from '@/components/ui/nova-background';
import { AnalyticsView } from '@/components/dashboard/analytics-view';
import { InteractionsReport } from '@/components/dashboard/interactions-report';

export default function Home() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-1000">
        {/* <NovaBackground /> */}

        <div className="space-y-8">
          <div className="space-y-2">
            <div className="text-3xl md:text-5xl font-bold text-zinc-950 dark:text-white italic tracking-tighter uppercase leading-none">
              Command Center
            </div>
            <p className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Intelligence Flow & Geospatial Analytics Matrix
            </p>
          </div>

          <InteractionsReport />
          <AnalyticsView />
        </div>
      </div>
    </DashboardLayout>
  );
}
