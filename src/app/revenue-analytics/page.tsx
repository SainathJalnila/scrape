import { Metadata } from 'next';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { RevenueAnalyticsDashboard } from '@/components/dashboard/revenue-analytics-dashboard';

export const metadata: Metadata = {
  title: 'Revenue & Conversion Analytics | Extractly',
  description: 'Track the complete journey from qualified lead to WhatsApp outreach, opportunities, and realized revenue.',
};

export default function RevenueAnalyticsPage() {
  return (
    <DashboardLayout>
      <div className="p-4 md:p-8 max-w-7xl mx-auto pb-16">
        <RevenueAnalyticsDashboard />
      </div>
    </DashboardLayout>
  );
}
