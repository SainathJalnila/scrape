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
  MousePointerClick,
  TrendingUp,
  Globe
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
                 <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary italic">Operational Metrics</span>
              </div>
              <CardTitle className="text-xl md:text-2xl font-bold text-foreground uppercase tracking-tight italic">Interaction Intelligence</CardTitle>
              <CardDescription className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">Tactical engagement repository report</CardDescription>
            </div>
          </div>
          
          <div className="w-full md:w-auto overflow-x-auto pb-4 md:pb-0 scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-max shrink-0">
              {filters.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                    filter === f.id 
                      ? "bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-lg" 
                      : "text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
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
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-400 dark:text-zinc-600 italic">Aggregating protocol stats...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" opacity={0.5} />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 8, fontWeight: 700, fill: '#71717a' }}
                    angle={-35}
                    textAnchor="end"
                    height={50}
                    interval={0}
                    tickFormatter={(val) => val.replace('_', ' ')}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fontWeight: 600, fill: '#71717a' }}
                  />
                  <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-zinc-900/95 backdrop-blur-md border border-zinc-800 p-3 rounded-2xl shadow-2xl">
                             <div className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mb-1">{label} Operations</div>
                             <div className="text-xl font-bold flex items-center gap-2 text-white italic">
                               {payload[0].value} <span className="text-[10px] opacity-40 not-italic tracking-widest uppercase">Units Captured</span>
                             </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 8, 8]} barSize={40}>
                    {chartData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
              {data?.breakdown?.map((item: any, idx: number) => (
                <div 
                  key={idx} 
                  className="p-5 rounded-3xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 group hover:border-primary/30 transition-all duration-500 hover:shadow-xl"
                >
                  <div className="flex items-center justify-between mb-4">
                     <div className={cn("p-2 rounded-xl group-hover:scale-110 transition-transform shadow-lg shadow-zinc-950/5", 
                       item.type === 'CALL' ? "bg-blue-500/10 text-blue-500" :
                       item.type === 'WHATSAPP' ? "bg-emerald-500/10 text-emerald-500" :
                       "bg-zinc-500/10 text-zinc-500"
                     )}>
                        {getIcon(item.type)}
                     </div>
                     <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">Protocol Delta</span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold italic tracking-tighter text-zinc-950 dark:text-white uppercase line-clamp-1">{item.type}</div>
                    <div className="flex items-end justify-between">
                      <div className="text-3xl font-bold text-primary italic leading-none">{item.count}</div>
                      <div className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 uppercase tracking-tight italic">
                        <TrendingUp className="h-3 w-3 text-emerald-500" />
                        Live Sync
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
