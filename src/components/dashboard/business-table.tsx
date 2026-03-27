'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { 
  Search, 
  MapPin, 
  Database, 
  Download, 
  Trash2, 
  MessageSquare, 
  Globe,
  ArrowRight,
  Loader2,
  Table as TableIcon,
  History,
  ChevronDown,
  ArrowUpDown,
  Filter,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';
import { 
  useReactTable, 
  getCoreRowModel, 
  flexRender, 
  getSortedRowModel, 
  SortingState, 
  getPaginationRowModel,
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

interface ApiResponse {
  businesses: Business[];
  meta: {
    total: number;
    filters: {
      categories: string[];
      locations: string[];
      sources: string[];
      jobIds: string[];
    };
    jobStats: {
      [id: string]: {
        createdAt: string;
        count: number;
      };
    };
  };
}

export function BusinessTable() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [jobIdFilter, setJobIdFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [timelineBusinessId, setTimelineBusinessId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        location: locationFilter,
        category: categoryFilter,
        jobId: jobIdFilter,
        page: page.toString(),
        limit: '50'
      });
      const res = await fetch(`/api/businesses?${params}`);
      const d = await res.json();
      setData(d);
    } catch (e) {
      console.error('Fetch failed:', e);
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, categoryFilter, jobIdFilter, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportData = () => {
    if (!data) return;
    const toExport = selectedIds.size > 0 
      ? data.businesses.filter(b => selectedIds.has(b.id))
      : data.businesses;
    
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
      fetchData();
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
            table.toggleAllPageRowsSelected(!!value);
            if (value) {
              const ids = new Set(selectedIds);
              data?.businesses.forEach(b => ids.add(b.id));
              setSelectedIds(ids);
            } else {
              const ids = new Set(selectedIds);
              data?.businesses.forEach(b => ids.delete(b.id));
              setSelectedIds(ids);
            }
          }}
          className="translate-y-[2px] border-zinc-300 dark:border-zinc-700 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected() || selectedIds.has(row.original.id)}
          onCheckedChange={(value) => {
            row.toggleSelected(!!value);
            const next = new Set(selectedIds);
            if (value) next.add(row.original.id);
            else next.delete(row.original.id);
            setSelectedIds(next);
          }}
          className="translate-y-[2px] border-zinc-300 dark:border-zinc-700 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
        />
      ),
      enableSorting: false,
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
            className="text-[11px] md:text-sm font-bold text-foreground hover:text-primary transition-colors block leading-tight truncate uppercase tracking-tight"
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
              <a href={`tel:${row.original.phone}`} onClick={() => logActivity(row.original.id, 'CALL', 'SYSTEM', 'Calling initiate')} className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-primary block font-mono">
                {row.original.phone}
              </a>
              <a 
                href={`https://wa.me/${row.original.phone.replace(/\D/g, '')}`} 
                target="_blank" 
                onClick={() => logActivity(row.original.id, 'WHATSAPP', 'SYSTEM', 'WhatsApp message sent')}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 border border-emerald-500/20 text-[8px] font-bold uppercase tracking-widest transition-colors hover:bg-emerald-500 hover:text-white"
              >
                <MessageSquare className="h-2.5 w-2.5" />
                WhatsApp
              </a>
            </>
          ) : (
            <span className="text-[9px] text-zinc-300 dark:text-zinc-800 font-bold uppercase">Disconnected</span>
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
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[9px] font-black uppercase tracking-widest hover:scale-105 transition-transform shadow-lg shadow-zinc-950/20 dark:shadow-white/10"
          >
            <Globe className="h-2.5 w-2.5" />
            Entry
          </a>
        ) : (
          <span className="text-[8px] text-zinc-300 dark:text-zinc-800 font-black uppercase tracking-tighter italic">Offline</span>
        )
      ),
    },
    {
      accessorKey: "category",
      header: "Classification",
      cell: ({ row }) => (
        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[8px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.1em] whitespace-nowrap">
          {row.original.category || 'UNK'}
        </span>
      ),
    },
    {
      accessorKey: "location",
      header: "Geographic Sector",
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
      accessorKey: "source",
      header: "Origin",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
           <div className="h-1.5 w-1.5 rounded-full bg-primary" />
           <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">
            {row.original.source}
          </span>
        </div>
      ),
    },
    {
      id: "actions",
      header: "Interface",
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTimelineBusinessId(row.original.id)}
            className="h-8 w-8 text-zinc-400 hover:bg-primary/10 hover:text-primary transition-all active:scale-90"
          >
            <History className="h-3.5 w-3.5" />
          </Button>
          <Link href={`/business/${row.original.slug}`}>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-zinc-400 hover:bg-zinc-950/10 dark:hover:bg-white/10 hover:text-foreground transition-all active:scale-90"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      ),
    },
  ], [selectedIds, data]);

  const table = useReactTable({
    data: data?.businesses || [],
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <div className="space-y-6">
      <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800 shadow-2xl bg-white dark:bg-zinc-950">
        <CardHeader className="p-8 pb-4 border-0">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-xl">
                <TableIcon className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                   <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                   <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary italic">Live Asset Grid</span>
                </div>
                <CardTitle className="text-xl font-bold text-foreground uppercase tracking-tight italic">Intelligence Repository</CardTitle>
                <CardDescription className="text-[10px] font-bold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest mt-1">Foundational data matrix ({data?.meta?.total || 0} nodes)</CardDescription>
              </div>
            </div>
            
            <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={exportData}
                className="h-10 px-6 border-emerald-500/20 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500 hover:text-white text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg shadow-emerald-500/10 active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                Export Payload
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={deleteSelected}
                disabled={selectedIds.size === 0}
                className="h-10 px-6 border-rose-500/20 text-rose-600 dark:text-rose-500 hover:bg-rose-500 hover:text-white text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg shadow-rose-500/10 active:scale-95 disabled:opacity-20 translate-x-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Purge Selected
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-zinc-50 dark:bg-zinc-900 border-y border-zinc-100 dark:border-zinc-800">
            <div className="relative group">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-primary" />
              <Input
                placeholder="Tactical Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-semibold uppercase tracking-widest transition-all focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400 pointer-events-none" />
              <select
                value={jobIdFilter}
                onChange={(e) => setJobIdFilter(e.target.value)}
                className="w-full h-11 pl-10 pr-4 bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm appearance-none transition-all"
              >
                <option value="">Mission: ALL</option>
                {data?.meta?.jobStats && Object.entries(data.meta.jobStats).map(([id, stat]) => (
                  <option key={id} value={id}>
                   {format(new Date(stat.createdAt), 'MMM dd // HH:mm')} — {stat.count} Saved
                  </option>
                ))}
              </select>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-11 px-4 bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm appearance-none transition-all cursor-pointer"
            >
              <option value="">Classification: ALL</option>
              {data?.meta?.filters?.categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="h-11 px-4 bg-white dark:bg-black border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary shadow-sm appearance-none transition-all cursor-pointer"
            >
              <option value="">Sector: ALL</option>
              {data?.meta?.filters?.locations.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto min-h-[400px]">
            {loading ? (
              <div className="h-[500px] flex flex-col items-center justify-center gap-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/20 blur-3xl animate-pulse" />
                  <Loader2 className="h-12 w-12 animate-spin text-primary relative" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 dark:text-zinc-600 italic">Accessing grid data streams...</span>
              </div>
            ) : (
              <div className="p-4 pt-2">
                <table className="w-full text-left border-collapse">
                  <thead>
                    {table.getHeaderGroups().map(headerGroup => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map(header => (
                          <th 
                            key={header.id} 
                            className="p-6 pb-4 text-[9px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.2em] border-b border-zinc-100 dark:border-zinc-800/50"
                          >
                            <div 
                              className={cn(
                                "flex items-center gap-2",
                                header.column.getCanSort() ? "cursor-pointer select-none hover:text-foreground transition-colors" : ""
                              )}
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {header.column.getCanSort() && (
                                <ArrowUpDown className="h-2.5 w-2.5 opacity-50" />
                              )}
                            </div>
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map(row => (
                      <tr 
                        key={row.id} 
                        className={cn(
                          "group hover:bg-zinc-50/80 dark:hover:bg-zinc-900/30 transition-all duration-300 border-b border-dashed border-zinc-100 dark:border-zinc-800/80",
                          row.getIsSelected() && "bg-primary/5"
                        )}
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
              </div>
            )}
          </div>
          
          <div className="p-6 border-t border-zinc-100 dark:border-zinc-800/50 bg-white/50 dark:bg-black/20 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
              <div>
                Showing <span className="text-foreground font-black">{table.getRowModel().rows.length}</span> of <span className="text-foreground font-black">{data?.meta?.total || 0}</span> targets
              </div>
              <div className="flex items-center gap-2">
                <span className="opacity-50">Sector Density:</span>
                <div className="flex gap-0.5">
                  {[1,2,3,4,5].map(v => (
                    <div key={v} className={cn("h-3 w-1.5 rounded-sm", v <= 3 ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800")} />
                  ))}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-9 w-9 p-0 rounded-lg border-zinc-200 dark:border-zinc-800 active:scale-90 transition-transform"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="px-4 text-[11px] font-black text-foreground">
                Matrix Frame {page}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => p + 1)}
                disabled={!data?.businesses || data.businesses.length < 50}
                className="h-9 w-9 p-0 rounded-lg border-zinc-200 dark:border-zinc-800 active:scale-90 transition-transform"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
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
