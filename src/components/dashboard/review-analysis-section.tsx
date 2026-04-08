'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Search,
  MapPin,
  Star,
  Loader2,
  History,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Globe,
  Settings2,
  TrendingUp,
  Filter,
  RefreshCw
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function ReviewAnalysisSection() {
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [limit, setLimit] = useState(50);
  const [source, setSource] = useState('google-maps');
  const [minRating, setMinRating] = useState(4.0);
  const [excludeDuplicates, setExcludeDuplicates] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);

  useEffect(() => {
    let interval: any;
    if (jobId && isAnalyzing) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`/api/review-analysis/status?jobId=${jobId}`);
          const data = await res.json();
          setStatus(data);
          if (data.status === 'done' || data.status === 'error') {
            setIsAnalyzing(false);
            setJobId(null);
            if (data.status === 'done' && data.results) {
              setResults(data.results);
            }
            clearInterval(interval);
          }
        } catch (e) {
          console.error('Status fetch failed:', e);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [jobId, isAnalyzing]);

  const startAnalysis = async () => {
    if (!category || !location) return;
    setIsAnalyzing(true);
    setStatus(null);
    setResults([]);
    try {
      const res = await fetch('/api/review-analysis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          category, 
          location, 
          limit, 
          source, 
          minRating,
          excludeDuplicates 
        }),
      });
      const data = await res.json();
      setJobId(data.jobId);
    } catch (e) {
      console.error('Start analysis failed:', e);
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8 w-full mx-auto">
      <Card className="premium-card border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden bg-white dark:bg-[#080404] transition-all duration-500 hover:shadow-2xl rounded-[2.5rem]">
        <CardHeader className="p-8 md:p-12 pb-4 border-0">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="absolute -inset-2 bg-amber-500/20 blur-xl rounded-full animate-pulse" />
              <div className="relative p-3 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
                <Star className="h-6 w-6" />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500 italic">Review Intelligence</span>
              </div>
              <CardTitle className="text-2xl md:text-3xl font-bold text-foreground italic tracking-tighter uppercase">Good Reviews Analysis</CardTitle>
              <CardDescription className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">Analyze high-rated businesses without websites for lead opportunities</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 md:p-12 pt-4 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-8">
            <div className="space-y-3">
              <Label className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 pl-1">Service / Category</Label>
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-amber-500 transition-colors" />
                <Input
                  placeholder="e.g. restaurants, salons, contractors..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-14 bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-2xl pl-11 text-sm font-semibold text-foreground placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:ring-1 focus:ring-amber-500 border-2 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 pl-1">Location</Label>
              <div className="relative group">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-amber-500 transition-colors" />
                <Input
                  placeholder="e.g. Mumbai, San Diego CA, New York..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="h-14 bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-2xl pl-11 text-sm font-semibold text-foreground placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:ring-1 focus:ring-amber-500 border-2 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 pl-1">Max Records</Label>
              <div className="relative group">
                <Settings2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-amber-500 transition-colors z-10" />
                <select
                  value={limit}
                  onChange={(e) => setLimit(parseInt(e.target.value))}
                  className="w-full h-14 pl-11 pr-4 bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 border-2 rounded-2xl text-sm font-semibold text-foreground outline-none focus:ring-1 focus:ring-amber-500 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all appearance-none cursor-pointer"
                >
                  <option value={25}>25 records</option>
                  <option value={50}>50 records</option>
                  <option value={100}>100 records</option>
                  <option value={200}>200 records (Deep Scan)</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 pl-1">Min Rating</Label>
              <div className="relative group">
                <Star className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-amber-500 transition-colors z-10" />
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(parseFloat(e.target.value))}
                  className="w-full h-14 pl-11 pr-4 bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 border-2 rounded-2xl text-sm font-semibold text-foreground outline-none focus:ring-1 focus:ring-amber-500 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all appearance-none cursor-pointer"
                >
                  <option value={3.5}>3.5+ stars</option>
                  <option value={4.0}>4.0+ stars</option>
                  <option value={4.5}>4.5+ stars</option>
                  <option value={4.8}>4.8+ stars (Premium)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-8 pt-2">
            <label className="flex items-center gap-4 cursor-pointer group">
              <div
                onClick={() => setExcludeDuplicates(!excludeDuplicates)}
                className={cn(
                  "h-7 w-14 rounded-full p-1 transition-all duration-300 shadow-inner",
                  excludeDuplicates ? "bg-amber-500" : "bg-zinc-200 dark:bg-zinc-800"
                )}
              >
                <div className={cn(
                  "h-5 w-5 rounded-full transition-all duration-300 shadow-md",
                  excludeDuplicates ? "bg-white translate-x-7" : "bg-zinc-400 dark:bg-zinc-600 translate-x-0"
                )} />
              </div>
              <div className="space-y-0.5">
                <span className={cn(
                  "text-[11px] font-bold uppercase tracking-widest block transition-colors",
                  excludeDuplicates ? "text-amber-500" : "text-zinc-500 dark:text-zinc-400"
                )}>Exclude Duplicates</span>
                <span className="text-[9px] font-semibold text-zinc-400 dark:text-zinc-600 uppercase tracking-tight">Remove existing businesses</span>
              </div>
            </label>
          </div>

          <div className="pt-6">
            <Button
              onClick={startAnalysis}
              disabled={isAnalyzing || !category || !location}
              className="w-full h-16 bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:from-amber-600 hover:to-orange-700 transition-all rounded-[2rem] font-bold uppercase tracking-[0.2em] text-xs flex items-center justify-center gap-3 shadow-2xl active:scale-[0.98] disabled:opacity-30"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Analyzing Reviews Protocol...
                </>
              ) : (
                <>
                  <TrendingUp className="h-5 w-5" />
                  Start Review Analysis
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {status && (
        <Card className="premium-card border-zinc-200 dark:border-zinc-800 rounded-[2rem] overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500 bg-white dark:bg-[#080404]">
          <div className="p-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="space-y-4 flex-1 w-full">
                <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-widest">
                  <div className="flex items-center gap-2">
                    <History className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-zinc-500">Analysis Status:</span>
                    <span className={cn(
                      "font-black px-2 py-0.5 rounded italic",
                      status.status === 'running' ? "text-amber-500 bg-amber-500/10" :
                        status.status === 'done' ? "text-emerald-500 bg-emerald-500/10" : "text-rose-500 bg-rose-500/10"
                    )}>{status.status}</span>
                  </div>
                  <span className="text-zinc-400">{status.processed || 0} / {status.total || 0} Records Analyzed</span>
                </div>
                <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-900 rounded-full overflow-hidden p-0.5">
                  <div
                    className={cn(
                       "h-full rounded-full transition-all duration-1000",
                       status.status === 'done' ? "bg-emerald-500" : "bg-amber-500"
                    )}
                    style={{ width: `${status.total ? (status.processed / status.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 pt-1 font-mono text-[10px] text-zinc-400">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  {status.current || 'Initializing...'}
                </div>
              </div>
              <div className="shrink-0">
                {status.status === 'done' ? (
                  <div className="flex items-center gap-2 text-emerald-500 text-[10px] font-black uppercase italic tracking-widest border border-emerald-500/20 px-4 py-2 rounded-xl bg-emerald-500/5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {status.found || 0} Found
                  </div>
                ) : status.status === 'error' ? (
                  <div className="flex items-center gap-2 text-rose-500 text-[10px] font-black uppercase italic tracking-widest border border-rose-500/20 px-4 py-2 rounded-xl bg-rose-500/5">
                    <XCircle className="h-3.5 w-3.5" />
                    Failed
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </Card>
      )}

      {results.length > 0 && (
        <Card className="premium-card border-zinc-200 dark:border-zinc-800 rounded-[2rem] overflow-hidden bg-white dark:bg-[#080404]">
          <CardHeader className="p-8 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl font-bold text-foreground italic">Analysis Results</CardTitle>
                <CardDescription className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest">
                  {results.length} high-quality leads identified
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-8 pt-4">
            <div className="space-y-3">
              {results.map((result, index) => (
                <div key={index} className="flex items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <div className="flex-1">
                    <div className="font-bold text-foreground">{result.name}</div>
                    <div className="text-sm text-zinc-500">{result.category}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 text-amber-500 fill-current" />
                      <span className="font-bold text-amber-500">{result.rating}</span>
                    </div>
                    <div className="text-sm text-zinc-500">{result.reviewCount} reviews</div>
                    <Button size="sm" className="bg-amber-500 hover:bg-amber-600">
                      Add to Pipeline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
