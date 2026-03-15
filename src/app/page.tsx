'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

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
    jobStats?: Array<{ jobId: string; count: number }>;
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
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
  </svg>
);
const IconTable = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>
  </svg>
);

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
  const [importHeaders, setImportHeaders] = useState<Array<{index: number, name: string}>>([]);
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

  const progressPct = jobProgress ? Math.min(100, Math.round((jobProgress.saved / Math.max(jobProgress.total, 1)) * 100)) : 0;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Header */}
      <header style={{
        background: 'rgba(10,10,15,0.9)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border)',
        position: 'sticky', top: 0, zIndex: 100,
        padding: '0 24px',
      }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 8,
              background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <IconZap />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>YP Scraper</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Yellow Pages Intelligence</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontSize: 13 }}>
              <IconDatabase />
              <span style={{ color: 'var(--accent-light)', fontWeight: 600, fontSize: 16 }}>{totalSaved.toLocaleString()}</span>
              <span>records</span>
            </div>
            <button
              onClick={handleLogout}
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                color: '#ef4444',
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
              onMouseOver={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'}
              onMouseOut={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1400, margin: '0 auto', padding: '32px 24px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1, marginBottom: 12 }}>
            <span className="gradient-text">Yellow Pages</span>
            <br />
            <span style={{ color: 'var(--text-primary)' }}>Business Scraper</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 16, maxWidth: 480, margin: '0 auto' }}>
            Enter a service category and location to scrape business data directly into your Supabase database.
          </p>
        </div>

        {/* Scrape Card */}
        <div className="gradient-border" style={{ maxWidth: 800, margin: '0 auto 48px' }}>
          <div style={{ padding: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24 }}>
              <div className="pulse-dot" />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                {scraping ? 'SCRAPING IN PROGRESS' : 'NEW SCRAPE JOB'}
              </span>
            </div>

            <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Service / Category
                </label>
                <input
                  className="input-field"
                  placeholder="e.g. car services, cafes, dentist..."
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  disabled={scraping}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Location
                </label>
                <input
                  className="input-field"
                  placeholder="e.g. Mumbai, San Diego CA, New York..."
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  disabled={scraping}
                  onKeyDown={e => { if (e.key === 'Enter' && !scraping) handleScrape(); }}
                />
              </div>
            </div>

            <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Max Records
                </label>
                <select className="input-field" value={limit} onChange={e => setLimit(e.target.value)} disabled={scraping}>
                  <option value="10">10 records</option>
                  <option value="25">25 records</option>
                  <option value="50">50 records</option>
                  <option value="100">100 records</option>
                  <option value="200">200 records</option>
                  <option value="500">500 records</option>
                  <option value="5000">5000 records</option>
                </select>
                {parseInt(limit) > 200 && (
                  <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent-light)', fontSize: 11, fontWeight: 600 }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', animation: 'pulse 2s infinite' }} />
                    Pro Scaling Active (Grid Search & Rotation)
                  </div>
                )}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Source
                </label>
                <select
                  className="input-field"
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
            <div style={{ display: 'flex', gap: 24, marginBottom: 20, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: scraping ? 'not-allowed' : 'pointer', opacity: scraping ? 0.5 : 1 }}>
                <div
                  onClick={() => !scraping && setRequireWebsite(v => !v)}
                  style={{
                    width: 38, height: 20, borderRadius: 10,
                    background: requireWebsite ? 'var(--accent)' : 'var(--border)',
                    position: 'relative', transition: 'background 0.2s', cursor: 'pointer', flexShrink: 0,
                  }}
                >
                  <div style={{
                    position: 'absolute', top: 3, left: requireWebsite ? 20 : 3,
                    width: 14, height: 14, borderRadius: '50%', background: 'white',
                    transition: 'left 0.2s',
                  }} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
                  Website Only
                  <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)' }}>Skip businesses without a website</span>
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: scraping ? 'not-allowed' : 'pointer', opacity: scraping ? 0.5 : 1 }}>
                <div
                  onClick={() => !scraping && setScrapeReviews(v => !v)}
                  style={{
                    width: 38, height: 20, borderRadius: 10,
                    background: scrapeReviews ? '#10b981' : 'var(--border)',
                    position: 'relative', transition: 'background 0.2s', cursor: 'pointer', flexShrink: 0,
                  }}
                >
                  <div style={{
                    position: 'absolute', top: 3, left: scrapeReviews ? 20 : 3,
                    width: 14, height: 14, borderRadius: '50%', background: 'white',
                    transition: 'left 0.2s',
                  }} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
                  Scrape Reviews
                  <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)' }}>Slower — extracts all customer reviews</span>
                </span>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                className="btn-primary"
                style={{ flex: 1, padding: '14px 20px', fontSize: 15 }}
                onClick={handleScrape}
                disabled={scraping || !category.trim() || !location.trim()}
              >
                {scraping ? (
                  <>
                    <IconRefresh className="spin" />
                    Scraping...
                  </>
                ) : (
                  <>
                    <IconZap />
                    Start Scraping
                  </>
                )}
              </button>

              {scraping && (
                <button
                  className="btn-secondary"
                  style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.2)',
                    color: '#ef4444',
                    padding: '14px 24px',
                    fontSize: 15,
                    fontWeight: 700
                  }}
                  onClick={handleStop}
                >
                  Stop
                </button>
              )}
            </div>

            {/* Progress */}
            {jobProgress && (
              <div className="fade-in" style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{
                    fontSize: 12, color: jobProgress.status === 'error' ? 'var(--error)' :
                      jobProgress.status === 'done' ? 'var(--success)' :
                        jobProgress.status === 'cancelled' ? '#ef4444' : 'var(--text-secondary)',
                    maxWidth: '70%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {jobProgress.current}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', display: 'flex', gap: 12 }}>
                    <span>{jobProgress.saved} / {jobProgress.total}</span>
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${progressPct}%`,
                      background: jobProgress.status === 'error' ? 'var(--error)' :
                        jobProgress.status === 'done' ? 'var(--success)' :
                          jobProgress.status === 'cancelled' ? '#ef4444' : undefined,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'Total Records', value: data?.meta?.total?.toLocaleString() ?? '0', color: '#6366f1' },
            { label: 'Categories', value: data?.meta?.filters?.categories?.length?.toString() ?? '0', color: '#a78bfa' },
            { label: 'Locations', value: data?.meta?.filters?.locations?.length?.toString() ?? '0', color: '#38bdf8' },
            { label: 'Sources', value: data?.meta?.filters?.sources?.length?.toString() ?? '0', color: '#10b981' },
          ].map((stat) => (
            <div className="stat-card" key={stat.label}>
              <div style={{ fontSize: 28, fontWeight: 800, color: stat.color, marginBottom: 4 }}>{stat.value}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Filters + Table Container */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden' }}>
          {/* Filter Bar */}
          <div className="filter-bar" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', marginRight: 4 }}>
              <IconFilter />
              <span style={{ fontSize: 12, fontWeight: 500 }}>Filters</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
              <div style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                <IconSearch />
              </div>
              <input
                className="input-field"
                style={{ paddingLeft: 34, padding: '8px 14px 8px 34px', fontSize: 13 }}
                placeholder="Search name, address..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="filter-group">
              <label>Category</label>
              <select
                className="select-input"
                value={filterCategory}
                onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
              >
                <option value="">All Categories</option>
                {data?.meta?.filters?.categories?.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>Location</label>
              <select
                className="select-input"
                value={filterLocation}
                onChange={(e) => { setFilterLocation(e.target.value); setPage(1); }}
              >
                <option value="">All Locations</option>
                {data?.meta?.filters?.locations?.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            
            <select
              className="input-field"
              style={{ width: 140, padding: '8px 36px 8px 12px', fontSize: 13 }}
              value={filterSource}
              onChange={e => { setFilterSource(e.target.value); setPage(1); }}
            >
              <option value="">All Sources</option>
              {data?.meta?.filters?.sources?.map(s => <option key={s} value={s}>{s}</option>)}
            </select>

            <select
              className="input-field"
              style={{ width: 140, padding: '8px 36px 8px 12px', fontSize: 13 }}
              value={filterJobId}
              onChange={e => { setFilterJobId(e.target.value); setPage(1); }}
            >
              <option value="">All Jobs</option>
              {data?.meta?.jobStats?.map(stat => (
                <option key={stat.jobId} value={stat.jobId}>
                  Job {stat.jobId.substring(0, 4)} ({stat.count})
                </option>
              ))}
            </select>

            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: 12 }} onClick={fetchBusinesses}>
              <IconRefresh className={loading ? 'spin' : undefined} />
              Refresh
            </button>
            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: 12 }} onClick={exportExcel}>
              <IconDownload />
              Export Excel
            </button>
            <button className="btn-primary" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => setShowImportModal(true)}>
              <IconUpload />
              Import Excel
            </button>
          </div>

          <div style={{ padding: '16px 20px' }}>
            {/* Bulk Actions Bar */}
            {selectedIds.size > 0 && (
              <div className="fade-in" style={{
                background: 'rgba(99, 102, 241, 0.1)',
                border: '1px solid var(--accent)',
                borderRadius: 12,
                padding: '12px 20px',
                marginBottom: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ background: 'var(--accent)', color: 'white', padding: '2px 8px', borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
                    {selectedIds.size}
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Selected Records</span>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    onClick={handleBulkDownload}
                    className="btn-secondary"
                    style={{ padding: '8px 16px', fontSize: 13 }}
                  >
                    Download CSV
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    className="btn-secondary"
                    style={{ padding: '8px 16px', fontSize: 13, color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  >
                    Delete Selected
                  </button>
                </div>
              </div>
            )}

            {/* Table Section */}
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <IconRefresh className="spin" />
                  <div style={{ marginTop: 12, fontSize: 14 }}>Loading records...</div>
                </div>
              ) : !data?.businesses?.length ? (
                <div style={{ padding: '80px 20px', textAlign: 'center' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>No records found</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Start a scrape job above to collect business data.</div>
                </div>
              ) : (
                <>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>
                          <input
                            type="checkbox"
                            checked={data?.businesses && selectedIds.size === data.businesses.length && data.businesses.length > 0}
                            onChange={toggleAll}
                            style={{ cursor: 'pointer' }}
                          />
                        </th>
                        <th style={{ width: 60 }}>ID</th>
                        <th>Business Name</th>
                        <th>Phone</th>
                        <th>Address</th>
                        <th>City</th>
                        <th>State</th>
                        <th>Rating</th>
                        <th>Category</th>
                        <th>Location</th>
                        <th>Source</th>
                        <th>Website</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.businesses.map((b) => (
                        <tr key={b.id} className="fade-in" style={{
                          background: selectedIds.has(b.id) ? 'rgba(99, 102, 241, 0.05)' : 'transparent'
                        }}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(b.id)}
                              onChange={() => toggleSelection(b.id)}
                              style={{ cursor: 'pointer' }}
                            />
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{b.id}</td>
                          <td>
                            {b.slug ? (
                              <a
                                href={`/business/${b.slug}`}
                                style={{ fontWeight: 600, color: 'var(--accent-light)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block', textDecoration: 'none' }}
                                title={`View profile for ${b.name}`}
                              >
                                {b.name}
                              </a>
                            ) : (
                              <div style={{ fontWeight: 600, color: 'var(--text-primary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {b.name}
                              </div>
                            )}
                          </td>
                          <td>
                            {b.phone ? (
                              <a href={`tel:${b.phone}`} className="phone-link">{b.phone}</a>
                            ) : '—'}
                          </td>
                          <td style={{ color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {b.address || '—'}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>{b.city || '—'}</td>
                          <td>{b.state || '—'}</td>
                          <td>
                            {b.rating ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <span style={{ color: '#f59e0b' }}>★</span>
                                <span style={{ fontWeight: 600 }}>{b.rating.toFixed(1)}</span>
                              </div>
                            ) : '—'}
                          </td>
                          <td>
                            {b.category ? <span className="tag">{b.category}</span> : '—'}
                          </td>
                          <td style={{ color: 'var(--text-secondary)' }}>{b.location || '—'}</td>
                          <td>
                            {b.source ? (
                              <span style={{ fontSize: 11, color: b.source.includes('.in') ? '#10b981' : '#6366f1', fontWeight: 500 }}>
                                {b.source}
                              </span>
                            ) : '—'}
                          </td>
                          <td>
                            {b.website ? (
                              <a
                                href={b.website.startsWith('http') ? b.website : `https://${b.website}`}
                                target="_blank"
                                rel="noreferrer noopener"
                                style={{ color: 'var(--accent-light)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
                              >
                                Visit
                              </a>
                            ) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {(data?.meta?.totalPages || 0) > 1 && (
                    <div style={{ padding: '16px 0', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
                      <span className="pagination-info" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, data?.meta?.total || 0)} of {(data?.meta?.total || 0).toLocaleString()} results
                      </span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => setPage(p => Math.max(1, p - 1))}
                          disabled={page === 1}
                        >
                          ← Prev
                        </button>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          {Array.from({ length: Math.min(5, data?.meta?.totalPages || 0) }, (_, i) => {
                            const p = Math.max(1, Math.min((data?.meta?.totalPages || 1) - 4, page - 2)) + i;
                            return (
                              <button
                                key={p}
                                onClick={() => setPage(p)}
                                style={{
                                  width: 32, height: 32, borderRadius: 6, border: '1px solid',
                                  borderColor: p === page ? 'var(--accent)' : 'var(--border)',
                                  background: p === page ? 'var(--accent)' : 'transparent',
                                  color: p === page ? 'white' : 'var(--text-secondary)',
                                  cursor: 'pointer', fontSize: 12, fontWeight: 600,
                                }}
                              >
                                {p}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => setPage(p => Math.min(data?.meta?.totalPages || 0, p + 1))}
                          disabled={page === (data?.meta?.totalPages || 0)}
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer style={{ padding: '24px', textAlign: 'center', borderTop: '1px solid var(--border)', marginTop: 48 }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          YP Scraper © {new Date().getFullYear()} · Built with Next.js + Prisma + Supabase
        </span>
      </footer>

      {/* Import Modal */}
      {showImportModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: 20
        }}>
          <div className="fade-in" style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 20, width: '100%', maxWidth: 500, overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
          }}>
            {/* Modal Header */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <IconTable />
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Import Business Data</h2>
              </div>
              <button 
                onClick={() => { if (!importLoading) { setShowImportModal(false); setImportStep(0); } }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 20 }}
              >
                &times;
              </button>
            </div>

            <div style={{ padding: 24 }}>
              {importStep === 0 && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ 
                    width: 56, height: 56, borderRadius: '50%', background: 'rgba(99, 102, 241, 0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
                    color: 'var(--accent)'
                  }}>
                    <IconUpload />
                  </div>
                  <h3 style={{ marginBottom: 4, fontSize: 18 }}>Upload File</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 24 }}>
                    Select an .xlsx or .csv file to import records.
                  </p>
                  
                  <input 
                    type="file" 
                    accept=".xlsx,.xls,.csv" 
                    onChange={(e) => e.target.files?.[0] && handleImportAnalyze(e.target.files[0])}
                    style={{ display: 'none' }}
                    id="file-upload"
                  />
                  <label 
                    htmlFor="file-upload"
                    className="btn-primary"
                    style={{ display: 'inline-flex', cursor: 'pointer', width: '100%', justifyContent: 'center', padding: '12px' }}
                  >
                    {importLoading ? <IconRefresh className="spin" /> : <IconSearch />}
                    {importLoading ? 'Analyzing...' : 'Browse Files'}
                  </label>
                </div>
              )}

              {importStep === 1 && (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 11, color: 'var(--accent-light)', fontWeight: 700, letterSpacing: '0.05em', marginBottom: 4 }}>STEP 2: FIELD MAPPING</div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>Map Columns to Fields</h3>
                  </div>
                  
                  <div style={{ maxHeight: 300, overflowY: 'auto', marginBottom: 20, paddingRight: 4, display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                      <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{field.label}</label>
                        <select 
                          className="select-input"
                          style={{ width: '100%' }}
                          value={importMapping[field.key] || ''}
                          onChange={(e) => setImportMapping(prev => ({ ...prev, [field.key]: e.target.value }))}
                        >
                          <option value="">-- Unmapped --</option>
                          {importHeaders.map(h => (
                            <option key={h.index} value={h.name}>{h.name}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <button 
                    className="btn-primary" 
                    style={{ width: '100%', padding: '12px' }}
                    onClick={handleImportExecute}
                    disabled={!importMapping.name || importLoading}
                  >
                    {importLoading ? <IconRefresh className="spin" /> : <IconZap />}
                    {importLoading ? 'Processing...' : 'Start Import'}
                  </button>
                  {!importMapping.name && <div style={{ fontSize: 11, color: '#ef4444', textAlign: 'center', marginTop: 8 }}>* Business Name is required to start import</div>}
                </div>
              )}

              {importStep === 2 && (
                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                  <IconRefresh className="spin" style={{ width: 40, height: 40, color: 'var(--accent)', marginBottom: 16 }} />
                  <h3 style={{ fontSize: 18 }}>Importing...</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Processing batches and removing duplicates.</p>
                </div>
              )}

              {importStep === 3 && (
                <div>
                  <div style={{ textAlign: 'center', marginBottom: 20 }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>✨</div>
                    <h3 style={{ fontSize: 18 }}>Import Complete</h3>
                  </div>
                  
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, padding: 16, marginBottom: 20 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
                      <div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981' }}>{importReport?.imported || 0}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>IMPORTED</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-light)' }}>{importReport?.skipped || 0}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>DUPLICATES</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: '#ef4444' }}>{importReport?.invalid || 0}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>INVALID</div>
                      </div>
                    </div>
                  </div>

                  <button 
                    className="btn-secondary" 
                    style={{ width: '100%', padding: '12px' }}
                    onClick={() => { setShowImportModal(false); setImportStep(0); }}
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
