'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DailyPipelineDashboard } from '@/components/dashboard/daily-pipeline-dashboard';

export default function DailyPipelinePage() {
  return (
    <DashboardLayout>
      <div className="p-6 max-w-7xl mx-auto">
        <DailyPipelineDashboard />
      </div>
    </DashboardLayout>
  );
}
