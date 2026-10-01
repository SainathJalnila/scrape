'use client';

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { BusinessTable } from '@/components/dashboard/business-table';
import { ScreenHeader } from '@/components/explainable';
import { Users, Filter, Target, MessageSquare } from 'lucide-react';
import Link from 'next/link';

export default function LeadsPage() {
  return (
    <DashboardLayout>
      <div className="relative animate-in fade-in duration-700 space-y-6">
        <ScreenHeader
          title="All Leads"
          subtitle="Comprehensive repository of discovered businesses, enriched intelligence dossiers, and prospect qualification statuses."
          badge="CRM • Directory"
          primaryAction={{
            label: "Review Qualified Leads",
            href: "/leads/qualified",
            icon: <Target className="h-4 w-4" />,
          }}
          secondaryAction={{
            label: "Open Message Room",
            href: "/conversations/inbox",
            icon: <MessageSquare className="h-4 w-4" />,
          }}
          howItWorks={{
            whatIsThis: "The central business matrix containing all scraped and enriched business entities with contact data, audit scores, and sales lifecycle stages.",
            whyImportant: "Gives sales and growth teams unified visibility across all discovered opportunities in your active target markets.",
            steps: [
              {
                step: 1,
                title: "Discovery & Scraping",
                description: "Leads are extracted via Google Maps, Justdial, and configured discovery sources.",
              },
              {
                step: 2,
                title: "Enrichment & Scoring",
                description: "Tech scanner, SEO audits, and AI evaluate business potential and qualification scores.",
              },
              {
                step: 3,
                title: "Outreach & Conversion",
                description: "Targeted WhatsApp campaigns engage decision-makers and move them to customer stage.",
              },
            ],
            whatToDoNext: "Use filters to explore leads by city, category, or status, or click any business to inspect its full dossier.",
          }}
        />

        {/* Quick Lifecycle Filters bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <Link
            href="/leads"
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground shadow-sm flex items-center gap-1.5"
          >
            <Users className="h-3.5 w-3.5" />
            All Leads
          </Link>
          <Link
            href="/leads/qualified"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
          >
            <Target className="h-3.5 w-3.5 text-emerald-500" />
            Qualified Leads
          </Link>
          <Link
            href="/leads/contacted"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
          >
            <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
            Contacted
          </Link>
          <Link
            href="/leads/follow-ups"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
          >
            Follow-ups
          </Link>
          <Link
            href="/leads/customers"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
          >
            Customers
          </Link>
        </div>

        <div className="relative z-10">
          <BusinessTable />
        </div>
      </div>
    </DashboardLayout>
  );
}
