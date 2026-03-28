'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  Clock, 
  Phone, 
  MessageSquare, 
  Plus, 
  Loader2, 
  Calendar,
  Activity,
  Mail,
  MapPinned,
  FileText,
  History,
  TrendingUp,
  BrainCircuit,
  Zap,
  Edit2,
  Trash2,
  MoreVertical
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Modal } from '@/components/ui/modal';
import { Label } from '@/components/ui/label';

interface TimelineEvent {
  id: number;
  type: string;
  content: string | null;
  source: string | null;
  nextFollowUp: string | null;
  createdAt: string;
}

interface TimelineProps {
  businessId: number;
}

export function BusinessTimeline({ businessId }: TimelineProps) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    type: 'CALL',
    content: '',
    nextFollowUp: ''
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/timeline?businessId=${businessId}`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setEvents(data);
    } catch (e) {
      console.error('Fetch events failed:', e);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    const handleUpdate = () => fetchEvents();
    window.addEventListener('timeline-updated', handleUpdate);
    return () => window.removeEventListener('timeline-updated', handleUpdate);
  }, [fetchEvents]);

  const saveEvent = async () => {
    if (!formData.content.trim()) return;
    setSubmitting(true);
    try {
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch('/api/timeline', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          businessId,
          type: formData.type,
          content: formData.content,
          source: 'SYSTEM',
          nextFollowUp: formData.nextFollowUp || null
        }),
      });
      if (res.ok) {
        setFormData({ type: 'CALL', content: '', nextFollowUp: '' });
        setEditingId(null);
        setIsModalOpen(false);
        fetchEvents();
        window.dispatchEvent(new CustomEvent('timeline-updated'));
      }
    } catch (e) {
      console.error('Save event failed:', e);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteEvent = async (id: number) => {
    if (!confirm('Are you sure you want to permanentely erase this intelligence data?')) return;
    try {
      const res = await fetch(`/api/timeline?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchEvents();
        window.dispatchEvent(new CustomEvent('timeline-updated'));
      }
    } catch (e) {
      console.error('Delete event failed:', e);
    }
  };

  const startEdit = (event: TimelineEvent) => {
    setEditingId(event.id);
    setFormData({
      type: event.type,
      content: event.content || '',
      nextFollowUp: event.nextFollowUp ? format(new Date(event.nextFollowUp), 'yyyy-MM-dd') : ''
    });
    setIsModalOpen(true);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'CALL': return <Phone className="h-4 w-4" />;
      case 'WHATSAPP': return <MessageSquare className="h-4 w-4" />;
      case 'EMAIL': return <Mail className="h-4 w-4" />;
      case 'SITE_VISIT': return <MapPinned className="h-4 w-4" />;
      case 'NOTE': return <FileText className="h-4 w-4" />;
      case 'CUSTOM': return <Activity className="h-4 w-4" />;
      case 'LEAD_CONVERSION': return <Zap className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const getColorClass = (type: string | null) => {
    switch (type) {
      case 'CALL': return "bg-blue-500 text-blue-50 dark:bg-blue-900/40 dark:text-blue-300 ring-2 ring-blue-500/20";
      case 'WHATSAPP': return "bg-emerald-500 text-emerald-50 dark:bg-emerald-900/40 dark:text-emerald-300 ring-2 ring-emerald-500/20";
      case 'EMAIL': return "bg-amber-500 text-amber-50 dark:bg-amber-900/40 dark:text-amber-300 ring-2 ring-amber-500/20";
      case 'SITE_VISIT': return "bg-violet-500 text-violet-50 dark:bg-violet-900/40 dark:text-violet-300 ring-2 ring-violet-500/20";
      case 'NOTE': return "bg-rose-500 text-rose-50 dark:bg-rose-900/40 dark:text-rose-300 ring-2 ring-rose-500/20";
      case 'CUSTOM': return "bg-indigo-500 text-indigo-50 dark:bg-indigo-900/40 dark:text-indigo-300 ring-2 ring-indigo-500/20";
      case 'LEAD_CONVERSION': return "bg-amber-400 text-zinc-950 dark:bg-amber-500/40 dark:text-amber-300 ring-2 ring-amber-400/20 shadow-[0_0_20px_rgba(251,191,36,0.2)]";
      default: return "bg-zinc-500 text-zinc-50 dark:bg-zinc-800 dark:text-zinc-300 ring-2 ring-zinc-500/20";
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <History className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-600">Total Interactions</p>
              <h3 className="text-xl font-bold text-foreground">{events.length}</h3>
            </div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-600">Engagement Score</p>
              <h3 className="text-xl font-bold text-foreground">{Math.min(100, Math.round(events.length * 12.5))}%</h3>
            </div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-600">Lead Status</p>
              <h3 className="text-xl font-bold text-foreground">{events.length > 5 ? 'HOT' : events.length > 2 ? 'WARM' : 'COLD'}</h3>
            </div>
          </div>
        </div>
      </div>

      <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800 shadow-2xl relative bg-white dark:bg-zinc-950 group">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-indigo-500 to-primary animate-gradient-x" />
        <CardHeader className="p-8 pb-4 border-0">
          <div className="flex flex-col sm:flex-row xl:flex-col 2xl:flex-row justify-between items-start sm:items-center xl:items-start 2xl:items-center gap-6">
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <div className="absolute -inset-3 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all duration-700" />
                <div className="relative h-14 w-14 rounded-2xl bg-zinc-950 dark:bg-white flex items-center justify-center shadow-2xl skew-x-1">
                  <Clock className="h-7 w-7 text-white dark:text-zinc-950 animate-pulse" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="relative h-2 w-2">
                    <div className="absolute inset-0 rounded-full bg-emerald-500 animate-ping" />
                    <div className="relative h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-[0.3em] italic">Active Intelligence Stream</span>
                </div>
                <CardTitle className="text-xl md:text-2xl font-bold text-foreground uppercase tracking-tighter italic flex items-center gap-2 truncate">
                  History Repository
                </CardTitle>
                <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.2em] mt-1 truncate">Tactical lifecycle logging // v2.4.0</CardDescription>
              </div>
            </div>
            <Button 
              onClick={() => setIsModalOpen(true)}
              className="h-12 px-6 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold text-[11px] uppercase tracking-widest flex items-center gap-3 shadow-2xl active:scale-95 transition-all hover:bg-primary dark:hover:bg-primary-foreground group shrink-0 border-2 border-transparent hover:border-zinc-950 dark:hover:border-white"
            >
              <Plus className="h-5 w-5 group-hover:rotate-180 transition-transform duration-500" />
              <span>Capture <span className="hidden sm:inline md:hidden 2xl:inline">Interaction</span></span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 relative">
          <div className="space-y-6">
            {loading ? (
               <div className="py-24 flex flex-col items-center justify-center gap-6">
                  <div className="relative">
                    <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full" />
                    <Loader2 className="h-12 w-12 animate-spin text-primary relative" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 dark:text-zinc-600 italic">Syncing asset history...</span>
               </div>
            ) : events.length === 0 ? (
              <div className="py-24 flex flex-col items-center justify-center gap-4 text-center">
                  <div className="p-6 rounded-full bg-zinc-50 dark:bg-zinc-900 border-2 border-dashed border-zinc-200 dark:border-zinc-800">
                    <Zap className="h-10 w-10 text-zinc-300 dark:text-zinc-700" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-foreground uppercase tracking-tight">Zero Activity Detected</h4>
                    <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest max-w-[200px] leading-relaxed">Intelligence gathering status: INACTIVE. Initiate first contact to begin feed.</p>
                  </div>
              </div>
            ) : (
              <div className="relative space-y-8">
                <div className="absolute left-[24px] top-8 bottom-8 w-[1px] bg-gradient-to-b from-primary via-zinc-200 to-zinc-200 dark:from-primary dark:via-zinc-800 dark:to-zinc-800 opacity-50" />
                
                {events.map((event, idx) => (
                  <div key={event.id} className="relative pl-16 flex flex-col gap-3 group transition-all duration-300">
                    <div className={cn(
                      "absolute left-0 top-0.5 h-12 w-12 rounded-2xl flex items-center justify-center shadow-xl transition-all duration-500 group-hover:scale-110 group-hover:-rotate-3 z-10 border-2 border-white dark:border-zinc-950",
                      getColorClass(event.type)
                    )}>
                      {getIcon(event.type)}
                    </div>
                    
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center pr-2">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-foreground uppercase tracking-[0.15em] italic">{event.type}</span>
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[8px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest">{event.source}</span>
                        </div>
                        <time className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest font-mono">
                          {format(new Date(event.createdAt), 'MMM dd // HH:mm')}
                        </time>
                      </div>
                      
                      <div className="p-5 rounded-[2rem] bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-900 shadow-sm group-hover:shadow-md group-hover:border-primary/20 transition-all duration-300 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-10 transition-opacity">
                           {getIcon(event.type)}
                        </div>
                        <div className="flex justify-between items-start gap-4 pr-2">
                           <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 leading-relaxed italic relative z-10 flex-1">
                             " {event.content} "
                           </p>
                           <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity translate-x-2 group-hover:translate-x-0 transition-transform">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 rounded-lg text-zinc-400 hover:text-primary hover:bg-primary/10"
                                onClick={() => startEdit(event)}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                                onClick={() => deleteEvent(event.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                           </div>
                        </div>
                        
                        {event.nextFollowUp && (
                          <div className="flex items-center gap-4 mt-5 pt-5 border-t border-zinc-200/50 dark:border-zinc-800/50">
                            <div className="relative">
                              <div className="absolute -inset-1 bg-rose-500 blur opacity-20" />
                              <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500 text-white">
                                <Calendar className="h-4 w-4" />
                              </div>
                            </div>
                            <div className="space-y-0.5">
                               <p className="text-[8px] font-bold text-rose-500/60 uppercase tracking-widest">Next Engagement</p>
                               <span className="text-[10px] font-bold uppercase tracking-widest text-rose-500">{format(new Date(event.nextFollowUp), 'PPPP')}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
        
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => {
            setIsModalOpen(false);
            setEditingId(null);
            setFormData({ type: 'CALL', content: '', nextFollowUp: '' });
          }} 
          title={editingId ? "Recalibrate Intelligence" : "Tactical Intelligence Log"}
        >
          <div className="space-y-8 py-4">
            <div className="space-y-4">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary italic">{editingId ? 'Modify Protocol' : 'Operational Method'}</Label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'CALL', label: 'Call', icon: Phone },
                  { id: 'WHATSAPP', label: 'WhatsApp', icon: MessageSquare },
                  { id: 'EMAIL', label: 'Email', icon: Mail },
                  { id: 'SITE_VISIT', label: 'Site Visit', icon: MapPinned },
                  { id: 'NOTE', label: 'Note', icon: FileText },
                  { id: 'CUSTOM', label: 'Protocol', icon: Activity },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setFormData({ ...formData, type: t.id })}
                    className={cn(
                      "group flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300 active:scale-95",
                      formData.type === t.id 
                        ? "border-primary bg-primary/5 text-primary ring-4 ring-primary/10" 
                        : "border-zinc-100 dark:border-zinc-900 bg-zinc-50/50 dark:bg-zinc-900/50 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:border-zinc-200 dark:hover:border-zinc-800"
                    )}
                  >
                    <t.icon className={cn("h-6 w-6 transition-transform group-hover:scale-110", formData.type === t.id ? "animate-pulse" : "")} />
                    <span className="text-[9px] font-black uppercase tracking-widest">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary italic">Intelligence Summary</Label>
              <div className="relative group">
                <textarea
                  placeholder="Record tactical details, insights, and outcomes..."
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full min-h-[140px] p-5 bg-zinc-50/50 dark:bg-zinc-900/50 border-2 border-zinc-100 dark:border-zinc-900 rounded-3xl text-sm font-medium focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all placeholder:text-zinc-500 italic"
                />
              </div>
            </div>

            <div className="space-y-4">
              <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-primary italic">Next Tactical Maneuver</Label>
              <div className="relative">
                <Input
                  type="date"
                  value={formData.nextFollowUp}
                  onChange={(e) => setFormData({ ...formData, nextFollowUp: e.target.value })}
                  className="h-14 border-2 border-zinc-100 dark:border-zinc-900 bg-zinc-50/50 dark:bg-zinc-900/50 rounded-2xl pl-12 text-sm font-black uppercase tracking-widest"
                />
                <Calendar className="absolute left-4 top-4.5 h-5 w-5 text-zinc-400 pointer-events-none" />
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <Button 
                variant="outline" 
                onClick={() => {
                    setIsModalOpen(false);
                    setEditingId(null);
                    setFormData({ type: 'CALL', content: '', nextFollowUp: '' });
                }}
                className="flex-1 h-14 rounded-2xl font-bold uppercase tracking-widest text-[10px] border-2 border-zinc-100 dark:border-zinc-900"
              >
                Abort
              </Button>
              <Button 
                onClick={saveEvent}
                disabled={submitting || !formData.content.trim()}
                className="flex-2 h-14 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold uppercase tracking-widest text-[11px] flex items-center justify-center gap-3 shadow-2xl active:scale-95 group transition-all disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Activity className="h-4 w-4 group-hover:animate-bounce" />}
                {editingId ? 'Update Intelligence' : 'Log Protocol'}
              </Button>
            </div>
          </div>
        </Modal>
      </Card>
    </div>
  );
}
