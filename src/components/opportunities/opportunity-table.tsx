'use client';

import React, { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  ColumnDef,
  flexRender,
  SortingState,
} from '@tanstack/react-table';
import {
  Search,
  Download,
  ExternalLink,
  Mail,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Info,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Check,
  Building,
  User,
  DollarSign,
  Sparkles,
  FileText,
  Copy,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Modal } from '@/components/ui/modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { EmailEvidence, IntentEvidence, OutreachDraft } from '@/contracts/opportunity-contract';

export interface OpportunityItem {
  id: string;
  category: string;
  source: string;
  externalId: string;
  sourceUrl: string;
  canonicalUrl: string;
  title: string;
  description: string;
  organizationName?: string | null;
  authorName?: string | null;
  authorProfileUrl?: string | null;
  location?: string | null;
  remoteType: string;
  budgetOrSalary?: string | null;
  projectScope?: string | null;
  primaryEmail?: string | null;
  hasQualifyingEmail: boolean;
  emailEvidence?: EmailEvidence | null;
  intentScore: number;
  intentEvidence?: IntentEvidence | null;
  status: string;
  exclusionReason?: string | null;
  outreachDraft?: OutreachDraft | null;
  publishedAt?: string | null;
  dateConfidence: string;
  firstSeenAt: string;
  lastObservedAt: string;
  profile?: {
    id: string;
    name: string;
  } | null;
}

interface OpportunityTableProps {
  records: OpportunityItem[];
  isLoading?: boolean;
  onStatusChange?: (id: string, newStatus: string) => Promise<void>;
  onRefresh?: () => void;
}

export function OpportunityTable({
  records,
  isLoading = false,
  onStatusChange,
  onRefresh,
}: OpportunityTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [emailFilter, setEmailFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [draftFilter, setDraftFilter] = useState('ALL');

  // Modal inspection states
  const [activeEmailEvidence, setActiveEmailEvidence] = useState<OpportunityItem | null>(null);
  const [activeIntentEvidence, setActiveIntentEvidence] = useState<OpportunityItem | null>(null);
  const [activeDraft, setActiveDraft] = useState<OpportunityItem | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return records.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (sourceFilter !== 'ALL' && item.source !== sourceFilter) return false;
      if (emailFilter === 'HAS_EMAIL' && !item.hasQualifyingEmail) return false;
      if (emailFilter === 'NO_EMAIL' && item.hasQualifyingEmail) return false;
      if (draftFilter === 'WITH_DRAFT' && !item.outreachDraft) return false;
      if (draftFilter === 'NO_DRAFT' && item.outreachDraft) return false;
      if (globalFilter.trim()) {
        const query = globalFilter.toLowerCase();
        const matchesTitle = item.title?.toLowerCase().includes(query);
        const matchesDesc = item.description?.toLowerCase().includes(query);
        const matchesOrg = item.organizationName?.toLowerCase().includes(query);
        const matchesEmail = item.primaryEmail?.toLowerCase().includes(query);
        const matchesAuthor = item.authorName?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesOrg && !matchesEmail && !matchesAuthor) {
          return false;
        }
      }
      return true;
    });
  }, [records, statusFilter, categoryFilter, emailFilter, sourceFilter, draftFilter, globalFilter]);

  // XLSX Export function
  const handleExportXLSX = (exportSelectedOnly = false) => {
    const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);
    const itemsToExport =
      exportSelectedOnly && selectedIds.length > 0
        ? filteredData.filter((item) => selectedIds.includes(item.id))
        : filteredData;

    if (itemsToExport.length === 0) return;

    const exportRows = itemsToExport.map((item) => ({
      ID: item.id,
      Title: item.title,
      Category: item.category,
      Status: item.status,
      'Organization / Brand': item.organizationName || 'N/A',
      'Author / Poster': item.authorName || 'N/A',
      'Remote Type': item.remoteType,
      'Project Scope': item.projectScope || 'N/A',
      Budget: item.budgetOrSalary || 'N/A',
      'Verified Email': item.primaryEmail || 'None',
      'Has Qualifying Email': item.hasQualifyingEmail ? 'YES' : 'NO',
      'Email MX Status': item.emailEvidence?.mxStatus || 'N/A',
      'Intent Score (%)': Math.round(item.intentScore * 100),
      'Exclusion Reason': item.exclusionReason || 'None',
      'Published Date': item.publishedAt || 'Unknown',
      'Date Confidence': item.dateConfidence,
      'First Seen': item.firstSeenAt,
      'Last Observed': item.lastObservedAt,
      'Canonical URL': item.canonicalUrl,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Opportunities');
    XLSX.writeFile(wb, `extractly_opportunities_${Date.now()}.xlsx`);
  };

  // Bulk status update
  const handleBulkStatusChange = async (newStatus: string) => {
    if (!onStatusChange) return;
    const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);
    if (selectedIds.length === 0) return;

    setIsUpdatingStatus(true);
    try {
      for (const id of selectedIds) {
        await onStatusChange(id, newStatus);
      }
      setRowSelection({});
      if (onRefresh) onRefresh();
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const columns = useMemo<ColumnDef<OpportunityItem>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'title',
        header: 'Opportunity & Scope',
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col max-w-sm space-y-1">
              <a
                href={item.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1.5 transition-colors line-clamp-1"
                title={item.title}
              >
                <span>{item.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
              </a>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                {item.projectScope && (
                  <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    {item.projectScope}
                  </span>
                )}
                {item.budgetOrSalary && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-medium">
                    {item.budgetOrSalary}
                  </span>
                )}
                <span className="text-zinc-400">•</span>
                <span>{item.source}</span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => {
          const cat = row.original.category;
          let badgeClass = 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800';
          let label = 'Project Request';

          if (cat === 'JOB_POSTING') {
            badgeClass = 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800';
            label = 'Job Posting';
          } else if (cat === 'PUBLIC_HIRING_POST') {
            badgeClass = 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800';
            label = 'Public Hiring';
          }

          return (
            <span className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border', badgeClass)}>
              {label}
            </span>
          );
        },
      },
      {
        id: 'organization',
        header: 'Organization & Poster',
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col text-xs space-y-0.5">
              {item.organizationName ? (
                <div className="flex items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200">
                  <Building className="h-3 w-3 text-zinc-400" />
                  <span className="truncate max-w-[150px]">{item.organizationName}</span>
                </div>
              ) : null}
              {item.authorName ? (
                <div className="flex items-center gap-1 text-zinc-500">
                  <User className="h-3 w-3 text-zinc-400" />
                  <span className="truncate max-w-[150px]">{item.authorName}</span>
                </div>
              ) : null}
              <div className="text-[11px] text-zinc-400">
                {item.remoteType !== 'UNKNOWN' ? item.remoteType : 'Location N/A'}
              </div>
            </div>
          );
        },
      },
      {
        id: 'email',
        header: 'Verified Email & Evidence',
        cell: ({ row }) => {
          const item = row.original;
          if (item.hasQualifyingEmail && item.primaryEmail) {
            const domainType = item.emailEvidence?.domainType || 'CORPORATE';
            return (
              <div className="flex flex-col items-start gap-1">
                <button
                  onClick={() => setActiveEmailEvidence(item)}
                  className="group flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate max-w-[160px]">{item.primaryEmail}</span>
                  <Info className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
                <span
                  className={cn(
                    'text-[10px] font-semibold px-1.5 py-0.5 rounded border',
                    domainType === 'CORPORATE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                  )}
                >
                  {domainType === 'CORPORATE' ? 'Corporate MX' : 'Consumer MX'}
                </span>
              </div>
            );
          }

          return (
            <div className="flex items-center gap-1 text-xs text-zinc-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>No verbatim email</span>
            </div>
          );
        },
      },
      {
        accessorKey: 'intentScore',
        header: 'Intent Score',
        cell: ({ row }) => {
          const item = row.original;
          const pct = Math.round(item.intentScore * 100);

          let color = 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
          if (pct < 60) {
            color = 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800';
          } else if (pct < 80) {
            color = 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
          }

          return (
            <button
              onClick={() => setActiveIntentEvidence(item)}
              className={cn(
                'group flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border transition-transform hover:scale-105',
                color
              )}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>{pct}%</span>
              <Info className="h-2.5 w-2.5 opacity-60" />
            </button>
          );
        },
      },
      {
        id: 'outreachDraft',
        header: 'Outreach Draft',
        cell: ({ row }) => {
          const item = row.original;
          if (item.outreachDraft) {
            return (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveDraft(item);
                  setCopySuccess(false);
                }}
                className="h-7 px-2.5 text-xs font-semibold gap-1.5 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100"
              >
                <FileText className="h-3 w-3 shrink-0" />
                <span>Review Draft</span>
              </Button>
            );
          }
          return <span className="text-zinc-400 text-xs italic">No draft</span>;
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          let badgeClass = 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700';

          if (status === 'QUALIFIED') {
            badgeClass = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
          } else if (status === 'CONTACTED') {
            badgeClass = 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
          } else if (status.startsWith('EXCLUDED')) {
            badgeClass = 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800';
          } else if (status === 'ARCHIVED') {
            badgeClass = 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700';
          }

          return (
            <span className={cn('px-2 py-0.5 rounded-md text-[11px] font-semibold border uppercase tracking-wider', badgeClass)}>
              {status.replace(/_/g, ' ')}
            </span>
          );
        },
      },
      {
        accessorKey: 'publishedAt',
        header: 'Published',
        cell: ({ row }) => {
          const item = row.original;
          if (!item.publishedAt) {
            return <span className="text-xs text-zinc-400 italic">Unknown Date</span>;
          }

          let formattedDate = 'Recently';
          try {
            formattedDate = formatDistanceToNow(parseISO(item.publishedAt), { addSuffix: true });
          } catch {
            formattedDate = item.publishedAt.slice(0, 10);
          }

          return (
            <div className="flex flex-col text-xs">
              <span className="text-zinc-700 dark:text-zinc-300">{formattedDate}</span>
              <span className="text-[10px] text-zinc-400 capitalize">{item.dateConfidence.toLowerCase()}</span>
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const item = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreVertical className="h-4 w-4 text-zinc-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setActiveIntentEvidence(item)}>
                  <Sparkles className="h-4 w-4 mr-2 text-indigo-500" />
                  View Intent Evidence
                </DropdownMenuItem>
                {item.hasQualifyingEmail && (
                  <DropdownMenuItem onClick={() => setActiveEmailEvidence(item)}>
                    <Mail className="h-4 w-4 mr-2 text-emerald-500" />
                    Inspect Email Audit
                  </DropdownMenuItem>
                )}
                {item.outreachDraft && (
                  <DropdownMenuItem onClick={() => { setActiveDraft(item); setCopySuccess(false); }}>
                    <FileText className="h-4 w-4 mr-2 text-violet-500" />
                    Review Outreach Draft
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <a href={item.canonicalUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2 text-zinc-500" />
                    Open Source Post
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {onStatusChange && (
                  <>
                    <DropdownMenuItem onClick={() => onStatusChange(item.id, 'QUALIFIED')}>
                      <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-600" />
                      Mark as Qualified
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onStatusChange(item.id, 'CONTACTED')}>
                      <Check className="h-4 w-4 mr-2 text-indigo-600" />
                      Mark as Contacted
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onStatusChange(item.id, 'ARCHIVED')}>
                      <AlertTriangle className="h-4 w-4 mr-2 text-zinc-500" />
                      Archive Record
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [onStatusChange]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      rowSelection,
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const selectedCount = Object.keys(rowSelection).filter((k) => rowSelection[k]).length;

  return (
    <div className="space-y-4">
      {/* Controls & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Search title, company, email, scope..."
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="QUALIFIED">Qualified</option>
            <option value="DISCOVERED">Discovered</option>
            <option value="CONTACTED">Contacted</option>
            <option value="EXCLUDED_NO_QUALIFYING_EMAIL">Excluded (No Email)</option>
            <option value="EXCLUDED_LOW_INTENT">Excluded (Low Intent)</option>
            <option value="EXCLUDED_OUTSIDE_WINDOW">Excluded (Outside Window)</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Categories</option>
            <option value="PROJECT_REQUEST">Project Requests</option>
            <option value="PUBLIC_HIRING_POST">Public Hiring</option>
            <option value="JOB_POSTING">Job Postings</option>
          </select>

          {/* Source Filter */}
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Sources</option>
            <option value="HACKER_NEWS">Hacker News</option>
            <option value="ARBEITNOW">Arbeitnow</option>
            <option value="MOCK_OPPORTUNITY_ADAPTER">Mock Fixtures</option>
          </select>

          {/* Email Filter */}
          <select
            value={emailFilter}
            onChange={(e) => setEmailFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Email States</option>
            <option value="HAS_EMAIL">With Verified Email</option>
            <option value="NO_EMAIL">Without Email</option>
          </select>

          {/* Draft Filter */}
          <select
            value={draftFilter}
            onChange={(e) => setDraftFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Draft States</option>
            <option value="WITH_DRAFT">Has Outreach Draft</option>
            <option value="NO_DRAFT">No Draft</option>
          </select>

          {/* Export Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportXLSX(selectedCount > 0)}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {selectedCount > 0 ? `Export Selected (${selectedCount})` : 'Export XLSX'}
          </Button>
        </div>
      </div>

      {/* Bulk Action Banner */}
      {selectedCount > 0 && (
        <div className="flex items-center justify-between px-4 py-2 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs">
          <span className="font-semibold text-indigo-900 dark:text-indigo-200">
            {selectedCount} opportunity{selectedCount > 1 ? 'ies' : ''} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => handleBulkStatusChange('CONTACTED')}
              className="h-7 text-xs"
            >
              Mark Contacted
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingStatus}
              onClick={() => handleBulkStatusChange('ARCHIVED')}
              className="h-7 text-xs"
            >
              Archive
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setRowSelection({})}
              className="h-7 text-xs text-zinc-500"
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3">
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {isLoading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-zinc-500">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                      <span className="text-xs">Loading opportunities...</span>
                    </div>
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-zinc-500">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Info className="h-8 w-8 text-zinc-400" />
                      <p className="font-semibold text-zinc-700 dark:text-zinc-300">No opportunities match criteria</p>
                      <p className="text-xs text-zinc-400">Try adjusting your filters or execute a discovery run</p>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40',
                      row.getIsSelected() && 'bg-indigo-50/50 dark:bg-indigo-950/20'
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 align-top">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 bg-zinc-50/50 dark:bg-zinc-900/30">
          <div>
            Showing {table.getRowModel().rows.length} of {filteredData.length} records
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="h-7 w-7 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span>
              Page {table.getState().pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="h-7 w-7 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Email Evidence Audit Modal */}
      {activeEmailEvidence && (
        <Modal
          isOpen={!!activeEmailEvidence}
          onClose={() => setActiveEmailEvidence(null)}
          title="Verbatim Email Evidence Audit"
          description={`Evidence captured directly from source without algorithmic guessing.`}
        >
          <div className="p-6 space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Verified Address</span>
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  {activeEmailEvidence.emailEvidence?.domainType || 'VERIFIED'}
                </span>
              </div>
              <div className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-600" />
                <span>{activeEmailEvidence.primaryEmail}</span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-500">Source Verbatim Context</label>
              <div className="p-3 rounded-lg bg-zinc-100 dark:bg-zinc-900 text-xs font-mono text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 whitespace-pre-wrap">
                {activeEmailEvidence.emailEvidence?.snippet || 'Directly captured from source field.'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-500">Domain MX Route Readiness</span>
                <div className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{activeEmailEvidence.emailEvidence?.mxStatus || 'CONFIRMED'}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-1">
                <span className="text-zinc-500">Disposable Domain Check</span>
                <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {activeEmailEvidence.emailEvidence?.isDisposable ? 'Disposable (Rejected)' : 'Legitimate Domain'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Anti-Guessing Guarantee:</strong> Extractly enforces zero email synthesis. Domain MX confirmation guarantees server routing capability, never individual mailbox receipt.
              </span>
            </div>
          </div>
        </Modal>
      )}

      {/* Intent Evidence Modal */}
      {activeIntentEvidence && (
        <Modal
          isOpen={!!activeIntentEvidence}
          onClose={() => setActiveIntentEvidence(null)}
          title="Intent Qualification Details"
          description={`Analysis score and commercial intent triggers.`}
        >
          <div className="p-6 space-y-4 text-sm">
            <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <div>
                <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Intent Score</span>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {Math.round(activeIntentEvidence.intentScore * 100)}%
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Category</span>
                <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {activeIntentEvidence.category}
                </div>
              </div>
            </div>

            {((activeIntentEvidence.intentEvidence?.matchedTriggers?.length ?? 0) > 0) && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-500">Matched Buyer Triggers</label>
                <div className="flex flex-wrap gap-1.5">
                  {activeIntentEvidence.intentEvidence?.matchedTriggers?.map((trig: string, i: number) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    >
                      +{trig}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {activeIntentEvidence.intentEvidence?.detectedBudget && (
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-1">
                <span className="text-xs text-zinc-500">Explicit Budget Provided</span>
                <div className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                  <span>{activeIntentEvidence.intentEvidence.detectedBudget.raw}</span>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-500">Full Description</label>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 max-h-40 overflow-y-auto whitespace-pre-wrap">
                {activeIntentEvidence.description}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Outreach Draft Review Modal */}
      {activeDraft && activeDraft.outreachDraft && (
        <Modal
          isOpen={!!activeDraft}
          onClose={() => {
            setActiveDraft(null);
            setCopySuccess(false);
          }}
          title="Outreach Draft Review"
          description={`Tailored proposal draft for ${activeDraft.title}.`}
        >
          <div className="p-6 space-y-4 text-sm">
            {/* Safe Review Mode Banner */}
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <strong>Safe Review Mode:</strong> Real email sending is strictly disabled in this phase. You can review, refine, and copy outreach drafts for manual verification.
              </div>
            </div>

            {/* Recipient & Source Info */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
              <div>
                <span className="text-zinc-400 block font-medium">Target Recipient</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {activeDraft.outreachDraft.targetEmail}
                </span>
              </div>
              <div>
                <span className="text-zinc-400 block font-medium">Source Attribution</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {activeDraft.source.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            {/* Subject Line */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-500">Subject</label>
              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-medium text-xs text-zinc-800 dark:text-zinc-200">
                {activeDraft.outreachDraft.subject}
              </div>
            </div>

            {/* Body */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-500">Draft Body</label>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto">
                {activeDraft.outreachDraft.body}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const content = `Subject: ${activeDraft.outreachDraft?.subject}\n\n${activeDraft.outreachDraft?.body}`;
                  navigator.clipboard.writeText(content);
                  setCopySuccess(true);
                  setTimeout(() => setCopySuccess(false), 2500);
                }}
                className="gap-1.5 text-xs"
              >
                {copySuccess ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Draft</span>
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setActiveDraft(null);
                  setCopySuccess(false);
                }}
                className="text-xs"
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
