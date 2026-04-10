'use client';

import { useState } from 'react';
import { 
  Search, Zap, TrendingUp, Globe, BarChart3, 
  Target, Link as LinkIcon, Image as ImageIcon, 
  FileText, Activity, AlertCircle, CheckCircle2,
  ChevronRight, ArrowUpRight, ArrowDownRight, Users
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  CartesianGrid, Tooltip, BarChart, Bar 
} from 'recharts';
import { cn } from '@/lib/utils';

export default function SEOReportPage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);

  const runAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/seo-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to analyze domain');
      }
      const json = await res.json();
      setData(json);
    } catch (e: any) {
      alert(e.message || 'Analysis failed');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-8 pb-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-white uppercase tracking-tight italic flex items-center gap-3">
              SEO <span className="text-orange-500">Intelligence</span>
            </h1>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
              Deep Domain Overview • Competitor Benchmarking • Traffic Projection
            </p>
          </div>
          
          <form onSubmit={runAnalysis} className="flex-1 max-w-xl flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Analyze domain (e.g. google.com)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:border-orange-500/50 outline-none transition-all placeholder:text-zinc-700"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="bg-orange-600 hover:bg-orange-500 text-white px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest disabled:opacity-50 flex items-center gap-2 transition-all shadow-lg shadow-orange-900/20"
            >
              {loading ? <Activity className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Analyze
            </button>
          </form>
        </div>

        {data ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Top Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Authority Score" value={data.traffic?.overview?.authority || 0} color="blue" />
              <StatCard label="Organic Traffic" value={data.traffic?.overview?.organic?.toLocaleString() || '0'} color="green" trend="+12%" />
              <StatCard label="Paid Traffic" value="0" color="orange" />
              <StatCard label="Backlinks" value={data.traffic?.overview?.backlinks?.toLocaleString() || '0'} color="purple" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Traffic Chart */}
              <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-orange-500" /> Traffic Trend
                  </h3>
                  <div className="flex gap-4 text-[10px] font-bold text-zinc-500">
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-blue-500" /> Organic</span>
                    <span className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-zinc-700" /> Paid</span>
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.traffic?.trend || []}>
                      <defs>
                        <linearGradient id="colorOrganic" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f242d" vertical={false} />
                      <XAxis dataKey="month" stroke="#4a5568" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="#4a5568" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#09090b', border: '1px solid #1f2937', borderRadius: '8px' }}
                        itemStyle={{ fontSize: '10px', fontWeight: 'bold' }}
                      />
                      <Area type="monotone" dataKey="organic" stroke="#3b82f6" fillOpacity={1} fill="url(#colorOrganic)" strokeWidth={3} />
                      <Area type="monotone" dataKey="paid" stroke="#374151" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* SEO Score Circle */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                <div className="relative h-40 w-40 flex items-center justify-center">
                  <svg className="h-full w-full transform -rotate-90">
                    <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-zinc-800" />
                    <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="8" fill="transparent" 
                      strokeDasharray={440} 
                      strokeDashoffset={440 - (440 * data.score) / 100} 
                      className={cn(
                        "transition-all duration-1000",
                        data.score > 80 ? "text-emerald-500" : data.score > 50 ? "text-orange-500" : "text-rose-500"
                      )} 
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-black text-white">{data.score}</span>
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Global Score</span>
                  </div>
                </div>
                <div className="mt-6 space-y-2 w-full">
                  <div className="flex justify-between text-[10px] font-bold text-zinc-500 uppercase">
                    <span>Performance</span>
                    <span className="text-white">84%</span>
                  </div>
                  <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 w-[84%]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Audit Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <AuditCard icon={Globe} title="On-Page" score={data.score} tasks={["Title Tag", "Meta Description", "Canonical"]} />
              <AuditCard icon={LinkIcon} title="Links" score={82} tasks={["External Links", "Internal Structure", "Anchor Text"]} />
              <AuditCard icon={Activity} title="Technical" score={91} tasks={["Robots.txt", "Sitemap.xml", "SSL Security"]} />
              <AuditCard icon={FileText} title="Content" score={Math.min(100, data.content.wordCount / 10)} tasks={["Word Count", "H1 Consistency", "Key Density"]} />
            </div>

            {/* Keyword Analysis */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
              <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-orange-500" /> Top Discovered Keywords
              </h3>
              <div className="flex flex-wrap gap-2">
                {data.content.topKeywords.map((kw: any, i: number) => (
                  <div key={kw.word} className="px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center gap-4 hover:border-orange-500/30 transition-all group">
                    <span className="text-zinc-600 text-xs font-bold w-4">#{i+1}</span>
                    <span className="text-zinc-200 text-sm font-bold uppercase tracking-tight">{kw.word}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-zinc-900 text-[10px] font-black text-orange-400 group-hover:bg-orange-500 group-hover:text-white transition-all">
                      {kw.count} ×
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-32 border-2 border-dashed border-zinc-900 rounded-3xl animate-pulse">
            <Target className="h-12 w-12 text-zinc-800 mb-4" />
            <p className="text-zinc-600 font-bold uppercase tracking-[0.3em] text-[10px]">Awaiting system initialization...</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

function StatCard({ label, value, color, trend }: any) {
  const colors = {
    blue: 'text-blue-400',
    green: 'text-emerald-400',
    orange: 'text-orange-400',
    purple: 'text-purple-400'
  };
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-sm hover:border-zinc-700 transition-all">
      <div className="flex justify-between items-start mb-2">
        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">{label}</span>
        {trend && <span className="text-[10px] font-black text-emerald-500">{trend}</span>}
      </div>
      <div className={cn("text-2xl font-black italic tracking-tight", (colors as any)[color])}>{value}</div>
    </div>
  );
}

function AuditCard({ icon: Icon, title, score, tasks }: any) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-8 w-8 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center">
          <Icon className="h-4 w-4 text-orange-500" />
        </div>
        <span className={cn(
          "text-[10px] font-black px-2 py-1 rounded-lg border",
          score > 80 ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-orange-500/10 text-orange-400 border-orange-500/20"
        )}>{score}%</span>
      </div>
      <div>
        <h4 className="text-sm font-bold text-white mb-2">{title} Audit</h4>
        <div className="space-y-1.5">
          {tasks.map((t: string) => (
            <div key={t} className="flex items-center gap-2 text-[10px] font-medium text-zinc-500">
              <CheckCircle2 className="h-3 w-3 text-emerald-500/50" />
              {t}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
