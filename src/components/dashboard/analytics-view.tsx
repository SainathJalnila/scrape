'use client';

import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  TrendingUp,
  MapPin,
  Layers,
  Activity,
  Phone,
  MessageSquare,
  Zap,
  Target,
  Clock,
  Loader2
} from 'lucide-react';

export function AnalyticsView() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch('/api/analytics');
        if (!res.ok) {
          throw new Error(`Analytics request failed: ${res.status}`);
        }
        const d = await res.json();
        if (d.error) {
          throw new Error(d.error);
        }
        setData({
          timeDistribution: d.timeDistribution || [],
          categories: d.categories || [],
          locations: d.locations || [],
          mostResponsive: d.mostResponsive || [],
          activeMethods: d.activeMethods || [],
          leadsByCategory: d.leadsByCategory || [],
          leadsByLocation: d.leadsByLocation || [],
        });
      } catch (e) {
        console.error('Analytics fetch failed:', e);
        setData({
          timeDistribution: [],
          categories: [],
          locations: [],
          mostResponsive: [],
          activeMethods: [],
          leadsByCategory: [],
          leadsByLocation: [],
        });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading || !data) {
    return (
      <div className="h-[400px] flex flex-col items-center justify-center gap-4 text-zinc-500">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] italic">Compiling advanced deployment telemetry...</span>
      </div>
    );
  }

  const COLORS = ['#1976d2', '#9c27b0', '#2196f3', '#ce93d8', '#64b5f6'];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-zinc-950/90 backdrop-blur-md border border-zinc-800 p-3 rounded-2xl shadow-xl">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 mb-1">{label}</p>
          <p className="text-xl font-bold italic text-white flex items-center gap-2">
            {payload[0].value} <span className="text-[10px] opacity-50 tracking-widest not-italic">HITS</span>
          </p>
        </div>
      );
    }
    return null;
  };

  const timeDistribution = data.timeDistribution || [];
  const mostResponsive = data.mostResponsive || [];
  const activeMethods = data.activeMethods || [];
  const leadsByCategory = data.leadsByCategory || [];
  const leadsByLocation = data.leadsByLocation || [];

  return (
    <div className="space-y-8 animate-in fade-in duration-1000">

      {/* Hero Chart - Time Distribution */}
      <Card className="premium-card border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden dark:bg-[#080404] rounded-[2.5rem]">
        <CardHeader className="p-8 pb-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
               <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl"><Clock className="h-5 w-5" /></div>
               <CardTitle className="text-2xl font-bold text-foreground uppercase tracking-tight italic">Extraction Chronology</CardTitle>
            </div>
            <CardDescription className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Temporal analysis of high-density extraction hours</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="px-8 pb-8 h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeDistribution}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#71717a' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#71717a' }} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#f59e0b" strokeWidth={4} fillOpacity={1} fill="url(#colorCount)" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Most Responsive Businesses */}
        <Card className="premium-card rounded-[2.5rem]">
           <CardHeader className="p-8 pb-4">
              <div className="flex items-center gap-3">
                 <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-2xl"><Activity className="h-5 w-5" /></div>
                 <div>
                    <CardTitle className="text-xl font-bold italic uppercase tracking-tighter">Most Responsive Targets</CardTitle>
                    <CardDescription className="text-[9px] font-semibold uppercase tracking-widest">Ranked by outbound interactions</CardDescription>
                 </div>
              </div>
           </CardHeader>
           <CardContent className="px-8 pb-8">
              <div className="space-y-4">
                 {mostResponsive.length > 0 ? mostResponsive.map((target: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800">
                       <div className="flex flex-col gap-1 overflow-hidden pr-4">
                          <span className="text-sm font-semibold truncate">{target.name}</span>
                          <span className="text-[9px] font-semibold text-zinc-500 uppercase tracking-widest truncate">{target.category}</span>
                       </div>
                       <div className="shrink-0 flex items-center justify-center bg-emerald-500 text-white font-bold italic rounded-xl px-4 py-2">
                          {target.interactions}
                       </div>
                    </div>
                 )) : (
                   <p className="text-zinc-500 text-sm font-medium italic">Insufficient interaction telemetry recorded.</p>
                 )}
              </div>
           </CardContent>
        </Card>

        {/* Methodology Breakdown */}
        <Card className="premium-card rounded-[2.5rem]">
           <CardHeader className="p-8 pb-4">
              <div className="flex items-start md:items-center gap-3">
                 <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl shrink-0"><TrendingUp className="h-5 w-5" /></div>
                 <div>
                    <CardTitle className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter">Engagement Strategy</CardTitle>
                    <CardDescription className="text-[9px] font-semibold uppercase tracking-widest line-clamp-1">Active operational methods</CardDescription>
                 </div>
              </div>
           </CardHeader>
           <CardContent className="px-8 pb-8 h-[350px] flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                 <PieChart>
                    <Pie
                      data={activeMethods}
                      cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={8}
                      dataKey="count" nameKey="method" stroke="none"
                    >
                      {activeMethods.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                 </PieChart>
              </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 flex-wrap mt-4 shrink-0">
                 {activeMethods.map((m: any, idx: number) => (
                    <span key={idx} className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                       <span className="w-2 h-2 rounded-full shrink-0" style={{ background: COLORS[idx % COLORS.length] }}></span>
                       <span className="truncate">{m.method}: {m.count}</span>
                    </span>
                 ))}
              </div>
           </CardContent>
        </Card>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Leads by Category */}
        <Card className="premium-card rounded-[2.5rem]">
             <CardHeader className="p-6 md:p-8 pb-4">
                <div className="flex items-start md:items-center gap-3">
                   <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-2xl shrink-0"><Layers className="h-5 w-5" /></div>
                   <div>
                      <CardTitle className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter leading-none">Lead Conversion Demographics</CardTitle>
                      <CardDescription className="text-[9px] font-semibold uppercase tracking-widest mt-1 line-clamp-1">Dominant sectors pivoting into leads</CardDescription>
                   </div>
                </div>
             </CardHeader>
            <CardContent className="px-8 pb-8 h-[300px]">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={leadsByCategory} layout="vertical" margin={{ left: -20 }}>
                   <XAxis type="number" axisLine={false} tickLine={false} tick={false} />
                   <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#71717a' }} width={120} />
                   <Tooltip content={<CustomTooltip />} />
                   <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={24}>
                     {leadsByCategory.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill="#6366f1" />
                     ))}
                   </Bar>
                 </BarChart>
               </ResponsiveContainer>
            </CardContent>
        </Card>

         {/* Leads by Location */}
         <Card className="premium-card rounded-[2.5rem]">
             <CardHeader className="p-6 md:p-8 pb-4">
                <div className="flex items-start md:items-center gap-3">
                   <div className="p-3 bg-rose-500/10 text-rose-500 rounded-2xl shrink-0"><MapPin className="h-5 w-5" /></div>
                   <div>
                      <CardTitle className="text-xl md:text-2xl font-bold italic uppercase tracking-tighter leading-none">Strategic Geospatial Conversions</CardTitle>
                      <CardDescription className="text-[9px] font-semibold uppercase tracking-widest mt-1 line-clamp-1">High-conversion territories</CardDescription>
                   </div>
                </div>
             </CardHeader>
            <CardContent className="px-8 pb-8 h-[300px]">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={leadsByLocation} layout="vertical" margin={{ left: -20 }}>
                   <XAxis type="number" axisLine={false} tickLine={false} tick={false} />
                   <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#71717a' }} width={120} />
                   <Tooltip content={<CustomTooltip />} />
                   <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={24}>
                     {leadsByLocation.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill="#f43f5e" />
                     ))}
                   </Bar>
                 </BarChart>
               </ResponsiveContainer>
            </CardContent>
         </Card>
      </div>

    </div>
  );
}


