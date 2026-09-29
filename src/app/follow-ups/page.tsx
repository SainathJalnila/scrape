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
  FileText,
  CheckCircle2,
  XCircle,
  HelpCircle
} from "lucide-react";
import Link from "next/link";
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { cn } from "@/lib/utils";
import { BusinessContactActions } from "@/components/dashboard/business-actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScreenHeader, EmptyState } from '@/components/explainable';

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
      <div className="flex flex-col h-[calc(100vh-4rem)] p-4 md:p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        {/* Screen Header */}
        <ScreenHeader
          title="Scheduled Lead Follow-ups & Touchpoints"
          subtitle="Active leads awaiting replies or scheduled for touchpoints. When a lead replies, all future automated follow-ups are automatically cancelled."
          badge="Automated Sequence"
          statsSummary={{
            label: "Pending Follow-ups",
            value: leads.length,
            sublabel: "Awaiting response",
          }}
          primaryAction={{
            label: "Open Message Room",
            href: "/messages",
            icon: <MessageSquare className="h-4 w-4" />,
          }}
          howItWorks={{
            whatIsThis: "The follow-up queue tracking leads who received an outreach message but have not yet replied within the configured response window.",
            whyImportant: "Over 60% of customer responses come from follow-ups. Automated sequences ensure no prospect is forgotten while respecting reply cancellation rules.",
            steps: [
              {
                step: 1,
                title: "Initial Outreach Delivered",
                description: "Lead receives the first personalized WhatsApp pitch.",
              },
              {
                step: 2,
                title: "Waiting Period (Delay Window)",
                description: "System waits (e.g. 24 hours) during active business hours for a customer response.",
              },
              {
                step: 3,
                title: "Follow-up Scheduled & Sent",
                description: "If no reply arrives, a gentle reminder is automatically queued and delivered.",
              },
              {
                step: 4,
                title: "Automatic Cancellation on Reply",
                description: "The instant the lead sends any reply, all pending automated follow-ups are cancelled immediately.",
              },
            ],
            whatToDoNext: "Review pending touchpoints below, open direct conversations in Message Room, or log manual calls.",
          }}
        />

        {/* Informational Guidance Banner */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Calendar className="h-4 w-4" />
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
              <strong className="text-zinc-800 dark:text-zinc-200">Rule Assurance: </strong>
              Follow-ups only execute during active business hours (9:00 AM – 6:00 PM IST) and are permanently cancelled if a lead replies or opts out.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto custom-scrollbar pb-10 space-y-4">
          {loading ? (
             <div className="flex-1 flex flex-col items-center justify-center p-20 gap-4 text-zinc-500">
               <Loader2 className="h-8 w-8 animate-spin text-primary" />
               <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Loading scheduled follow-ups...</span>
             </div>
          ) : leads.length > 0 ? (
            <div className="space-y-3">
              {leads.map((lead) => {
                const priorityWeight = lead.priority === 'HIGH' ? 'urgent' : lead.priority === 'MEDIUM' ? 'medium' : 'low';
                const lastAction = lead.timelines && lead.timelines.length > 0 ? lead.timelines[0] : null;

                return (
                  <div key={lead.id} className="p-4 md:p-6 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-6 group hover:border-primary/40 transition-all duration-200 shadow-sm">
                    
                    {/* Left: Icon & Meta */}
                    <div className="flex items-center gap-4 md:gap-5 w-full md:w-auto">
                      <div className="shrink-0 h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                        {getIcon(lastAction?.type || 'UNKNOWN')}
                      </div>
                      
                      <div className="space-y-1">
                        <Link href={`/business/${lead.slug}`} className="text-base font-bold text-zinc-900 dark:text-zinc-50 hover:text-primary transition-colors block">
                          {lead.name}
                        </Link>
                        
                        <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
                           <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                             {lead.category || 'General Business'}
                           </span>
                           <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                           <span className={cn(
                              "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md",
                              priorityWeight === 'urgent' ? 'text-red-700 bg-red-500/10 border border-red-500/20' :
                              priorityWeight === 'medium' ? 'text-amber-700 bg-amber-500/10 border border-amber-500/20' :
                              'text-blue-700 bg-blue-500/10 border border-blue-500/20'
                           )}>
                             {lead.priority || 'LOW'} PRIORITY
                           </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Middle: Followup Intel & Business Explanation */}
                    <div className="flex-1 w-full md:w-auto md:px-6 space-y-1.5">
                       {lastAction?.nextFollowUp ? (
                         <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 max-w-sm space-y-1">
                            <div className="flex items-center gap-2">
                              <CalendarDays className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span className="uppercase text-[10px] font-bold tracking-wider text-primary">Scheduled Touchpoint</span>
                            </div>
                            <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                               {formatDistanceToNow(new Date(lastAction.nextFollowUp), { addSuffix: true })}
                            </div>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight">
                              Reason: Configured sequence after initial outreach awaiting response.
                            </p>
                         </div>
                       ) : (
                         <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-w-sm space-y-1">
                            <div className="flex items-center gap-2">
                              <Clock className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400 shrink-0" />
                              <span className="uppercase text-[10px] font-bold tracking-wider text-zinc-600 dark:text-zinc-400">Awaiting Response</span>
                            </div>
                            <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                               Outreach Sent · Waiting for Reply
                            </div>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight">
                              System will schedule next touchpoint if no reply within 24 hours.
                            </p>
                         </div>
                       )}
                    </div>

                    {/* Right: Actions */}
                    <div className="w-full md:w-auto shrink-0 border-t border-zinc-100 dark:border-zinc-900 md:border-t-0 pt-3 md:pt-0 flex items-center gap-2">
                       <Link
                          href={`/messages?phone=${lead.phone}&name=${encodeURIComponent(lead.name)}&bizId=${lead.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 transition-colors shadow-sm"
                       >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Open Chat</span>
                       </Link>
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
            <EmptyState
              title="No Pending Follow-ups"
              description="All contacted leads have either responded or are still within their initial waiting period."
              reason="When leads do not reply to initial outreach within 24 hours, the system will automatically place them here."
              primaryAction={{
                label: "Review Qualified Leads",
                href: "/lead-targeting?filter=qualified",
              }}
              secondaryAction={{
                label: "Open Message Room",
                href: "/messages",
              }}
            />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
