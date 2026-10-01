'use client';

import '@/app/autosender/autosender.css';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DailyPipelineControlCenter } from '@/components/dashboard/daily-pipeline-control-center';

export default function DailyPipelineConfigurationPage() {
  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-7xl mx-auto">
        <DailyPipelineControlCenter initialTab="targeting" />
      </div>
    </DashboardLayout>
  );
}
