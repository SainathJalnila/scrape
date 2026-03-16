'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Search,
  MapPin,
  Database,
  Download,
  Trash2,
  RefreshCw,
  Filter,
  Zap,
  Globe,
  LogOut,
  Plus,
  ArrowRight,
  Loader2,
  MessageSquare
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NovaBackground } from "@/components/ui/nova-background";

// ---- Types ----
interface Business {
  id: number;
  name: string;
  slug: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
  category: string | null;
  location: string | null;
  source: string | null;
  createdAt: string;
}

interface ApiResponse {
  businesses: Business[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    filters: {
      categories: string[];
      locations: string[];
      sources: string[];
      jobIds: string[];
    };
    jobStats?: Array<{ jobId: string; count: number; createdAt?: string | null }>;
  };
}

interface JobProgress {
  total: number;
  saved: number;
  current: string;
  status: 'running' | 'done' | 'error' | 'cancelled';
  error?: string;
}

// ---- Icons ----
const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
  </svg>
);
const IconRefresh = ({ className }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);
const IconDatabase = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
);
const IconZap = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);
const IconFilter = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);
const IconDownload = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
const IconGlobe = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);
const IconUpload = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);
const IconTable = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" />
  </svg>
);

function normalizeWhatsAppPhone(phone: string): string {
  if (!phone) return '';
  return phone.replace(/\D/g, ''); // Remove all non-numeric characters
}

function generateWhatsAppUrl(phone: string, businessName: string): string {
  const normalizedPhone = normalizeWhatsAppPhone(phone);
  const message = `Hello ${businessName}, I found your business online and wanted to connect.`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export default function HomePage() {
  // ---- Scrape Form State ----
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [limit, setLimit] = useState('50');
  const [source, setSource] = useState<'yellowpages.com' | 'yellowpages.in'>('yellowpages.com');
  const [scraping, setScraping] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<JobProgress | null>(null);
  const [requireWebsite, setRequireWebsite] = useState(false);
  const [scrapeReviews, setScrapeReviews] = useState(false);

  // ---- Filters ----
  const [filterCategory, setFilterCategory] = useState('');
  const [filterLocation, setFilterLocation] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterJobId, setFilterJobId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // ---- Import Excel State ----
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importStep, setImportStep] = useState(0); // 0: upload, 1: mapping, 2: progress, 3: report
  const [importHeaders, setImportHeaders] = useState<Array<{ index: number, name: string }>>([]);
  const [importMapping, setImportMapping] = useState<Record<string, string>>({});
  const [importReport, setImportReport] = useState<any>(null);
  const [importLoading, setImportLoading] = useState(false);

  // ---- Data ----
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [totalSaved, setTotalSaved] = useState(0);

  const pollInterval = useRef<NodeJS.Timeout | null>(null);

  // ---- Fetch Businesses ----
  const fetchBusinesses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        category: filterCategory,
        location: filterLocation,
        source: filterSource,
        jobId: filterJobId,
        search,
      });

      const res = await fetch(`/api/businesses?${params.toString()}`);
      const json: ApiResponse = await res.json();
      setData(json);
      if (json.meta?.total !== undefined) setTotalSaved(json.meta.total);
    } catch (e) {
      console.error('Fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [page, filterCategory, filterLocation, filterSource, filterJobId, search]);

  useEffect(() => { fetchBusinesses(); }, [fetchBusinesses]);

  // ---- Poll Job Progress ----
  const startPolling = useCallback((id: string) => {
    if (pollInterval.current) clearInterval(pollInterval.current);
    pollInterval.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/scrape/status?jobId=${id}`);
        if (!res.ok) {
          if (res.status === 404) {
            setJobProgress(prev => prev ? { ...prev, status: 'error', current: 'Job status lost' } : null);
            clearInterval(pollInterval.current!);
            setScraping(false);
          }
          return;
        }
        const progress: JobProgress = await res.json();
        setJobProgress(progress);
        if (progress.status === 'done' || progress.status === 'error' || progress.status === 'cancelled') {
          clearInterval(pollInterval.current!);
          setScraping(false);
          fetchBusinesses();
        }
      } catch (e) { /* ignore */ }
    }, 2000);
  }, [fetchBusinesses]);

  useEffect(() => () => { if (pollInterval.current) clearInterval(pollInterval.current); }, []);

  // ---- Start Scrape ----
  const handleScrape = async () => {
    if (!category.trim() || !location.trim()) return;
    setScraping(true);
    setJobProgress({ total: parseInt(limit), saved: 0, current: 'Initializing browser...', status: 'running' });
    try {
      const res = await fetch('/api/scrape/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: category.trim(),
          location: location.trim(),
          limit: parseInt(limit),
          source,
          requireWebsite,
          scrapeReviews,
        }),
      });

      if (!res.ok) {
        let errorMsg = 'Failed to start scrape';
        try {
          const errData = await res.json();
          errorMsg = errData.error || errorMsg;
        } catch (e) {
          errorMsg = `Server error: ${res.status}`;
        }
        throw new Error(errorMsg);
      }

      const json = await res.json();
      if (json.jobId) {
        setJobId(json.jobId);
        startPolling(json.jobId);
      } else {
        setScraping(false);
        setJobProgress({ total: 0, saved: 0, current: json.error || 'Unknown error', status: 'error' });
      }
    } catch (e: any) {
      setScraping(false);
      setJobProgress({ total: 0, saved: 0, current: e.message, status: 'error' });
    }
  };

  const handleStop = async () => {
    if (!jobId) return;
    try {
      await fetch('/api/scrape/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      setJobProgress(prev => prev ? { ...prev, current: 'Stopping job...', status: 'cancelled' } : null);
    } catch (e) {
      console.error("Stop failed:", e);
    }
  };

  // ---- Bulk Actions ----
  const toggleSelection = (id: number) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedIds(newSelected);
  };

  const toggleAll = () => {
    if (!data?.businesses) return;
    if (selectedIds.size === data.businesses.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(data.businesses.map(b => b.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} records?`)) return;

    setLoading(true);
    try {
      const res = await fetch('/api/businesses/bulk', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (res.ok) {
        setSelectedIds(new Set());
        fetchBusinesses();
      }
    } catch (e) {
      console.error("Delete failed:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDownload = () => {
    if (!data?.businesses || selectedIds.size === 0) return;
    const selectedData = data.businesses.filter(b => selectedIds.has(b.id));

    // Simple CSV Export
    const headers = ['Name', 'Phone', 'Website', 'Address', 'Rating', 'Source'];
    const rows = selectedData.map(b => [
      b.name,
      b.phone || '',
      b.website || '',
      b.address || '',
      b.rating?.toString() || '',
      b.source || ''
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `scraped_data_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ---- Export Excel ----
  const exportExcel = async () => {
    setLoading(true);
    try {
      const XLSX = await import('xlsx');
      let allBusinesses: Business[] = [];
      let currentPage = 1;
      let totalPages = 1;

      // Fetch all pages in batches of 100
      do {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: '100',
        });
        if (filterCategory) params.set('category', filterCategory);
        if (filterLocation) params.set('location', filterLocation);
        if (filterSource) params.set('source', filterSource);
        if (search) params.set('search', search);

        const res = await fetch(`/api/businesses?${params}`);
        const json: ApiResponse = await res.json();
        allBusinesses = [...allBusinesses, ...json.businesses];
        totalPages = json.meta.totalPages;
        currentPage++;
      } while (currentPage <= totalPages);

      if (allBusinesses.length === 0) {
        alert("No data to export");
        return;
      }

      const worksheet = XLSX.utils.json_to_sheet(allBusinesses.map(b => ({
        ID: b.id,
        Name: b.name,
        Phone: b.phone || '',
        Address: b.address || '',
        City: b.city || '',
        State: b.state || '',
        Zip: b.zip || '',
        Website: b.website || '',
        Rating: b.rating || '',
        Reviews: b.reviewCount || 0,
        Category: b.category || '',
        Location: b.location || '',
        Source: b.source || '',
        "Date Added": new Date(b.createdAt).toLocaleDateString()
      })));

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Businesses');

      // Auto-size columns
      const max_width = allBusinesses.reduce((w, r) => Math.max(w, r.name.length), 10);
      worksheet['!cols'] = [{ wch: max_width + 5 }];

      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `businesses-export-${Date.now()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Export failed:", e);
      alert("Export failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ---- Logout ----
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch (e) {
      console.error(e);
    }
  };

  // ---- Import Handlers ----
  const handleImportAnalyze = async (file: File) => {
    setImportLoading(true);
    setImportFile(file);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/import/analyze', { method: 'POST', body: formData });
      const json = await res.json();
      if (json.headers) {
        setImportHeaders(json.headers);
        setImportStep(1);

        // Auto-map based on common names
        const initialMapping: Record<string, string> = {};
        const commonFields = ['name', 'phone', 'address', 'city', 'state', 'zip', 'website', 'email', 'category', 'rating', 'reviewCount'];
        commonFields.forEach(field => {
          const match = json.headers.find((h: any) =>
            h.name.toLowerCase().includes(field.toLowerCase()) ||
            field.toLowerCase().includes(h.name.toLowerCase())
          );
          if (match) initialMapping[field] = match.name;
        });
        setImportMapping(initialMapping);
      }
    } catch (e) {
      console.error("Analyze failed:", e);
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportExecute = async () => {
    if (!importFile) return;
    setImportLoading(true);
    setImportStep(2);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('mapping', JSON.stringify(importMapping));

      const res = await fetch('/api/import/execute', { method: 'POST', body: formData });
      const json = await res.json();
      setImportReport(json);
      setImportStep(3);
      fetchBusinesses(); // Refresh table
    } catch (e) {
      console.error("Import failed:", e);
    } finally {
      setImportLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-50 overflow-x-hidden font-sans">
      <NovaBackground />

      <style>{`
        .accent-lines{position:absolute;inset:0;pointer-events:none;opacity:.4}
        .hline,.vline{position:absolute;background:#27272a;will-change:transform,opacity}
        .hline{left:0;right:0;height:1px;transform:scaleX(0);transform-origin:50% 50%;animation:drawX .8s cubic-bezier(.22,.61,.36,1) forwards}
        .vline{top:0;bottom:0;width:1px;transform:scaleY(0);transform-origin:50% 0%;animation:drawY .9s cubic-bezier(.22,.61,.36,1) forwards}
        .hline:nth-child(1){top:18%;animation-delay:.12s}
        .hline:nth-child(2){top:50%;animation-delay:.22s}
        .hline:nth-child(3){top:82%;animation-delay:.32s}
        .vline:nth-child(4){left:22%;animation-delay:.42s}
        .vline:nth-child(5){left:50%;animation-delay:.54s}
        .vline:nth-child(6){left:78%;animation-delay:.66s}
        .hline::after,.vline::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(250,250,250,.24),transparent);opacity:0;animation:shimmer .9s ease-out forwards}
        .hline:nth-child(1)::after{animation-delay:.12s}
        .hline:nth-child(2)::after{animation-delay:.22s}
        .hline:nth-child(3)::after{animation-delay:.32s}
        .vline:nth-child(4)::after{animation-delay:.42s}
        .vline:nth-child(5)::after{animation-delay:.54s}
        .vline:nth-child(6)::after{animation-delay:.66s}
        @keyframes drawX{0%{transform:scaleX(0);opacity:0}60%{opacity:.95}100%{transform:scaleX(1);opacity:.7}}
        @keyframes drawY{0%{transform:scaleY(0);opacity:0}60%{opacity:.95}100%{transform:scaleY(1);opacity:.7}}
        @keyframes shimmer{0%{opacity:0}35%{opacity:.25}100%{opacity:0}}

        .glass-container {
          background: rgba(9, 9, 11, 0.7);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(39, 39, 42, 0.8);
        }
        select option {
          background-color: #09090b;
          color: #fafafa;
        }
      `}</style>

      {/* Subtle vignette */}
      <div className="absolute inset-0 pointer-events-none [background:radial-gradient(80%_60%_at_50%_30%,rgba(255,255,255,0.06),transparent_60%)]" />

      {/* Animated accent lines */}
      <div className="accent-lines">
        <div className="hline" />
        <div className="hline" />
        <div className="hline" />
        <div className="vline" />
        <div className="vline" />
        <div className="vline" />
      </div>


      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-zinc-800/80 bg-zinc-950/70 backdrop-blur-md">
        <div className="mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-50 flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.1)]">
              <Zap className="w-5 h-5 text-zinc-950 fill-zinc-950" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-zinc-50">EXTRACTLY</span>
              <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-medium">Enterprise Suite</div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-4 px-4 py-1.5 rounded-full bg-zinc-900/50 border border-zinc-800/50">
              <div className="flex items-center gap-2 text-zinc-400 text-xs">
                <Database className="h-3.5 w-3.5" />
                <span className="text-zinc-100 font-bold">{totalSaved.toLocaleString()}</span>
                <span className="text-[10px] uppercase tracking-wider">Entries</span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-lg border-zinc-800 bg-zinc-900 text-zinc-50 hover:bg-zinc-900/80"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-2" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10  mx-auto px-6 py-12">
        {/* Hero */}
        <div className="text-center mb-16 space-y-4">
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight">
            <span className="text-zinc-500">Intelligent</span>{" "}
            <span className="bg-gradient-to-b from-zinc-50 to-zinc-400 bg-clip-text text-transparent">
              Data Extraction
            </span>
          </h1>
          <p className="text-zinc-400 text-lg max-w-2xl mx-auto font-medium">
            Next-generation business intelligence. Scrape, analyze, and export multi-source data with cinematic efficiency.
          </p>
        </div>

        {/* Scrape Card */}
        <Card className="max-w-3xl mx-auto mb-16 glass-container border-zinc-800 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-700">
          <CardHeader>
            <div className="flex items-center gap-2 mb-2">
              <div className={cn("pulse-dot", scraping && "bg-blue-500")} />
              <CardDescription className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
                {scraping ? 'SCRAPING IN PROGRESS' : 'NEW SCRAPE JOB'}
              </CardDescription>
            </div>
            <CardTitle className="text-xl">Extraction Parameters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="space-y-2">
                <Label htmlFor="category">Service / Category</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
                  <Input
                    id="category"
                    className="pl-10 h-11"
                    placeholder="e.g. car services, cafes, dentist..."
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    disabled={scraping}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
                  <Input
                    id="location"
                    className="pl-10 h-11"
                    placeholder="e.g. Mumbai, San Diego CA, New York..."
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    disabled={scraping}
                    onKeyDown={e => { if (e.key === 'Enter' && !scraping) handleScrape(); }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="space-y-2">
                <Label>Max Records</Label>
                <select className="input-field h-11" value={limit} onChange={e => setLimit(e.target.value)} disabled={scraping}>
                  <option value="10">10 records</option>
                  <option value="25">25 records</option>
                  <option value="50">50 records</option>
                  <option value="100">100 records</option>
                  <option value="200">200 records</option>
                  <option value="500">500 records</option>
                  <option value="5000">5000 records</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Source</Label>
                <select
                  className="input-field h-11"
                  value={source}
                  onChange={e => setSource(e.target.value as any)}
                  disabled={scraping}
                >
                  <option value="yellowpages.com">yellowpages.com (USA)</option>
                  <option value="yellowpages.in">yellowpages.in (India)</option>
                  <option value="google-maps">google.com (Google Maps)</option>
                  <option value="yelp.com">yelp.com (Global)</option>
                </select>
              </div>
            </div>

            {/* Feature Toggles */}
            <div className="flex flex-wrap gap-6 mb-8">
              <div className="flex items-center gap-3 group cursor-pointer" onClick={() => !scraping && setRequireWebsite(v => !v)}>
                <div className={cn(
                  "w-10 h-5 rounded-full transition-all duration-300 relative",
                  requireWebsite ? "bg-zinc-100" : "bg-zinc-800"
                )}>
                  <div className={cn(
                    "absolute top-1 w-3 h-3 rounded-full transition-all duration-300",
                    requireWebsite ? "left-6 bg-zinc-900" : "left-1 bg-zinc-400"
                  )} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Website Only</span>
                  <p className="text-[10px] text-zinc-500 font-medium">Verified domains only</p>
                </div>
              </div>

              <div className="flex items-center gap-3 group cursor-pointer" onClick={() => !scraping && setScrapeReviews(v => !v)}>
                <div className={cn(
                  "w-10 h-5 rounded-full transition-all duration-300 relative",
                  scrapeReviews ? "bg-emerald-500" : "bg-zinc-800"
                )}>
                  <div className={cn(
                    "absolute top-1 w-3 h-3 rounded-full transition-all duration-300",
                    scrapeReviews ? "left-6 bg-emerald-950" : "left-1 bg-zinc-400"
                  )} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Scrape Reviews</span>
                  <p className="text-[10px] text-zinc-500 font-medium">Deep data extraction</p>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <Button
                className="flex-1 h-12 rounded-xl bg-zinc-50 text-zinc-950 hover:bg-zinc-200 font-bold tracking-tight shadow-[0_0_20px_rgba(255,255,255,0.05)]"
                onClick={handleScrape}
                disabled={scraping || !category || !location}
              >
                {scraping ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Initializing Matrix...
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5 mr-2 fill-zinc-950" />
                    Execute Extraction
                  </>
                )}
              </Button>

              {scraping && (
                <Button
                  variant="outline"
                  className="h-12 px-6 rounded-xl border-red-900/50 bg-red-950/10 text-red-500 hover:bg-red-500 hover:text-white transition-all duration-300"
                  onClick={handleStop}
                >
                  Stop
                </Button>
              )}
            </div>

            {/* Progress */}
            {jobProgress && (() => {
              const progressPct = jobProgress.total > 0 ? Math.round((jobProgress.saved / jobProgress.total) * 100) : 0;
              return (
                <div className="mt-8 space-y-3 animate-in fade-in duration-500">
                  <div className="flex justify-between items-end">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Status</span>
                      <p className={cn(
                        "text-sm font-medium",
                        jobProgress.status === 'error' ? 'text-red-400' :
                          jobProgress.status === 'done' ? 'text-emerald-400' :
                            jobProgress.status === 'cancelled' ? 'text-red-400' : 'text-zinc-200'
                      )}>
                        {jobProgress.current}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-zinc-100 italic">{progressPct}%</span>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                        {jobProgress.saved} / {jobProgress.total} Saved
                      </p>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/50">
                    <div
                      className={cn(
                        "h-full transition-all duration-1000 ease-out relative",
                        jobProgress.status === 'error' ? 'bg-red-500' :
                          jobProgress.status === 'done' ? 'bg-emerald-500' :
                            jobProgress.status === 'cancelled' ? 'bg-red-500' : 'bg-zinc-100'
                      )}
                      style={{ width: `${progressPct}%` }}
                    >
                      {!['done', 'error', 'cancelled'].includes(jobProgress.status) && (
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-[shimmer_1.5s_infinite]" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12">
          {[
            { label: 'Intelligence Repository', value: data?.meta?.total?.toLocaleString() ?? '0', icon: Database, color: 'text-zinc-50' },
            { label: 'Target Segments', value: data?.meta?.filters?.categories?.length?.toString() ?? '0', icon: Filter, color: 'text-zinc-50' },
            { label: 'Geographic Spheres', value: data?.meta?.filters?.locations?.length?.toString() ?? '0', icon: MapPin, color: 'text-zinc-50' },
            { label: 'Data Clusters', value: data?.meta?.filters?.sources?.length?.toString() ?? '0', icon: Globe, color: 'text-zinc-50' },
          ].map((stat) => (
            <div key={stat.label} className="glass-container rounded-2xl p-6 border-zinc-800 shadow-xl group hover:border-zinc-500 transition-all duration-300">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 group-hover:bg-zinc-100 group-hover:border-zinc-100 transition-all duration-300">
                  <stat.icon className="h-4 w-4 text-zinc-500 group-hover:text-zinc-950 transition-all duration-300" />
                </div>
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{stat.label}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className={cn("text-3xl font-black tracking-tight", stat.color)}>{stat.value}</span>
                <div className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
              </div>
            </div>
          ))}
        </div>

        <Card className="glass-container border-zinc-800 shadow-2xl overflow-hidden mb-12">
          <CardHeader className="p-0 border-b border-zinc-800 bg-zinc-900/40 backdrop-blur-sm">
            <div className="p-4 md:p-6 flex flex-col xl:flex-row items-start xl:items-center gap-4">
              <div className="flex items-center gap-2 text-zinc-500 min-w-max">
                <Filter className="h-4 w-4" />
                <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Data Matrix Filters</span>
              </div>

              <div className="relative w-full xl:w-auto flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600" />
                <Input
                  className="pl-10 h-10 w-full border-zinc-800 bg-zinc-950/50 rounded-lg text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-500 transition-all duration-300"
                  placeholder="Query intelligence repository..."
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                />
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center w-full xl:w-auto gap-3">
                <select
                  className="h-10 px-3 flex-1 sm:flex-none rounded-lg border border-zinc-800 bg-zinc-950/50 text-xs font-medium text-zinc-400 focus:border-zinc-500 outline-none transition-all duration-300"
                  value={filterCategory}
                  onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
                >
                  <option value="">All Segments</option>
                  {data?.meta?.filters?.categories?.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>

                <select
                  className="h-10 px-3 flex-1 sm:flex-none rounded-lg border border-zinc-800 bg-zinc-950/50 text-xs font-medium text-zinc-400 focus:border-zinc-500 outline-none transition-all duration-300"
                  value={filterLocation}
                  onChange={(e) => { setFilterLocation(e.target.value); setPage(1); }}
                >
                  <option value="">All Geographies</option>
                  {data?.meta?.filters?.locations?.map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>

                <select
                  className="h-10 px-3 flex-1 sm:flex-none rounded-lg border border-zinc-800 bg-zinc-950/50 text-xs font-medium text-zinc-400 focus:border-zinc-500 outline-none transition-all duration-300"
                  value={filterJobId}
                  onChange={(e) => { setFilterJobId(e.target.value); setPage(1); }}
                >
                  <option value="">All Scrape Jobs</option>
                  {data?.meta?.jobStats?.map(job => (
                    <option key={job.jobId} value={job.jobId}>
                      {job.jobId} {job.createdAt ? `(${new Date(job.createdAt).toLocaleDateString()})` : ''}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap gap-2 w-full sm:w-auto xl:ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 flex-1 sm:flex-none rounded-lg border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-50 hover:bg-zinc-900"
                    onClick={fetchBusinesses}
                    disabled={loading}
                  >
                    <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
                    Refresh
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 flex-1 sm:flex-none rounded-lg border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-50 hover:bg-zinc-900"
                    onClick={exportExcel}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Archive
                  </Button>
                  <Button
                    size="sm"
                    className="h-10 w-full sm:w-auto rounded-lg bg-zinc-50 text-zinc-950 hover:bg-zinc-200 font-bold"
                    onClick={() => setShowImportModal(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Upload Excel
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {/* Bulk Actions Bar */}
            {selectedIds.size > 0 && (
              <div className="px-6 py-4 bg-zinc-100 border-y border-zinc-800 flex items-center justify-between animate-in slide-in-from-top-4 duration-500">
                <div className="flex items-center gap-4">
                  <div className="h-8 w-8 rounded bg-zinc-950 flex items-center justify-center text-zinc-50 font-black text-sm italic">
                    {selectedIds.size}
                  </div>
                  <span className="text-xs font-bold text-zinc-950 uppercase tracking-[0.1em]">Intelligence Blocks Selected</span>
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-4 text-zinc-900 hover:bg-zinc-950 hover:text-white font-bold text-xs uppercase tracking-widest"
                    onClick={handleBulkDownload}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Archive CSV
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-9 px-4 font-bold text-xs uppercase tracking-widest rounded-lg"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Purge Records
                  </Button>
                </div>
              </div>
            )}
            {/* Table Section */}
            {/* Table Section */}
            <div className="overflow-x-auto">
              {loading ? (
                <div className="py-24 text-center">
                  <Loader2 className="h-10 w-10 text-zinc-700 animate-spin mx-auto mb-4" />
                  <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Accessing Intelligence Core...</p>
                </div>
              ) : !data?.businesses?.length ? (
                <div className="py-32 text-center space-y-4">
                  <Database className="h-12 w-12 text-zinc-800 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-zinc-200">No Intelligence Recovered</h3>
                    <p className="text-xs text-zinc-500 uppercase tracking-wider">Execute a scrape job or ingest data to begin</p>
                  </div>
                </div>
              ) : (
                <>
                  <table className="w-full min-w-[1000px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-zinc-950/20">
                        <th className="p-4 w-12">
                          <Checkbox
                            checked={data?.businesses && selectedIds.size === data.businesses.length && data.businesses.length > 0}
                            onCheckedChange={toggleAll}
                            className="border-zinc-700 data-[state=checked]:bg-zinc-100 data-[state=checked]:text-zinc-950"
                          />
                        </th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest">Business Intelligence</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest">Connectivity</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-center">Access</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest">Location</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest">Category</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest">Source</th>
                        <th className="p-4 text-[10px] font-black text-zinc-500 uppercase tracking-widest text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {data.businesses.map((b) => (
                        <tr key={b.id} className={cn(
                          "group hover:bg-zinc-900/30 transition-all duration-300",
                          selectedIds.has(b.id) && "bg-zinc-900/50"
                        )}>
                          <td className="p-4">
                            <Checkbox
                              checked={selectedIds.has(b.id)}
                              onCheckedChange={() => toggleSelection(b.id)}
                              className="border-zinc-800 data-[state=checked]:bg-zinc-100 data-[state=checked]:text-zinc-950"
                            />
                          </td>
                          <td className="p-4">
                            <div className="space-y-1 w-[200px] sm:w-[300px] md:w-auto">
                              {b.slug ? (
                                <Link
                                  href={`/business/${b.slug}`}
                                  className="text-sm font-bold text-zinc-100 hover:text-white transition-colors block leading-tight break-words"
                                >
                                  {b.name}
                                </Link>
                              ) : (
                                <span className="text-sm font-bold text-zinc-100 block leading-tight break-words">{b.name}</span>
                              )}
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500 font-bold uppercase tracking-tighter">ID: {b.id}</span>
                                {b.rating && (
                                  <div className="flex items-center gap-1 text-[10px] font-black text-amber-500 italic">
                                    ★ {b.rating.toFixed(1)}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="space-y-2">
                              {b.phone ? (
                                <div className="space-y-2">
                                  <a href={`tel:${b.phone}`} className="text-xs text-zinc-400 hover:text-zinc-200 block font-medium">
                                    {b.phone}
                                  </a>
                                  <a 
                                    href={generateWhatsAppUrl(b.phone, b.name)} 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 border border-[#25D366]/20 transition-colors text-[10px] uppercase font-bold tracking-widest"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    WhatsApp
                                  </a>
                                </div>
                              ) : (
                                <span className="text-xs text-zinc-600 block">—</span>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            {b.website ? (
                              <a
                                href={b.website.startsWith('http') ? b.website : `https://${b.website}`}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-block px-2 py-0.5 rounded bg-zinc-100 border border-zinc-300 text-[9px] font-black text-zinc-950 uppercase tracking-wider hover:bg-white transition-colors"
                              >
                                Website
                              </a>
                            ) : (
                              <span className="text-[9px] text-zinc-700 uppercase tracking-widest font-black opacity-30 italic">Offline</span>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="space-y-1">
                              <span className="text-xs text-zinc-300 font-medium line-clamp-1">{b.address || '—'}</span>
                              <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">
                                {b.city && `${b.city}, `}{b.state || ''}
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[9px] font-black text-zinc-400 uppercase tracking-wider">
                              {b.category || 'UNCLASSIFIED'}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="inline-block px-2 py-0.5 rounded border border-zinc-800 bg-zinc-950 text-[9px] font-bold text-zinc-500 uppercase tracking-widest">
                              {b.source}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 rounded-lg hover:bg-zinc-800 transition-colors"
                              asChild
                            >
                              <Link href={`/business/${b.slug}`}>
                                <ArrowRight className="h-4 w-4 text-zinc-400" />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {(data?.meta?.totalPages || 0) > 1 && (
                    <div className="px-6 py-4 border-t border-zinc-900 bg-zinc-950/40 flex flex-wrap items-center justify-between gap-4">
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                        Intelligence Fragment {((page - 1) * 20) + 1} – {Math.min(page * 20, data?.meta?.total || 0)} of {(data?.meta?.total || 0).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-50"
                          onClick={() => setPage((p: number) => Math.max(1, p - 1))}
                          disabled={page === 1}
                        >
                          Prev
                        </Button>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: Math.min(5, data?.meta?.totalPages || 0) }, (_, i) => {
                            const p = Math.max(1, Math.min((data?.meta?.totalPages || 1) - 4, page - 2)) + i;
                            return (
                              <button
                                key={p}
                                onClick={() => setPage(p)}
                                className={cn(
                                  "w-8 h-8 rounded-lg text-[11px] font-bold transition-all duration-300",
                                  p === page
                                    ? "bg-zinc-100 text-zinc-950 shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                                    : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
                                )}
                              >
                                {p}
                              </button>
                            );
                          })}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-50"
                          onClick={() => setPage((p: number) => Math.min(data?.meta?.totalPages || 0, p + 1))}
                          disabled={page === (data?.meta?.totalPages || 0)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-12 border-t border-zinc-900 mt-12 bg-zinc-950/20">
        <div className="max-w-7xl mx-auto px-6 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 mb-6">
            <Zap className="h-4 w-4 text-zinc-500" />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600">Unified Intelligence Grid</span>
          </div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed">
            Extractly © {new Date().getFullYear()} · Distributed Data Harvesting Nodes · Secure Infrastructure
          </p>
        </div>
      </footer>

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-xl animate-in fade-in duration-500" onClick={() => !importLoading && setShowImportModal(false)} />
          <Card className="relative w-full max-w-lg glass-container border-zinc-800 shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-300">
            <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded bg-zinc-100 flex items-center justify-center">
                  <Plus className="h-4 w-4 text-zinc-950" />
                </div>
                <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-50">Data Ingestion</h2>
              </div>
              {!importLoading && (
                <button onClick={() => setShowImportModal(false)} className="text-zinc-500 hover:text-zinc-200 transition-colors">
                  <Plus className="h-5 w-5 rotate-45" />
                </button>
              )}
            </header>

            <div className="p-8">
              {importStep === 0 && (
                <div className="text-center space-y-8 py-4">
                  <div className="relative inline-block">
                    <div className="h-20 w-20 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto shadow-2xl">
                      <Download className="h-8 w-8 text-zinc-400" />
                    </div>
                    <div className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full bg-zinc-100 border-4 border-zinc-950 flex items-center justify-center">
                      <Plus className="h-4 w-4 text-zinc-950" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-zinc-100">Select Intelligence Source</h3>
                    <p className="text-xs text-zinc-500 uppercase tracking-wider">Accepting .xlsx, .xls, and .csv formats</p>
                  </div>

                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => e.target.files?.[0] && handleImportAnalyze(e.target.files[0])}
                    style={{ display: 'none' }}
                    id="file-upload"
                  />
                  <Button
                    asChild
                    className="w-full h-12 rounded-xl bg-zinc-50 text-zinc-950 hover:bg-zinc-200 font-bold tracking-tight cursor-pointer"
                  >
                    <label htmlFor="file-upload">
                      <Search className="h-5 w-5 mr-2" />
                      Connect File
                    </label>
                  </Button>
                  {importLoading && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm">
                      <Loader2 className="h-8 w-8 text-zinc-100 animate-spin" />
                    </div>
                  )}
                </div>
              )}

              {importStep === 1 && (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Step 02</span>
                    <h3 className="text-lg font-bold text-zinc-100 leading-tight">Map Intelligence Vectors</h3>
                  </div>

                  <div className="max-height-[320px] overflow-y-auto pr-2 space-y-4 custom-scrollbar">
                    {[
                      { label: 'Business Name*', key: 'name' },
                      { label: 'Phone', key: 'phone' },
                      { label: 'Website', key: 'website' },
                      { label: 'Address', key: 'address' },
                      { label: 'City', key: 'city' },
                      { label: 'State', key: 'state' },
                      { label: 'Zip', key: 'zip' },
                      { label: 'Category', key: 'category' },
                      { label: 'Rating', key: 'rating' },
                      { label: 'Review Count', key: 'reviewCount' },
                    ].map(field => (
                      <div key={field.key} className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{field.label}</label>
                        <select
                          className="w-full h-10 px-3 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-medium text-zinc-300 focus:border-zinc-500 outline-none transition-all duration-300"
                          value={importMapping[field.key] || ''}
                          onChange={(e) => setImportMapping(prev => ({ ...prev, [field.key]: e.target.value }))}
                        >
                          <option value="">-- Deactivated --</option>
                          {importHeaders.map(h => (
                            <option key={h.index} value={h.name}>{h.name}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 space-y-4">
                    <Button
                      className="w-full h-12 rounded-xl bg-zinc-50 text-zinc-950 hover:bg-zinc-200 font-bold tracking-tight"
                      onClick={handleImportExecute}
                      disabled={!importMapping.name || importLoading}
                    >
                      <Zap className="h-5 w-5 mr-2" />
                      Execute Ingestion
                    </Button>
                    {!importMapping.name && <p className="text-[10px] text-center text-red-500 font-bold uppercase tracking-wider">Business Name Vector Required</p>}
                  </div>
                </div>
              )}

              {importStep === 2 && (
                <div className="text-center py-12 space-y-6">
                  <div className="relative inline-block">
                    <div className="h-16 w-16 rounded-full border-2 border-zinc-800 flex items-center justify-center animate-pulse">
                      <Database className="h-8 w-8 text-zinc-100" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold text-zinc-100">Synchronizing Data</h3>
                    <p className="text-xs text-zinc-500 uppercase tracking-wider">Merging nodes and auditing duplicates</p>
                  </div>
                </div>
              )}

              {importStep === 3 && (
                <div className="space-y-8 py-4 text-center">
                  <div className="h-16 w-16 rounded-full bg-emerald-500 text-emerald-950 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(16,185,129,0.2)]">
                    <Zap className="h-8 w-8 fill-emerald-950" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-2xl font-black text-white italic tracking-tight">INGESTION COMPLETE</h3>
                    <p className="text-xs text-zinc-500 uppercase tracking-widest">Intelligence core successfully updated</p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl">
                    <div className="space-y-1">
                      <div className="text-lg font-black text-emerald-500 tracking-tighter">{importReport?.imported || 0}</div>
                      <div className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">SECURED</div>
                    </div>
                    <div className="space-y-1 border-x border-zinc-800">
                      <div className="text-lg font-black text-zinc-400 tracking-tighter">{importReport?.skipped || 0}</div>
                      <div className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">CLONED</div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-lg font-black text-red-500 tracking-tighter">{importReport?.invalid || 0}</div>
                      <div className="text-[8px] font-bold text-zinc-600 uppercase tracking-widest">CORRUPT</div>
                    </div>
                  </div>

                  <Button
                    className="w-full h-12 rounded-xl border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-50 hover:bg-zinc-900 uppercase tracking-widest font-black text-[10px]"
                    onClick={() => { setShowImportModal(false); setImportStep(0); }}
                  >
                    Dismiss Grid
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
