'use client';

import { useState, useEffect } from 'react';
import { 
  Database, 
  Server, 
  HardDrive, 
  Layers, 
  TrendingUp, 
  Loader2, 
  Activity,
  Zap,
  Box
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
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
import { cn } from '@/lib/utils';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

export default function DataCenterPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch('/api/data-center');
        const d = await res.json();
        setData(d);
      } catch (e) {
        console.error('Data Center fetch failed:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="h-[600px] flex flex-col items-center justify-center gap-6">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 blur-3xl animate-pulse" />
            <Loader2 className="h-12 w-12 animate-spin text-primary relative" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 italic">Accessing Intelligence Vault</span>
            <span className="text-[12px] font-black text-foreground italic">Synchronizing Storage Nodes...</span>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const COLORS = ['#2563EB', '#7C3AED', '#16A34A', '#F59E0B', '#DC2626', '#64748B'];

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-12 animate-in fade-in duration-1000">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="space-y-2">
            <div className="text-3xl md:text-5xl font-bold text-zinc-950 dark:text-white italic tracking-tighter uppercase leading-none">
              Data Operations
            </div>
            <p className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Central repository storage and distribution matrix
            </p>
          </div>
          
          <div className="flex items-center gap-4 p-4 rounded-3xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800/50 shadow-inner">
             <div className="flex flex-col items-end">
                <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">System Status</span>
                <span className="text-[14px] font-black text-emerald-500 uppercase italic">Nodes Operational</span>
             </div>
             <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <Activity className="h-5 w-5 text-emerald-500 animate-pulse" />
             </div>
          </div>
        </div>

        {/* Main Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: 'Total Inventory', value: data.summary.totalAssets.toLocaleString(), sub: 'Asset Records', icon: Box, color: 'text-blue-500' },
            { label: 'Storage Index', value: data.summary.storageAcquired, sub: 'Relational Payload', icon: HardDrive, color: 'text-purple-500' },
            { label: 'Event History', value: data.summary.totalEvents.toLocaleString(), sub: 'Timeline Entries', icon: Activity, color: 'text-emerald-500' },
            { label: 'Lead Conversion', value: data.summary.totalLeads?.toLocaleString() || '0', sub: 'Verified Leads', icon: Zap, color: 'text-amber-500' },
          ].map((stat, i) => (
            <Card key={i} className="premium-card overflow-hidden dark:bg-[#080404] border-zinc-200 dark:border-zinc-800 rounded-[2rem] group hover:scale-[1.02] transition-all">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 text-foreground group-hover:bg-primary group-hover:text-white transition-colors duration-500">
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <span className="text-[9px] font-black text-zinc-300 dark:text-zinc-800 uppercase tracking-tighter">NODE_0{i+1}</span>
                </div>
                <p className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.2em]">{stat.label}</p>
                <h3 className="text-3xl font-black text-foreground mt-1 italic tracking-tighter truncate">{stat.value}</h3>
                <p className="text-[9px] font-bold text-zinc-400 mt-2 uppercase tracking-widest">{stat.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts and Tables continue... */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Category Distribution Chart */}
          <Card className="lg:col-span-2 premium-card overflow-hidden dark:bg-[#080404] border-zinc-200 dark:border-zinc-800 rounded-[2.5rem]">
            <CardHeader className="p-8 pb-0">
               <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                     <Layers className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-black text-foreground uppercase tracking-tight italic">Sector Classification</CardTitle>
                    <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mt-1">Intelligence distribution across industries</CardDescription>
                  </div>
               </div>
            </CardHeader>
            <CardContent className="p-8 h-[450px]">
               <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.categories.slice(0, 10)}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" opacity={0.1} />
                     <XAxis 
                        dataKey="name" 
                        fontSize={10} 
                        fontWeight="900" 
                        tick={{ fill: '#71717a' }} 
                        axisLine={false} 
                        tickLine={false}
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
                        {data.categories.slice(0, 10).map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                     </Bar>
                  </BarChart>
               </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Database Payload Pie */}
          <Card className="premium-card overflow-hidden dark:bg-[#080404] border-zinc-200 dark:border-zinc-800 rounded-[2.5rem]">
            <CardHeader className="p-8 pb-0">
               <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                     <Server className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-black text-foreground uppercase tracking-tight italic">Memory Map</CardTitle>
                    <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mt-1">Storage concentration by location</CardDescription>
                  </div>
               </div>
            </CardHeader>
            <CardContent className="p-8 h-[450px] flex items-center justify-center">
               <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.locations}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={120}
                      paddingAngle={8}
                      dataKey="count"
                      stroke="none"
                    >
                      {data.locations.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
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
                  </PieChart>
               </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Category List Stats */}
        <Card className="premium-card overflow-hidden dark:bg-[#080404] border-zinc-200 dark:border-zinc-800 rounded-[2.5rem]">
          <CardHeader className="p-8 border-b border-zinc-100 dark:border-zinc-800/50">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="p-3 rounded-2xl bg-primary text-white shadow-lg">
                      <Database className="h-6 w-6" />
                   </div>
                   <div>
                      <CardTitle className="text-2xl font-black text-foreground uppercase tracking-tight italic">Category Inventory</CardTitle>
                      <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mt-1">Full sector breakdown of stored records</CardDescription>
                   </div>
                </div>
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800/50">
                   <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest italic block">Active Categories</span>
                   <span className="text-xl font-black text-foreground italic">{data.categories.length}</span>
                </div>
             </div>
          </CardHeader>
          <CardContent className="p-0">
             <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                   <thead>
                      <tr className="bg-zinc-50/50 dark:bg-zinc-900/10">
                         <th className="p-8 text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest italic">Sector Name</th>
                         <th className="p-8 text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest italic">Asset Count</th>
                         <th className="p-8 text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest italic">Index Status</th>
                         <th className="p-8 text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest italic text-right">Contribution</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/50">
                      {data.categories.map((cat: any, i: number) => (
                        <tr key={i} className="group hover:bg-zinc-50/30 dark:hover:bg-zinc-900/5 transition-all transition-colors duration-300">
                           <td className="p-8">
                              <span className="text-[13px] font-black text-foreground uppercase tracking-tight italic group-hover:text-primary transition-colors cursor-default">{cat.name}</span>
                           </td>
                           <td className="p-8">
                              <span className="text-[15px] font-black text-foreground italic">{cat.count.toLocaleString()}</span>
                           </td>
                           <td className="p-8">
                              <div className="flex items-center gap-2">
                                 <div className="h-2 w-2 rounded-full bg-primary shadow-[0_0_10px_rgba(37,99,235,0.5)]" />
                                 <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest italic">Indexed</span>
                              </div>
                           </td>
                           <td className="p-8 text-right">
                              <span className="text-[11px] font-black text-primary italic">
                                 {((cat.count / data.summary.totalAssets) * 100).toFixed(1)}%
                              </span>
                           </td>
                        </tr>
                      ))}
                   </tbody>
                </table>
             </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
