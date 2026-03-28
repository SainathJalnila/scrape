'use client';

import { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  Activity, 
  Calendar, 
  Loader2, 
  History,
  Phone,
  MessageSquare,
  Mail,
  MapPinned,
  FileText,
  MousePointerClick
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import Link from 'next/link';

export function InteractionsReport() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('7days'); // today, week, month, 7days, 30days

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reporting/interactions?filter=${filter}`);
      const d = await res.json();
      setData(d);
    } catch (e) {
      console.error('Stats fetch failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [filter]);

  const filters = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: '7days', label: 'Last 7 Days' },
    { id: '30days', label: 'Last 30 Days' },
  ];

  const getIcon = (type: string) => {
    switch (type) {
      case 'CALL': return <Phone className="h-3 w-3" />;
      case 'WHATSAPP': return <MessageSquare className="h-3 w-3" />;
      case 'EMAIL': return <Mail className="h-3 w-3" />;
      case 'SITE_VISIT': return <MapPinned className="h-3 w-3" />;
      case 'NOTE': return <FileText className="h-3 w-3" />;
      default: return <Activity className="h-3 w-3" />;
    }
  };

  const chartData = data?.breakdown?.map((b: any) => ({
    name: b.type,
    count: b.count
  })) || [];

  const COLORS = ['#1976d2', '#25D366', '#f59e0b', '#8b5cf6', '#f43f5e', '#64748b'];

  return (
    <Card className="premium-card border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404] transition-all duration-500 hover:shadow-2xl rounded-[2.5rem]">
      <CardHeader className="p-8 pb-4 border-0">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="absolute -inset-2 bg-primary/20 blur-xl rounded-full animate-pulse" />
              <div className="relative p-3 rounded-2xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950">
                <History className="h-6 w-6" />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                 <div className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                 <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary italic">Operational Metrics</span>
              </div>
              <CardTitle className="text-xl md:text-2xl font-black text-foreground uppercase tracking-tight italic">Interaction Intelligence</CardTitle>
              <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">Tactical engagement repository report</CardDescription>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            {filters.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all duration-300 active:scale-95",
                  filter === f.id 
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-lg" 
                    : "text-zinc-500 hover:text-foreground hover:bg-zinc-200 dark:hover:bg-zinc-800"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-8 pt-4">
        {loading ? (
          <div className="h-[400px] flex flex-col items-center justify-center gap-6">
            <div className="relative">
               <div className="absolute inset-0 bg-primary/20 blur-3xl animate-pulse" />
               <Loader2 className="h-12 w-12 animate-spin text-primary relative" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 dark:text-zinc-600 italic">Aggregating protocol stats...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-6 rounded-3xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800/50 shadow-inner group hover:border-primary/20 transition-all duration-300">
                  <p className="text-[9px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mb-1">Total Payload</p>
                  <h3 className="text-4xl font-black text-foreground tracking-tighter italic">{data?.total || 0}</h3>
                  <div className="mt-4 flex items-center gap-2 text-[9px] font-black text-emerald-500 uppercase tracking-widest">
                    <Activity className="h-3 w-3" />
                    Engagements Identified
                  </div>
                </div>
                <div className="p-6 rounded-3xl bg-primary/5 border border-primary/10 shadow-inner group hover:bg-primary/10 transition-all duration-300">
                  <p className="text-[9px] font-black text-primary/60 dark:text-primary/40 uppercase tracking-widest mb-1">Peak Method</p>
                  <h3 className="text-2xl font-black text-primary tracking-tight uppercase italic truncate mt-1">
                    {chartData[0]?.name || 'NULL'}
                  </h3>
                  <div className="mt-4 flex items-center gap-2 text-[9px] font-black text-primary/60 uppercase tracking-widest">
                    <MousePointerClick className="h-3 w-3" />
                    Dominant Protocol
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                   <span className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest flex items-center gap-2">
                     <History className="h-3.5 w-3.5" />
                     Recent Deployments
                   </span>
                </div>
                <div className="space-y-2">
                  {data?.recent?.slice(0, 5).map((r: any) => (
                    <div key={r.id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between group hover:border-zinc-200 dark:hover:border-zinc-700 transition-all duration-300">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 group-hover:scale-110 transition-transform">
                          {getIcon(r.type)}
                        </div>
                        <div className="space-y-0.5">
                          <Link href={`/business/${r.businessSlug}`} className="text-[11px] font-black text-foreground uppercase tracking-tight hover:text-primary transition-colors italic">
                            {r.businessName}
                          </Link>
                          <p className="text-[9px] font-bold text-zinc-500 dark:text-zinc-600 uppercase tracking-widest">{r.type} // {format(new Date(r.createdAt), 'MMM dd')}</p>
                        </div>
                      </div>
                      <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                    </div>
                  ))}
                  {(!data?.recent || data.recent.length === 0) && (
                    <div className="p-8 text-center rounded-2xl border-2 border-dashed border-zinc-100 dark:border-zinc-800">
                      <p className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.2em] italic">No Recent Activity.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Upcoming Follow-ups Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                   <span className="text-[10px] font-black text-rose-500 dark:text-rose-400 uppercase tracking-widest flex items-center gap-2">
                     <Calendar className="h-3.5 w-3.5" />
                     Upcoming Flowing
                   </span>
                </div>
                <div className="space-y-2">
                  {data?.upcoming?.slice(0, 5).map((u: any) => (
                    <div key={u.id} className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/30 border border-rose-100 dark:border-rose-900/10 flex items-center justify-between group hover:border-rose-200 dark:hover:border-rose-900/30 transition-all duration-300">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950/20 text-rose-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                          {getIcon(u.type)}
                        </div>
                        <div className="space-y-0.5">
                          <Link href={`/business/${u.businessSlug}`} className="text-[11px] font-black text-foreground uppercase tracking-tight hover:text-rose-500 transition-colors italic">
                            {u.businessName}
                          </Link>
                          <p className="text-[9px] font-bold text-rose-400 uppercase tracking-widest">
                            Follow-up: {format(new Date(u.nextFollowUp), 'MMM dd')}
                          </p>
                        </div>
                      </div>
                      <div className="px-2 py-1 rounded bg-rose-500 text-[8px] font-black text-white uppercase tracking-tighter animate-pulse">
                        Next
                      </div>
                    </div>
                  ))}
                  {(!data?.upcoming || data.upcoming.length === 0) && (
                    <div className="p-8 text-center rounded-2xl border-2 border-dashed border-rose-100 dark:border-rose-900/10">
                      <p className="text-[10px] font-black text-rose-400/60 uppercase tracking-[0.2em] italic">No Upcoming Protocols.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="h-[400px] p-6 rounded-[2.5rem] bg-zinc-50 dark:bg-zinc-900/50 shadow-inner border border-zinc-100 dark:border-zinc-800/50 relative overflow-hidden">
               <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" opacity={0.1} />
                  <XAxis 
                    dataKey="name" 
                    fontSize={10} 
                    fontWeight="900" 
                    tick={{ fill: '#71717a' }} 
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-45}
                    textAnchor="end"
                  />
                  <YAxis 
                    fontSize={10} 
                    fontWeight="900" 
                    tick={{ fill: '#71717a' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{ 
                      borderRadius: '20px', 
                      border: '1px solid rgba(255,255,255,0.1)', 
                      background: 'rgba(0,0,0,0.9)',
                      backdropFilter: 'blur(10px)',
                      boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
                      fontSize: '10px',
                      fontWeight: '900',
                      textTransform: 'uppercase',
                      color: 'white',
                      padding: '12px 20px'
                    }}
                    itemStyle={{ color: 'white' }}
                  />
                  <Bar dataKey="count" radius={[12, 12, 0, 0]} barSize={40}>
                    {chartData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

