"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Phone, MessageSquare, ExternalLink, Activity, ArrowRight, Zap, Target, History } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BusinessContactActions } from "@/components/dashboard/business-actions";

interface Lead {
  id: number;
  slug: string;
  name: string;
  phone: string | null;
  status: string;
  leadStatus: string | null;
  leadValue: number | null;
  priority: string | null;
  leadConvertedAt: string | null;
}

const PIPELINE_STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];

export function PipelineBoard() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = async () => {
    try {
      const res = await fetch('/api/businesses?status=LEAD&limit=1000');
      const data = await res.json();
      setLeads(data.businesses || []);
    } catch (e) {
      console.error('Failed to fetch leads pipeline', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
    
    // Listen for local updates so we don't need to refresh
    const handleLeadUpdate = () => {
        fetchLeads();
    };
    window.addEventListener('lead-updated', handleLeadUpdate);
    return () => window.removeEventListener('lead-updated', handleLeadUpdate);
  }, []);

  const getLeadsByStage = (stage: string) => {
    return leads.filter(l => (l.leadStatus || 'NEW') === stage);
  };

  const calculateStageValue = (stage: string) => {
    return getLeadsByStage(stage).reduce((acc, lead) => acc + (lead.leadValue || 0), 0);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-4">
            <Activity className="h-8 w-8 text-primary animate-pulse" />
            <h3 className="font-bold text-sm text-zinc-500 uppercase tracking-widest">Loading Pipeline...</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex gap-6 overflow-x-auto pb-8 snap-x">
      {PIPELINE_STAGES.map((stage) => {
        const stageLeads = getLeadsByStage(stage);
        const stageValue = calculateStageValue(stage);

        return (
          <div key={stage} className="flex-none w-[350px] flex flex-col gap-4 snap-center">
            {/* Stage Header */}
            <div className="sticky top-0 z-10 p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="font-black uppercase tracking-widest text-xs flex items-center gap-2">
                  <Target className="h-3 w-3 text-amber-500" />
                  {stage}
                </h3>
                <span className="bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[10px] font-bold px-2 py-1 rounded-full">
                  {stageLeads.length}
                </span>
              </div>
              <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-500">
                 ${stageValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            {/* Stage Column (Horizontal Scroll) */}
            <div className="flex-1 overflow-hidden">
              <div className="h-full overflow-x-auto overflow-y-hidden space-x-4 pr-2 pb-10 custom-scrollbar">
                <div className="flex h-full gap-4" style={{ width: 'fit-content', minWidth: '100%' }}>
                  {stageLeads.map((lead) => (
                    <div key={lead.id} className="premium-card p-5 space-y-4 cursor-pointer hover:border-amber-500/50 transition-all group bg-white dark:bg-zinc-950 w-[300px] flex-shrink-0">
                       <div className="flex items-start justify-between gap-2">
                         <Link href={`/business/${lead.slug}`} className="flex-1 group-hover:text-amber-500 transition-colors">
                            <h4 className="font-bold text-sm leading-tight line-clamp-2">{lead.name}</h4>
                         </Link>
                         <div className={cn(
                            "text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-md shrink-0",
                            lead.priority === 'HIGH' ? "bg-red-500/10 text-red-500" :
                            lead.priority === 'MEDIUM' ? "bg-amber-500/10 text-amber-500" :
                            "bg-blue-500/10 text-blue-500"
                         )}>
                            {lead.priority || 'LOW'}
                         </div>
                       </div>

                       <div className="flex flex-col gap-1">
                         <div className="text-xs font-mono font-bold text-zinc-500">
                            ${(lead.leadValue || 0).toLocaleString()}
                         </div>
                         <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                           <History className="h-3 w-3" />
                           Converted {lead.leadConvertedAt ? formatDistanceToNow(new Date(lead.leadConvertedAt), { addSuffix: true }) : 'Unknown'}
                         </div>
                       </div>

                       <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900 border-dashed flex gap-2">
                          <BusinessContactActions 
                             businessId={lead.id}
                             businessName={lead.name}
                             phone={lead.phone}
                             isLead={true}
                             leadStatus={lead.leadStatus}
                             leadValue={lead.leadValue}
                             priority={lead.priority}
                             variant="compact"
                          />
                       </div>
                    </div>
                  ))}

                  {stageLeads.length === 0 && (
                    <div className="h-32 rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-800 flex items-center justify-center w-[300px] flex-shrink-0">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">No Targets</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
