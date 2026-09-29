'use client';

import { Target, ArrowRight, MessageSquare, CheckCircle2 } from 'lucide-react';
import { PipelineBoard } from '@/components/dashboard/pipeline-board';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ScreenHeader } from '@/components/explainable';

export default function PipelinePage() {
  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] p-4 md:p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        {/* Screen Header in Plain Business Language */}
        <ScreenHeader
          title="Lead Pipeline & Sales Stages"
          subtitle="Visual sales pipeline tracking prospect businesses through each stage of conversion: from Initial Contact to Proposal, Negotiation, and Closed Customer."
          badge="Conversion Kanban"
          primaryAction={{
            label: "Open Message Room",
            href: "/messages",
            icon: <MessageSquare className="h-4 w-4" />,
          }}
          secondaryAction={{
            label: "Review Qualified Leads",
            href: "/lead-targeting?filter=qualified",
          }}
          howItWorks={{
            whatIsThis: "A visual Kanban board organizing interested leads by their sales stage: New, Contacted, In Discussion, Proposal Sent, and Won.",
            whyImportant: "Gives sales teams clear visibility into deal value, expected close timelines, and prevents high-intent leads from stalling.",
            steps: [
              {
                step: 1,
                title: "Inbound Engagement",
                description: "Leads that reply to WhatsApp outreach or express interest automatically land in the pipeline.",
              },
              {
                step: 2,
                title: "Discovery & Qualification",
                description: "Sales representatives conduct calls and assess business requirements.",
              },
              {
                step: 3,
                title: "Proposal & Negotiation",
                description: "Custom quotes and service contracts are presented and negotiated.",
              },
              {
                step: 4,
                title: "Closed Won / Lost",
                description: "Deals close into active recurring revenue or are marked lost with clear reasons for future retraining.",
              },
            ],
            whatToDoNext: "Drag lead cards between stages as conversations advance, or click any card to inspect full activity timeline.",
          }}
        />

        <div className="flex-1 overflow-hidden premium-card bg-zinc-50 dark:bg-zinc-950 p-4 md:p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <PipelineBoard />
        </div>
      </div>
    </DashboardLayout>
  );
}
