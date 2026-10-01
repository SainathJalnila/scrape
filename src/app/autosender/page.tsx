'use client';

import './autosender.css';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DailyPipelineControlCenter } from '@/components/dashboard/daily-pipeline-control-center';

export default function AutoSenderPage() {
  return (
    <DashboardLayout>
      <DailyPipelineControlCenter initialTab="overview" />
    </DashboardLayout>
  );
}
