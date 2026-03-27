'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NovaBackground } from '@/components/ui/nova-background';
import { ScraperSection } from '@/components/dashboard/scraper-section';

export default function ExtractorsPage() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-1000 min-h-screen">
        {/* <NovaBackground /> */}


        <div className="relative z-10 p-4  space-y-12">
          <div>
            <ScraperSection />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
