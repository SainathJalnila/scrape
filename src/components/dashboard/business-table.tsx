'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { 
  Search, 
  Download, 
  Trash2, 
  MessageSquare, 
  Globe,
  Loader2,
  Table as TableIcon,
  History,
  Filter,
  User,
  Layout
} from 'lucide-react';
import { 
  useReactTable, 
  getCoreRowModel, 
  flexRender, 
  ColumnDef
} from '@tanstack/react-table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { SmartImage } from '@/components/ui/smart-image';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import { Modal } from '@/components/ui/modal';
import { BusinessTimeline } from './business-timeline';
import { useBusinessTable } from '@/context/business-table-context';

interface Business {
  id: number;
  slug: string;
  name: string;
  phone: string | null;
  website: string | null;
  address: string | null;
  rating: number | null;
  city: string | null;
  state: string | null;
  category: string | null;
  source: string | null;
  images?: string[];
  createdAt: string;
}

export function BusinessTable() {
  const {
    businesses, setBusinesses,
    meta, setMeta,
    page, setPage,
    scrollPosition, setScrollPosition,
    search, setSearch,
    locationFilter, setLocationFilter,
    categoryFilter, setCategoryFilter,
    jobIdFilter, setJobIdFilter,
    hasMore, setHasMore
  } = useBusinessTable();

  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [timelineBusinessId, setTimelineBusinessId] = useState<number | null>(null);
  const observerTarget = useRef(null);
  const scrollRestored = useRef(false);

  const fetchData = useCallback(async (isNewSearch = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const currentPage = isNewSearch ? 1 : page;
      const params = new URLSearchParams({
        search,
        location: locationFilter,
        category: categoryFilter,
        jobId: jobIdFilter,
        page: currentPage.toString(),
        limit: '10' // Updated to 10 per batch
      });
      const res = await fetch(`/api/businesses?${params}`);
      const d = await res.json();
      
      // Intentional delay for smooth cinematic loading
      await new Promise(resolve => setTimeout(resolve, 800));

      if (isNewSearch) {
        setBusinesses(d.businesses);
        setPage(2);
      } else {
        setBusinesses([...businesses, ...d.businesses]);
        setPage(currentPage + 1);
      }
      
      setMeta(d.meta);
      setHasMore(d.meta.page < d.meta.totalPages);
    } catch (e) {
      console.error('Fetch failed:', e);
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, categoryFilter, jobIdFilter, page, loading, businesses]);

  // Initial and Search trigger
  useEffect(() => {
    // If we already have businesses and it's NOT a search change, don't refetch
    if (businesses.length > 0 && !scrollRestored.current) {
        // Just restore scroll
        requestAnimationFrame(() => {
          const mainElement = document.querySelector('main');
          if (mainElement) {
              mainElement.scrollTop = scrollPosition;
              scrollRestored.current = true;
          }
        });
        return;
    }
    
    // Only fetch if it's actually a new search or first load
    if (businesses.length === 0) {
        fetchData(true).then(() => {
            scrollRestored.current = true;
        });
    } else {
        scrollRestored.current = true;
    }
  }, []);

  // Search effect
  useEffect(() => {
    if (scrollRestored.current || businesses.length === 0) {
        fetchData(true).then(() => {
            scrollRestored.current = true;
        });
    }
  }, [search, locationFilter, categoryFilter, jobIdFilter]);

  // Track scroll position
  useEffect(() => {
    const mainElement = document.querySelector('main');
    if (!mainElement) return;

    const handleScroll = () => {
      if (scrollRestored.current) {
        setScrollPosition(mainElement.scrollTop);
      }
    };

    mainElement.addEventListener('scroll', handleScroll);
    return () => mainElement.removeEventListener('scroll', handleScroll);
  }, [setScrollPosition]);

  // Infinite Scroll Observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading && scrollRestored.current) {
          fetchData();
        }
      },
      { 
        threshold: 0.1, 
        rootMargin: '100px' // Prefetch data even before visual intersection
      }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [fetchData, hasMore, loading]);

  const exportData = () => {
    const toExport = selectedIds.size > 0 
      ? businesses.filter(b => selectedIds.has(b.id))
      : businesses;
    
    const ws = XLSX.utils.json_to_sheet(toExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Businesses");
    XLSX.writeFile(wb, `export_${new Date().getTime()}.xlsx`);
  };

  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Confirm deletion of ${selectedIds.size} records?`)) return;
    try {
      await fetch('/api/businesses/batch', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setSelectedIds(new Set());
      fetchData(true);
    } catch (e) {
      console.error('Delete failed:', e);
    }
  };

  const logActivity = async (businessId: number, type: string, source: string, content?: string) => {
    try {
      await fetch('/api/timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, type, content, source }),
        keepalive: true
      });
      window.dispatchEvent(new CustomEvent('timeline-updated'));
    } catch (e) {
      console.error('Activity log failed:', e);
    }
  };

  const columns = useMemo<ColumnDef<Business>[]>(() => [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => {
            if (value) {
              const ids = new Set(selectedIds);
              businesses.forEach(b => ids.add(b.id));
              setSelectedIds(ids);
            } else {
              setSelectedIds(new Set());
            }
          }}
          className="translate-y-[2px] border-zinc-300 dark:border-zinc-700 data-[state=checked]:bg-primary"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedIds.has(row.original.id)}
          onCheckedChange={(value) => {
            const next = new Set(selectedIds);
            if (value) next.add(row.original.id);
            else next.delete(row.original.id);
            setSelectedIds(next);
          }}
          className="translate-y-[2px] border-zinc-300 dark:border-zinc-700 data-[state=checked]:bg-primary"
        />
      ),
    },
    {
      accessorKey: "asset",
      header: "Asset",
      cell: ({ row }) => (
        <div className="h-10 w-10 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 overflow-hidden flex items-center justify-center shadow-sm">
          {row.original.images && row.original.images.length > 0 ? (
            <SmartImage 
              src={row.original.images[0]} 
              alt={row.original.name} 
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-[8px] font-bold text-zinc-300 uppercase tracking-tighter opacity-50">NULL</div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "name",
      header: "Enterprise",
      cell: ({ row }) => (
        <div className="space-y-0.5 max-w-[200px]">
          <Link
            href={`/business/${row.original.slug}`}
            className="text-[11px] md:text-[13px] font-black text-foreground hover:text-primary transition-colors block leading-tight truncate uppercase tracking-tight italic"
          >
            {row.original.name}
          </Link>
          {row.original.rating && (
            <div className="flex items-center gap-1 text-[9px] font-semibold text-amber-500 italic">
              ★ {row.original.rating.toFixed(1)}
            </div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "contact",
      header: "Connectivity",
      cell: ({ row }) => (
        <div className="space-y-1.5 min-w-[120px]">
          {row.original.phone ? (
            <>
              <a href={`tel:${row.original.phone}`} onClick={() => logActivity(row.original.id, 'CALL', 'SYSTEM', 'Calling initiate')} className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400 hover:text-primary block font-mono">
                {row.original.phone}
              </a>
              <a 
                href={`https://wa.me/${row.original.phone.replace(/\D/g, '')}`} 
                target="_blank" 
                onClick={() => logActivity(row.original.id, 'WHATSAPP', 'SYSTEM', 'WhatsApp message sent')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 border border-emerald-500/20 text-[8px] font-black uppercase tracking-widest transition-all hover:bg-emerald-500 hover:text-white"
              >
                <MessageSquare className="h-2.5 w-2.5" />
                Signal
              </a>
            </>
          ) : (
            <span className="text-[9px] text-zinc-300 dark:text-zinc-800 font-black uppercase tracking-widest">Offline</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "website",
      header: "Digital Node",
      cell: ({ row }) => (
        row.original.website ? (
          <a
            href={row.original.website.startsWith('http') ? row.original.website : `https://${row.original.website}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[9px] font-black uppercase tracking-widest hover:scale-105 transition-transform shadow-lg"
          >
            <Globe className="h-2.5 w-2.5" />
            Entry
          </a>
        ) : (
          <span className="text-[8px] text-zinc-300 dark:text-zinc-800 font-black uppercase tracking-tighter italic">No Path</span>
        )
      ),
    },
    {
      accessorKey: "category",
      header: "Classification",
      cell: ({ row }) => (
        <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[8px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest whitespace-nowrap italic">
          {row.original.category || 'UNK'}
        </span>
      ),
    },
    {
      accessorKey: "location",
      header: "Sector",
      cell: ({ row }) => (
        <div className="space-y-0.5 max-w-[150px]">
          <span className="text-[10px] text-zinc-600 dark:text-zinc-300 font-bold truncate block">{row.original.address || '—'}</span>
          <div className="text-[8px] text-zinc-400 dark:text-zinc-600 uppercase tracking-widest font-black italic">
            {row.original.city && `${row.original.city}, `}{row.original.state || ''}
          </div>
        </div>
      ),
    },
    {
      id: "actions",
      header: "Interactions",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setTimelineBusinessId(row.original.id)}
            className="h-8 px-3 bg-zinc-100 dark:bg-zinc-900 hover:bg-primary hover:text-white text-zinc-600 dark:text-zinc-400 text-[9px] font-black uppercase tracking-widest border border-zinc-200 dark:border-zinc-800 rounded-lg transition-all"
          >
            <History className="mr-1.5 h-3 w-3" />
            Timeline
          </Button>
          <Link href={`/business/${row.original.slug}`}>
            <Button
              size="sm"
              className="h-8 px-3 bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-primary dark:hover:bg-primary transition-all rounded-lg text-[9px] font-black uppercase tracking-widest shadow-md"
            >
              <User className="mr-1.5 h-3 w-3" />
              Entity
            </Button>
          </Link>
        </div>
      ),
    },
  ], [selectedIds, businesses]);

  const table = useReactTable({
    data: businesses,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800 shadow-2xl bg-white dark:bg-[#080404]">
        <CardHeader className="p-8 pb-4 border-0">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-xl">
                <Layout className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                   <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                   <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary italic">Live Grid Stream</span>
                </div>
                <CardTitle className="text-xl font-black text-foreground uppercase tracking-tight italic">Enterprise Matrix</CardTitle>
                <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mt-1">
                   {meta?.total || 0} Synced Data Entities Available
                </CardDescription>
              </div>
            </div>
            
            <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
               {/* Explicit Loader for data refresh/initial load */}
              {loading && businesses.length === 0 && (
                <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-xl">
                   <Loader2 className="h-4 w-4 animate-spin text-primary" />
                   <span className="text-[9px] font-black uppercase tracking-widest text-primary italic">Connecting...</span>
                </div>
              )}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={exportData}
                className="h-10 px-6 border-emerald-500/20 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                Export Bulk
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={deleteSelected}
                disabled={selectedIds.size === 0}
                className="h-10 px-6 border-rose-500/20 text-rose-600 dark:text-rose-500 hover:bg-rose-500 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Purge Data
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-zinc-50 dark:bg-[#0c0c0e] border-y border-zinc-100 dark:border-zinc-800/50">
            <div className="relative group">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400 group-focus-within:text-primary" />
              <Input
                placeholder="Tactical Filter..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all focus:ring-4 focus:ring-primary/10 shadow-sm"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <select
                value={jobIdFilter}
                onChange={(e) => setJobIdFilter(e.target.value)}
                className="w-full h-11 pl-10 pr-4 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 shadow-sm appearance-none transition-all"
              >
                <option value="">Protocol: All</option>
                {meta?.jobStats && meta.jobStats.map((stat) => (
                  <option key={stat.jobId} value={stat.jobId}>
                    Job: {format(new Date(stat.createdAt), 'MMM dd // HH:mm')}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-11 px-4 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 shadow-sm"
            >
              <option value="">Class: All</option>
              {meta?.filters?.categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="h-11 px-4 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 shadow-sm"
            >
              <option value="">Sector: All</option>
              {meta?.filters?.locations.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto min-h-[500px]">
            <table className="w-full text-left border-collapse">
              <thead>
                {table.getHeaderGroups().map(headerGroup => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <th 
                        key={header.id} 
                        className="p-6 text-[9px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.2em] border-b border-zinc-100 dark:border-zinc-800/50"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row, i) => (
                  <tr 
                    key={row.id} 
                    className={cn(
                      "group hover:bg-zinc-50/50 dark:hover:bg-zinc-900/10 transition-all border-b border-dashed border-zinc-100 dark:border-zinc-800/50 animate-in fade-in slide-in-from-bottom-2 duration-700",
                      selectedIds.has(row.original.id) && "bg-primary/5"
                    )}
                    style={{ animationDelay: `${(i % 10) * 50}ms` }}
                  >
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="p-6">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination Sentinel */}
            <div ref={observerTarget} className="h-48 w-full flex items-center justify-center border-t border-dashed border-zinc-100 dark:border-zinc-800/20">
              <div className="flex flex-col items-center gap-6">
                {loading ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                      <div className="absolute inset-0 bg-primary/20 blur-3xl animate-pulse" />
                      <Loader2 className="h-8 w-8 animate-spin text-primary relative" />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                       <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 italic">Bridging Signal Nodes</span>
                       <span className="text-[12px] font-black text-foreground italic">
                         {businesses.length} / {meta?.total || 0}
                       </span>
                    </div>
                  </div>
                ) : (
                  <>
                  {!hasMore && businesses.length > 0 ? (
                    <div className="flex flex-col items-center gap-4">
                       <div className="flex flex-col items-center gap-1">
                          <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300 dark:text-zinc-800 italic">Full Payload Synchronized</span>
                          <span className="text-[14px] font-black text-foreground italic tracking-tighter">
                            {businesses.length} OF {meta?.total || 0} ASSETS LOADED
                          </span>
                       </div>
                       <div className="h-1.5 w-32 bg-zinc-100 dark:bg-zinc-900 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800">
                          <div className="h-full w-full bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.6)]" />
                       </div>
                    </div>
                  ) : (
                    businesses.length > 0 && (
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">
                           {businesses.length} / {meta?.total || 0} Nodes Buffered
                        </span>
                        <div className="h-1 w-24 bg-zinc-100 dark:bg-zinc-900 rounded-full overflow-hidden">
                           <div className="h-full bg-primary/30 animate-shimmer" style={{ width: `${(businesses.length / (meta?.total || 1)) * 100}%` }} />
                        </div>
                      </div>
                    )
                  )}
                  </>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Modal 
        isOpen={!!timelineBusinessId} 
        onClose={() => setTimelineBusinessId(null)}
        title="Asset Intelligence Timeline"
        description="Full lifecycle history and manual interaction logs"
      >
        {timelineBusinessId && <BusinessTimeline businessId={timelineBusinessId} />}
      </Modal>
    </div>
  );
}


