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
  Layout,
  MoreVertical,
  Zap,
  Phone,
  Sparkles,
  Bot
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
import { DirectWhatsAppModal } from '@/components/dashboard/direct-whatsapp-modal';
import { AICheckMessageModal } from '@/components/dashboard/ai-check-message-modal';
import { BusinessTimeline } from './business-timeline';
import { useBusinessTable } from '@/context/business-table-context';
import { BusinessContactActions } from './business-actions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  status: string;
  location: string | null;
  leadStatus: string | null;
  pipelineStage?: string | null;
  leadValue: number | null;
  priority: string | null;
  whatsappStatus?: string | null;
  whatsappCheckedAt?: string | null;
  whatsappCheckError?: string | null;
  businessScore?: number | null;
  opportunity?: string | null;
  message?: string | null;
  isHotLead?: boolean | null;
  images?: string[];
  createdAt: string;
}

function WhatsAppStatusBadge({
  business,
  onUpdated,
}: {
  business: Business;
  onUpdated: (id: number, status: string, checkedAt: string, error?: string) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<string>(business.whatsappStatus || 'UNKNOWN');

  useEffect(() => {
    setStatus(business.whatsappStatus || 'UNKNOWN');
  }, [business.whatsappStatus]);

  const handleVerify = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!business.phone || checking) return;
    setChecking(true);
    try {
      const res = await fetch(`/api/leads/${business.id}/whatsapp-availability`, { method: 'POST' });
      const data = await res.json();
      const newStatus = data.status || data.data?.status;
      const checkedAt = data.checkedAt || data.data?.checkedAt;
      const error = data.error || data.data?.error;
      if (newStatus) {
        setStatus(newStatus);
        onUpdated(business.id, newStatus, checkedAt, error);
      }
    } catch (err) {
      console.error('WhatsApp verify failed:', err);
    } finally {
      setChecking(false);
    }
  };

  if (!business.phone) {
    return (
      <span className="text-[8px] font-semibold text-zinc-400 dark:text-zinc-600 uppercase tracking-widest italic">
        No Phone
      </span>
    );
  }

  if (checking) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-500 border border-blue-500/20">
        <Loader2 className="h-2.5 w-2.5 animate-spin" />
        Checking
      </span>
    );
  }

  switch (status) {
    case 'AVAILABLE':
      return (
        <button
          type="button"
          onClick={handleVerify}
          title="Verified Available on WhatsApp (Click to re-verify)"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-all cursor-pointer shadow-sm"
        >
          <span>🟢</span>
          <span>Available</span>
        </button>
      );
    case 'NOT_AVAILABLE':
      return (
        <button
          type="button"
          onClick={handleVerify}
          title="Verified Not Available on WhatsApp (Click to re-verify)"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 transition-all cursor-pointer shadow-sm"
        >
          <span>🔴</span>
          <span>Not Available</span>
        </button>
      );
    case 'CHECK_FAILED':
      return (
        <button
          type="button"
          onClick={handleVerify}
          title={business.whatsappCheckError || 'Check Failed (Click to retry verification)'}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer shadow-sm"
        >
          <span>⚠️</span>
          <span>Check Failed</span>
        </button>
      );
    case 'UNKNOWN':
    default:
      return (
        <button
          type="button"
          onClick={handleVerify}
          title="Not Checked (Click to verify on WhatsApp)"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-zinc-500/10 text-zinc-500 border border-zinc-500/20 hover:bg-zinc-500/20 transition-all cursor-pointer shadow-sm"
        >
          <span>🟡</span>
          <span>Not Checked</span>
        </button>
      );
  }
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
    statusFilter, setStatusFilter,
    whatsappStatusFilter, setWhatsappStatusFilter,
    userFilter, setUserFilter,
    hasMore, setHasMore
  } = useBusinessTable();

  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [outreachingSelected, setOutreachingSelected] = useState(false);
  const [bulkAiChecking, setBulkAiChecking] = useState(false);
  const [aiCheckModalBusiness, setAiCheckModalBusiness] = useState<{ id: number; name: string; phone?: string | null } | null>(null);
  const [timelineBusinessId, setTimelineBusinessId] = useState<number | null>(null);
  const [whatsAppModalData, setWhatsAppModalData] = useState<{ id: number; name: string; phone: string; city?: string; category?: string } | null>(null);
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
        status: statusFilter,
        userId: userFilter,
        page: currentPage.toString(),
        limit: '10' // Updated to 10 per batch
      });
      if (whatsappStatusFilter) {
        params.set('whatsappStatus', whatsappStatusFilter);
      }
      const res = await fetch(`/api/businesses?${params}`);
      const d = await res.json();
      
      // Intentional delay for smooth cinematic loading
      await new Promise(resolve => setTimeout(resolve, 800));

      if (!res.ok || !d || !d.meta) {
        console.warn('API returned non-success or missing meta:', d);
        if (isNewSearch) {
          setBusinesses(Array.isArray(d?.businesses) ? d.businesses : []);
        }
        setHasMore(false);
        return;
      }

      if (isNewSearch) {
        setBusinesses(Array.isArray(d.businesses) ? d.businesses : []);
        setPage(2);
      } else {
        setBusinesses([...businesses, ...(Array.isArray(d.businesses) ? d.businesses : [])]);
        setPage(currentPage + 1);
      }
      
      setMeta(d.meta);
      setHasMore(Boolean(d.meta?.page && d.meta?.totalPages && d.meta.page < d.meta.totalPages));
    } catch (e) {
      console.error('Fetch failed:', e);
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, categoryFilter, jobIdFilter, statusFilter, whatsappStatusFilter, userFilter, page, loading, businesses]);

  // Initial and Search trigger
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        setSession(data);
        
        if (data.role === 'SUPERADMIN') {
          const resUsers = await fetch('/api/users');
          const dataUsers = await resUsers.json();
          setUsers(dataUsers.users || []);
        }
      } catch (e) {
        console.error('Session fetch failed:', e);
      }
    };

    fetchSession();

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

    const handleLeadUpdated = (event: Event) => {
      const customEvent = event as CustomEvent;
      const { businessId, leadStatus, leadValue, priority } = customEvent.detail;
      
      setBusinesses(businesses.map((b: Business) => {
        if (b.id === businessId) {
          return {
            ...b,
            status: 'LEAD',
            leadStatus,
            leadValue,
            priority
          };
        }
        return b;
      }));
    };

    window.addEventListener('lead-updated', handleLeadUpdated);
    return () => window.removeEventListener('lead-updated', handleLeadUpdated);
  }, []);

  // Search effect
  useEffect(() => {
    if (scrollRestored.current || businesses.length === 0) {
        fetchData(true).then(() => {
            scrollRestored.current = true;
        });
    }
  }, [search, locationFilter, categoryFilter, jobIdFilter, statusFilter, whatsappStatusFilter, userFilter]);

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

  const handleOutreachSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Trigger automated outreach pipeline on ${selectedIds.size} selected lead(s)?`)) return;

    setOutreachingSelected(true);
    try {
      const res = await fetch('/api/pipeline/daily/outreach-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: Array.from(selectedIds),
          force: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || `Outreach successfully initiated for ${selectedIds.size} lead(s)!`);
        setSelectedIds(new Set());
        fetchData(true);
      } else {
        alert(`Failed to start outreach: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      alert(`Error starting outreach: ${err?.message || err}`);
    } finally {
      setOutreachingSelected(false);
    }
  };

  const handleBulkAICheck = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Run AI Check & Generate Messages for ${selectedIds.size} selected business(es)?`)) return;

    setBulkAiChecking(true);
    try {
      const res = await fetch('/api/business/ai-check-and-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessIds: Array.from(selectedIds),
          force: true,
          useAI: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || `AI check and message generation completed for ${data.data?.processedCount || selectedIds.size} businesses!`);
        fetchData(true);
      } else {
        alert(`Failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      alert(`Error running AI check: ${err?.message || err}`);
    } finally {
      setBulkAiChecking(false);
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

  const columns = useMemo<ColumnDef<Business, any>[]>(() => [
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
      id: "asset",
      header: "Asset",
      cell: ({ row }) => (
        <div className="flex h-10 w-10 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 overflow-hidden flex items-center justify-center shadow-sm shrink-0">
          {row.original.images && row.original.images.length > 0 ? (
            <SmartImage 
              src={row.original.images[0]} 
              alt={row.original.name} 
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-[8px] font-bold text-zinc-300 dark:text-zinc-700 uppercase tracking-tighter opacity-50 italic">NULL_NODE</div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "name",
      header: "Enterprise",
      cell: ({ row }) => (
        <div className="space-y-0.5 max-w-[200px]">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono text-zinc-500 dark:text-zinc-500 font-bold shrink-0">#{row.original.id}</span>
            <Link
              href={`/business/${row.original.slug}`}
              className="text-[11px] md:text-[13px] font-black text-foreground hover:text-primary transition-colors block leading-tight truncate uppercase tracking-tight italic"
            >
              {row.original.name}
            </Link>
          </div>
          {row.original.rating && (
            <div className="flex items-center gap-1 text-[9px] font-semibold text-amber-500 italic">
              ★ {row.original.rating.toFixed(1)}
            </div>
          )}
          {row.original.opportunity && (
            <div className="text-[8px] font-black text-indigo-500 uppercase tracking-tight truncate max-w-[190px]">
              ⚡ {row.original.opportunity}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "contact",
      header: "Connectivity",
      cell: ({ row }) => (
        <div className="flex flex-col gap-1.5 min-w-[140px]">
          <a href={`tel:${row.original.phone}`} onClick={() => logActivity(row.original.id, 'CALL', 'SYSTEM', 'Calling initiate')} className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-primary block font-mono">
            {row.original.phone}
          </a>
          {row.original.phone && (
            <button 
              onClick={() => {
                if (row.original.whatsappStatus === 'NOT_AVAILABLE') return;
                logActivity(row.original.id, 'WHATSAPP', 'SYSTEM', 'WhatsApp direct send initiated');
                setWhatsAppModalData({
                  id: row.original.id,
                  name: row.original.name,
                  phone: row.original.phone || '',
                  city: row.original.city || undefined,
                  category: row.original.category || undefined,
                });
              }}
              disabled={row.original.whatsappStatus === 'NOT_AVAILABLE'}
              title={row.original.whatsappStatus === 'NOT_AVAILABLE' ? 'Blocked: Verified as not on WhatsApp' : 'Open WhatsApp Direct Modal'}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] font-semibold uppercase tracking-widest transition-all shadow-sm",
                row.original.whatsappStatus === 'NOT_AVAILABLE'
                  ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 border border-zinc-200 dark:border-zinc-700 cursor-not-allowed opacity-50"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500 hover:text-white cursor-pointer"
              )}
            >
              <MessageSquare className="h-2.5 w-2.5" />
              {row.original.whatsappStatus === 'NOT_AVAILABLE' ? 'WA Blocked' : 'WhatsApp Direct'}
            </button>
          )}
        </div>
      ),
    },
    {
      id: "whatsapp",
      header: "WhatsApp",
      cell: ({ row }) => (
        <WhatsAppStatusBadge
          business={row.original}
          onUpdated={(id, status, checkedAt, error) => {
            setBusinesses(prev => prev.map(b => b.id === id ? { ...b, whatsappStatus: status, whatsappCheckedAt: checkedAt, whatsappCheckError: error } : b));
          }}
        />
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const stage = row.original.pipelineStage;
        const isLead = row.original.status === 'LEAD';
        const stageLabel = stage === 'OUTREACH_READY' ? 'OUTREACH-READY' :
                           stage === 'QUALIFIED' ? 'QUALIFIED LEAD' :
                           stage === 'ENRICHED' ? 'ENRICHED' :
                           isLead ? `LEAD: ${row.original.leadStatus || 'NEW'}` : 'BUSINESS';
        const stageColor = stage === 'OUTREACH_READY' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                           stage === 'QUALIFIED' ? 'bg-amber-400/15 text-amber-400 border-amber-400/30' :
                           stage === 'ENRICHED' ? 'bg-sky-500/15 text-sky-400 border-sky-500/30' :
                           isLead ? 'bg-amber-400/10 text-amber-500 border-amber-400/20' :
                           'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400';
        return (
          <div className="flex flex-col gap-1.5 min-w-[105px]">
            <span className={cn(
              "px-2 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-widest whitespace-nowrap italic border text-center shadow-inner",
              stageColor
            )}>
              {stageLabel}
            </span>
            {row.original.priority && (
              <span className={cn(
                "text-[7px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full w-fit border shadow-sm mx-auto",
                row.original.priority === 'HIGH' ? "bg-rose-500/10 text-rose-500 border-rose-500/20 animate-pulse" :
                row.original.priority === 'MEDIUM' ? "bg-blue-500/10 text-blue-500 border-blue-500/20" :
                "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
              )}>
                {row.original.priority} PRIORITY
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "website",
      header: "Digital Node",
      cell: ({ row }) => {
        const website = row.original.website;
        const isInstagram = website?.toLowerCase().includes('instagram.com');
        const isSuspectedExpired = website?.toLowerCase().includes('expired');
        const href = website?.startsWith('http') ? website : `https://${website}`;

        if (!website) {
          return <span className="text-[8px] text-zinc-300 dark:text-zinc-800 font-bold uppercase tracking-tighter italic">No Path</span>;
        }

        return (
          <div className="flex flex-col gap-1.5">
            <a
              href={href}
              target="_blank"
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase tracking-widest hover:scale-105 transition-all shadow-lg active:scale-95",
                isInstagram 
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" 
                  : isSuspectedExpired
                    ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-700"
                    : "bg-zinc-950 dark:bg-white text-white dark:text-zinc-950"
              )}
            >
              <Globe className="h-2.5 w-2.5" />
              <span className="truncate max-w-[80px] md:max-w-[120px]">
                {isInstagram ? 'SOCIAL REDIRECT' : isSuspectedExpired ? 'EXPIRED?' : 'ENTRY'}
              </span>
            </a>
            {isInstagram && (
              <span className="text-[7px] font-black tracking-widest text-rose-500 uppercase leading-none px-1">Warning: Instagram Host</span>
            )}
          </div>
        );
      },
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
      id: "sector",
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
      header: "Actions",
      cell: ({ row }) => (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-zinc-100 dark:hover:bg-zinc-900 data-[state=open]:bg-zinc-100 dark:data-[state=open]:bg-zinc-900 rounded-lg">
              <span className="sr-only">Open menu</span>
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            align="end" 
            className="min-w-[220px] rounded-xl p-2 gap-1 flex flex-col"
          >
            <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-500 italic">Actions</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href={`/business/${row.original.slug}`} className="flex items-center gap-2 text-xs font-bold cursor-pointer rounded-lg p-2">
                <User className="h-3.5 w-3.5" />
                View Detailed Node
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem 
              className="flex items-center gap-2 text-xs font-bold cursor-pointer rounded-lg p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
              onClick={() => setAiCheckModalBusiness({
                id: row.original.id,
                name: row.original.name,
                phone: row.original.phone,
              })}
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              AI Check & Message
            </DropdownMenuItem>
            <DropdownMenuItem 
              className="flex items-center gap-2 text-xs font-bold cursor-pointer rounded-lg p-2"
              onClick={() => setTimelineBusinessId(row.original.id)}
            >
              <History className="h-3.5 w-3.5" />
              Intelligence Timeline
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="px-2 py-1">
              <BusinessContactActions 
                businessId={row.original.id}
                businessName={row.original.name}
                phone={row.original.phone}
                isLead={row.original.status === 'LEAD'}
                leadStatus={row.original.leadStatus}
                leadValue={row.original.leadValue}
                priority={row.original.priority}
                variant="compact"
              />
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], [selectedIds, businesses]);

  const table = useReactTable({
    data: businesses,
    columns: columns as any,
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
                onClick={handleBulkAICheck}
                disabled={selectedIds.size === 0 || bulkAiChecking}
                className="h-10 px-5 border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-20"
                title="Run AI audit, tech check and generate personalized message for selected leads"
              >
                {bulkAiChecking ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {bulkAiChecking ? 'AI Auditing...' : `AI Check & Message (${selectedIds.size})`}
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleOutreachSelected}
                disabled={selectedIds.size === 0 || outreachingSelected}
                className="h-10 px-6 border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-20"
              >
                {outreachingSelected ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5 fill-current" />
                )}
                {outreachingSelected ? 'Dispatching...' : `Outreach (${selectedIds.size})`}
              </Button>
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
          <div className="flex gap-4 border-b border-zinc-100 dark:border-zinc-800/50 mt-4 px-2">
            {[
              { id: '', label: 'All Entities' },
              { id: 'LEAD', label: 'Verified Leads' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "pb-4 px-2 text-[11px] font-black uppercase tracking-widest transition-all relative",
                  statusFilter === tab.id 
                    ? "text-primary" 
                    : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                )}
              >
                {tab.label}
                {statusFilter === tab.id && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full shadow-[0_-2px_10px_rgba(37,99,235,0.5)]" />
                )}
              </button>
            ))}
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className={cn(
            "p-8 grid gap-4 bg-zinc-50 dark:bg-[#0c0c0e] border-y border-zinc-100 dark:border-zinc-800/50",
            session?.role === 'SUPERADMIN' 
              ? "grid-cols-1 md:grid-cols-3 lg:grid-cols-6" 
              : "grid-cols-1 md:grid-cols-2 lg:grid-cols-5"
          )}>
            {session?.role === 'SUPERADMIN' && (
              <div className="relative">
                <User className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                <select
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 shadow-sm appearance-none transition-all"
                >
                  <option value="">User: All Clusters</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.email.split('@')[0]} ({u._count.businesses})
                    </option>
                  ))}
                </select>
              </div>
            )}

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

            <select
              value={whatsappStatusFilter}
              onChange={(e) => setWhatsappStatusFilter(e.target.value)}
              className="h-11 px-4 bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-foreground outline-none focus:ring-4 focus:ring-primary/10 shadow-sm"
            >
              <option value="">WhatsApp: All</option>
              <option value="AVAILABLE">🟢 WhatsApp Available</option>
              <option value="NOT_AVAILABLE">🔴 WhatsApp Unavailable</option>
              <option value="UNKNOWN">🟡 Not Checked</option>
              <option value="CHECK_FAILED">⚠️ Check Failed</option>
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

      {whatsAppModalData && (
        <DirectWhatsAppModal
          isOpen={!!whatsAppModalData}
          onClose={() => setWhatsAppModalData(null)}
          businessId={whatsAppModalData.id}
          businessName={whatsAppModalData.name}
          phone={whatsAppModalData.phone}
          city={whatsAppModalData.city}
          category={whatsAppModalData.category}
        />
      )}

      <AICheckMessageModal
        isOpen={Boolean(aiCheckModalBusiness)}
        onClose={() => setAiCheckModalBusiness(null)}
        businessId={aiCheckModalBusiness?.id ?? null}
        businessName={aiCheckModalBusiness?.name}
        phone={aiCheckModalBusiness?.phone}
        onUpdated={(updated) => {
          setBusinesses(prev => prev.map(b => b.id === updated.id || b.id === updated.businessId ? { ...b, ...updated } : b));
        }}
      />
    </div>
  );
}


