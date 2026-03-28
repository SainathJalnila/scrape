import { Metadata } from 'next';
import { Target, ArrowRight } from 'lucide-react';
import { PipelineBoard } from '@/components/dashboard/pipeline-board';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

export const metadata: Metadata = {
  title: 'Lead Pipeline | Extractly',
  description: 'Manage and track converted leads through the operational pipeline.',
};

export default function PipelinePage() {
  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] p-4 md:p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Header section */}
      <div className="flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-2 text-zinc-500 mb-2">
          <Target className="h-4 w-4" />
          <span className="text-[10px] font-black uppercase tracking-widest">Command Center / Pipeline Operations</span>
        </div>
        
        <h1 className="text-4xl md:text-5xl font-black text-foreground italic uppercase tracking-tighter leading-none inline-flex items-center gap-4">
          Lead Pipeline
        </h1>
        <p className="text-zinc-500 max-w-2xl font-medium mt-1">
          Monitor active deployments across all conversion stages. Interact directly with targets via the strategic action matrix.
        </p>
      </div>

      <div className="flex-1 overflow-hidden premium-card bg-zinc-50 dark:bg-zinc-950 p-6 md:p-8 border-t-4 border-t-amber-500">
        <PipelineBoard />
      </div>
    </div>
    </DashboardLayout>
  );
}
