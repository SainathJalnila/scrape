"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { 
  PhoneCall, 
  MapPin, 
  Activity, 
  Target, 
  ArrowRight, 
  MessageSquare,
  AlertCircle,
  Loader2,
  Clock,
  CalendarDays,
  Calendar,
  Phone,
  Mail,
  MapPinned,
  FileText
} from "lucide-react";
import Link from "next/link";
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { cn } from "@/lib/utils";
import { BusinessContactActions } from "@/components/dashboard/business-actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function FollowUpsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFollowUps = async () => {
    try {
      const res = await fetch('/api/follow-ups');
      const data = await res.json();
      setLeads(data || []);
    } catch (e) {
      console.error('Failed to fetch followups', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFollowUps();
    const handleLeadUpdate = () => fetchFollowUps();
    window.addEventListener('lead-updated', handleLeadUpdate);
    return () => window.removeEventListener('lead-updated', handleLeadUpdate);
  }, []);

  const getIcon = (type: string) => {
    switch (type?.toUpperCase()) {
      case 'CALL': return <Phone className="h-4 w-4" />;
      case 'WHATSAPP': return <MessageSquare className="h-4 w-4" />;
      case 'EMAIL': return <Mail className="h-4 w-4" />;
      case 'SITE_VISIT': return <MapPinned className="h-4 w-4" />;
      case 'NOTE': return <FileText className="h-4 w-4" />;
      case 'CUSTOM': return <Activity className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] p-4 md:p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        {/* Header section */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-2 text-zinc-500 mb-2">
            <PhoneCall className="h-4 w-4" />
            <span className="text-[10px] font-black uppercase tracking-widest">Command Center / Pending Follow-ups</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black text-foreground italic uppercase tracking-tighter leading-none inline-flex items-center gap-4">
            Hot Dispatch Queue
          </h1>
          <p className="text-zinc-500 max-w-2xl font-medium mt-1">
            Prioritized operational queue of active leads requiring immediate strategic follow-up. Ranked by engagement neglect and priority matrices.
          </p>
        </div>

        <div className="flex-1 overflow-auto custom-scrollbar pb-10 space-y-4">
          {loading ? (
             <div className="flex-1 flex flex-col items-center justify-center p-20 gap-4 text-zinc-500">
               <Loader2 className="h-8 w-8 animate-spin text-primary" />
               <span className="text-[10px] font-black uppercase tracking-[0.2em] italic">Compiling action queue...</span>
             </div>
          ) : leads.length > 0 ? (
            <div className="space-y-3">
              {leads.map((lead) => {
                const priorityWeight = lead.priority === 'HIGH' ? 'urgent' : lead.priority === 'MEDIUM' ? 'medium' : 'low';
                const lastAction = lead.timelines && lead.timelines.length > 0 ? lead.timelines[0] : null;

                // Emulate the requested list format styling but scaled for the page
                return (
                  <div key={lead.id} className="p-4 md:p-6 rounded-3xl bg-zinc-50 dark:bg-[#080404] border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-6 group hover:border-rose-200 dark:hover:border-rose-900/30 transition-all duration-300 premium-card">
                    
                    {/* Left: Icon & Meta */}
                    <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
                      <div className="shrink-0 h-14 w-14 rounded-2xl bg-rose-50 dark:bg-rose-950/20 text-rose-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                        {getIcon(lastAction?.type || 'UNKNOWN')}
                      </div>
                      
                      <div className="space-y-1">
                        <Link href={`/business/${lead.slug}`} className="text-sm md:text-lg font-black text-foreground uppercase tracking-tight hover:text-rose-500 transition-colors italic block">
                          {lead.name}
                        </Link>
                        
                        <div className="flex flex-wrap items-center gap-3 mt-1">
                           <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                             {lead.category || 'Unknown Sector'}
                           </span>
                           <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                           <span className={cn(
                              "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md",
                              priorityWeight === 'urgent' ? 'text-red-500 bg-red-500/10' :
                              priorityWeight === 'medium' ? 'text-amber-500 bg-amber-500/10' :
                              'text-blue-500 bg-blue-500/10'
                           )}>
                             {lead.priority || 'LOW'} PRIORITY
                           </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Middle: Followup Intel */}
                    <div className="flex-1 w-full md:w-auto md:px-8 space-y-2">
                       {lastAction?.nextFollowUp ? (
                         <div className="flex items-center gap-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 max-w-sm">
                            <CalendarDays className="h-4 w-4 text-rose-500 shrink-0" />
                            <div className="flex flex-col">
                              <span className="uppercase text-[9px] font-black tracking-widest text-rose-500">Scheduled Follow-up</span>
                              <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                 {formatDistanceToNow(new Date(lastAction.nextFollowUp), { addSuffix: true })}
                              </span>
                            </div>
                         </div>
                       ) : (
                         <div className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-w-sm">
                            <Clock className="h-4 w-4 text-zinc-500 shrink-0" />
                            <div className="flex flex-col">
                              <span className="uppercase text-[9px] font-black tracking-widest text-zinc-500">Neglected Target</span>
                              <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400">
                                 Unscheduled
                              </span>
                            </div>
                         </div>
                       )}
                    </div>

                    {/* Right: Actions */}
                    <div className="w-full md:w-auto shrink-0 border-t border-dashed border-zinc-200 dark:border-zinc-800 md:border-t-0 pt-4 md:pt-0">
                       <BusinessContactActions 
                          businessId={lead.id}
                          businessName={lead.name}
                          phone={lead.phone}
                          isLead={lead.status === 'LEAD'}
                          leadStatus={lead.leadStatus}
                          leadValue={lead.leadValue}
                          priority={lead.priority}
                          variant="compact"
                       />
                    </div>
                    
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-64 rounded-3xl border-2 border-dashed border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-4">
                <AlertCircle className="h-10 w-10 text-emerald-500" />
                <span className="text-xs font-black text-emerald-500 uppercase tracking-widest">Zero pending follow-ups. Operations clear.</span>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
