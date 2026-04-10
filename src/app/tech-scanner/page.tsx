'use client';

import { useState } from 'react';
import { Globe, Search, Zap, Activity, Cpu, ShieldCheck, BarChart2 } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { TechAnalysis } from '@/components/dashboard/tech-analysis';
import { cn } from '@/lib/utils';

export default function TechScannerPage() {
  const [url, setUrl] = useState('');
  const [activeUrl, setActiveUrl] = useState<string | null>(null);

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    
    // Simple URL validation/normalization
    let target = url.trim();
    if (!target.startsWith('http')) {
      target = 'https://' + target;
    }
    setActiveUrl(target);
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-700">
        
        {/* Header Section */}
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl md:text-3xl font-bold text-white uppercase tracking-tight italic flex items-center gap-3">
            Technology <span className="text-blue-500">Scanner</span>
          </h1>
          <p className="text-xs text-zinc-500 uppercase tracking-widest font-semibold">
            Universal Deep-Scan Protocol • BuiltWith Engine • Zero-Knowledge Detection
          </p>
        </div>

        {/* Input Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden group">
          {/* Architectural Accent */}
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <Cpu className="h-32 w-32" />
          </div>
          
          <div className="relative z-10 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold text-white mb-2 italic uppercase tracking-tight">System Initialization</h2>
              <p className="text-sm text-zinc-400 font-medium leading-relaxed">
                Enter any domain URL to perform a full-stack architectural audit. Our engine will fetch live signals from headers, source code, and auxiliary protocols.
              </p>
            </div>

            <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">
                  <Globe className="h-5 w-5" />
                </div>
                <input
                  type="text"
                  placeholder="example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-zinc-700 focus:outline-none focus:border-blue-500/50 transition-all font-medium"
                />
              </div>
              <button
                type="submit"
                className="bg-linear-to-br from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-8 py-4 rounded-2xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
              >
                <Zap className="h-4 w-4" />
                Execute Scan
              </button>
            </form>

            <div className="flex flex-wrap gap-6 pt-2">
              {[
                { label: 'Deep Packet Inspection', icon: Activity },
                { label: 'SSL Validation', icon: ShieldCheck },
                { label: 'SEO Signaling', icon: BarChart2 },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-[10px] font-bold text-zinc-600 uppercase tracking-widest">
                  <item.icon className="h-3 w-3 text-blue-500/50" />
                  {item.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Results Section */}
        {activeUrl ? (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-zinc-800" />
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">Analysis Output</span>
              <div className="h-px flex-1 bg-zinc-800" />
            </div>
            
            <TechAnalysis 
              key={activeUrl} 
              url={activeUrl} 
              autoLoad={true} 
              className="animate-in slide-in-from-bottom-4 duration-500"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed border-zinc-900 rounded-3xl text-zinc-700">
            <Search className="h-12 w-12 mb-4 opacity-20" />
            <p className="text-sm font-bold uppercase tracking-widest opacity-40 italic">Waiting for target input...</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
