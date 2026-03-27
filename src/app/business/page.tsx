'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NovaBackground } from '@/components/ui/nova-background';
import { BusinessTable } from '@/components/dashboard/business-table';

export default function BusinessListingPage() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-1000">
        {/* <NovaBackground /> */}
        <BusinessTable />
      </div>
    </DashboardLayout>
  );
}
