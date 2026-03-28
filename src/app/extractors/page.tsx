'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ScraperSection } from '@/components/dashboard/scraper-section';

export default function ExtractorsPage() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-1000">
        <div className="space-y-8">
          {/* Header Section consistency with Dashboard */}
          <div className="space-y-2">
            <div className="text-3xl md:text-5xl font-bold text-zinc-950 dark:text-white italic tracking-tighter uppercase leading-none">
              Intelligence Nexus
            </div>
            <p className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Extraction protocols & Data Harvester control
            </p>
          </div>

          <div className="relative z-10 space-y-12">
            <ScraperSection />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

