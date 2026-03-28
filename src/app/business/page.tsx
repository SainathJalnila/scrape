'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { BusinessTable } from '@/components/dashboard/business-table';

export default function BusinessListingPage() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-1000">
        <div className="space-y-8">
          <div className="space-y-2">
            <div className="text-3xl md:text-5xl font-bold text-zinc-950 dark:text-white italic tracking-tighter uppercase leading-none">
              Intelligence Matrix
            </div>
            <p className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Harvested entities & geospatial node repository
            </p>
          </div>

          <div className="relative z-10">
            <BusinessTable />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

