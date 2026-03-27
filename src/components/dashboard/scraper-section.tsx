'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Search,
  MapPin,
  Database,
  Zap as Bolt,
  Loader2,
  History,
  CheckCircle2,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function ScraperSection() {
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [limit, setLimit] = useState(10);
  const [source, setSource] = useState('yellowpages.com');
  const [requireWebsite, setRequireWebsite] = useState(false);
  const [scrapeReviews, setScrapeReviews] = useState(false);
  const [isScraping, setIsScraping] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<any>(null);

  useEffect(() => {
    let interval: any;
    if (jobId && isScraping) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`/api/scrape/status?jobId=${jobId}`);
          const data = await res.json();
          setStatus(data);
          if (data.status === 'done' || data.status === 'error') {
            setIsScraping(false);
            setJobId(null);
            clearInterval(interval);
          }
        } catch (e) {
          console.error('Status fetch failed:', e);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [jobId, isScraping]);

  const startScrape = async () => {
    if (!category || !location) return;
    setIsScraping(true);
    setStatus(null);
    try {
      const res = await fetch('/api/scrape/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, location, limit, source, requireWebsite, scrapeReviews }),
      });
      const data = await res.json();
      setJobId(data.jobId);
    } catch (e) {
      console.error('Start scrape failed:', e);
      setIsScraping(false);
    }
  };

  return (
    <div className="space-y-8 w-full   mx-auto">
      <Card className="bg-[#0c0c0e] border-zinc-800 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] rounded-[2rem] overflow-hidden p-2">
        <CardContent className="p-8 md:p-12 space-y-10">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600 block pl-1">
              New Scrape Job
            </span>
            <h2 className="text-3xl font-black text-white italic tracking-tighter uppercase">
              Extraction Parameters
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
            <div className="space-y-3">
              <Label className="text-[11px] font-black uppercase tracking-widest text-zinc-400 pl-1">Service / Category</Label>
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
                <Input
                  placeholder="e.g. car services, cafes, dentist..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-14 bg-zinc-900 border-zinc-800 rounded-2xl pl-11 text-sm font-bold text-white placeholder:text-zinc-600 focus:ring-1 focus:ring-white border-2 hover:border-zinc-700 transition-all outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-black uppercase tracking-widest text-zinc-400 pl-1">Location</Label>
              <div className="relative group">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
                <Input
                  placeholder="e.g. Mumbai, San Diego CA, New York..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="h-14 bg-zinc-900 border-zinc-800 rounded-2xl pl-11 text-sm font-bold text-white placeholder:text-zinc-600 focus:ring-1 focus:ring-white border-2 hover:border-zinc-700 transition-all outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-black uppercase tracking-widest text-zinc-400 pl-1">Max Records</Label>
              <select
                value={limit}
                onChange={(e) => setLimit(parseInt(e.target.value))}
                className="w-full h-14 px-4 bg-zinc-900 border-zinc-800 border-2 rounded-2xl text-sm font-bold text-white outline-none focus:ring-1 focus:ring-white hover:border-zinc-700 transition-all appearance-none cursor-pointer"
              >
                <option value={10}>10 records</option>
                <option value={50}>50 records</option>
                <option value={100}>100 records</option>
                <option value={500}>500 records (Deep Scan)</option>
              </select>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-black uppercase tracking-widest text-zinc-400 pl-1">Source</Label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full h-14 px-4 bg-zinc-900 border-zinc-800 border-2 rounded-2xl text-sm font-bold text-white outline-none focus:ring-1 focus:ring-white hover:border-zinc-700 transition-all appearance-none cursor-pointer"
              >
                <option value="yellowpages.com">yellowpages.com (USA)</option>
                <option value="google-maps">Google Maps (Global)</option>
                <option value="yelp.com">Yelp.com (Multi-region)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-8 pt-2">
            <label className="flex items-center gap-4 cursor-pointer group">
              <div
                onClick={() => setRequireWebsite(!requireWebsite)}
                className={cn(
                  "h-6 w-12 rounded-full p-1 transition-all duration-300",
                  requireWebsite ? "bg-zinc-100" : "bg-zinc-800"
                )}
              >
                <div className={cn(
                  "h-4 w-4 rounded-full transition-all duration-300",
                  requireWebsite ? "bg-zinc-950 translate-x-6" : "bg-zinc-500 translate-x-0"
                )} />
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-zinc-100 block">Website Only</span>
                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-tight">Verified domains only</span>
              </div>
            </label>

            <label className="flex items-center gap-4 cursor-pointer group">
              <div
                onClick={() => setScrapeReviews(!scrapeReviews)}
                className={cn(
                  "h-6 w-12 rounded-full p-1 transition-all duration-300",
                  scrapeReviews ? "bg-zinc-100" : "bg-zinc-800"
                )}
              >
                <div className={cn(
                  "h-4 w-4 rounded-full transition-all duration-300",
                  scrapeReviews ? "bg-zinc-950 translate-x-6" : "bg-zinc-500 translate-x-0"
                )} />
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-zinc-100 block">Scrape Reviews</span>
                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-tight">Deep data extraction</span>
              </div>
            </label>
          </div>

          <div className="pt-6">
            <Button
              onClick={startScrape}
              disabled={isScraping || !category || !location}
              className="w-full h-16 bg-zinc-500 hover:bg-zinc-400 text-zinc-950 transition-all rounded-2xl font-black uppercase tracking-[0.2em] text-xs flex items-center justify-center gap-3 shadow-2xl active:scale-95 disabled:opacity-30"
            >
              {isScraping ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Executing Intelligence Protocol...
                </>
              ) : (
                <>
                  <Bolt className="h-5 w-5 fill-current" />
                  Execute Extraction
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {status && (
        <Card className="bg-[#0c0c0e] border-zinc-800 rounded-[2rem] overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="p-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="space-y-3 flex-1 w-full">
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-zinc-500">
                  <div className="flex items-center gap-2">
                    <History className="h-3.5 w-3.5" />
                    Protocol Status: <span className={cn(
                      "font-black px-2 py-0.5 rounded italic",
                      status.status === 'running' ? "text-amber-500" :
                        status.status === 'done' ? "text-emerald-500" : "text-rose-500"
                    )}>{status.status}</span>
                  </div>
                  <span className="text-zinc-400">{status.saved} / {status.total} Records Synced</span>
                </div>
                <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-1000"
                    style={{ width: `${(status.saved / status.total) * 100}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 pt-1 font-mono text-[10px] text-zinc-500">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  {status.current}
                </div>
              </div>
              <div className="shrink-0">
                {status.status === 'done' ? (
                  <span className="text-emerald-500 text-[10px] font-black uppercase italic tracking-widest border border-emerald-500/20 px-4 py-2 rounded-xl">Success</span>
                ) : status.status === 'error' ? (
                  <span className="text-rose-500 text-[10px] font-black uppercase italic tracking-widest border border-rose-500/20 px-4 py-2 rounded-xl">Failed</span>
                ) : null}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
