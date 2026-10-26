'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  Play,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Layers,
  Settings2,
  Check,
  Globe,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { ScreenHeader } from '@/components/explainable/screen-header';
import { MetricCard } from '@/components/explainable/metric-card';
import { EmptyState } from '@/components/explainable/empty-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { OpportunityTable, OpportunityItem } from '@/components/opportunities/opportunity-table';
import { SOURCE_CAPABILITY_MATRIX } from '@/services/opportunities/adapters/source-registry';
import { cn } from '@/lib/utils';
import { formatDistanceToNow, parseISO } from 'date-fns';

interface ProfileItem {
  id: string;
  name: string;
  category: string;
  keywords: string[];
  negativeKeywords?: string[];
  location?: string | null;
  publicationWindow: string;
  emailPolicy: string;
  resultLimit: number;
  isEnabled: boolean;
  sources?: string[];
  updatedAt: string;
}

interface RunItem {
  id: string;
  profileId: string;
  status: string;
  totalDiscovered: number;
  totalQualified: number;
  totalExcludedNoEmail: number;
  totalExcludedLowIntent: number;
  totalExcludedOutsideWindow: number;
  totalDuplicates: number;
  totalEnriched: number;
  errorMessage?: string | null;
  startedAt: string;
  completedAt?: string | null;
  profile?: {
    id: string;
    name: string;
    category: string;
  };
}

export default function OpportunitiesPage() {
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [records, setRecords] = useState<OpportunityItem[]>([]);
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [activeTab, setActiveTab] = useState<'opportunities' | 'profiles' | 'runs' | 'sources'>('opportunities');

  // Loading & Action states
  const [isLoadingProfiles, setIsLoadingProfiles] = useState(true);
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);
  const [isLoadingRuns, setIsLoadingRuns] = useState(true);
  const [isRunningDiscovery, setIsRunningDiscovery] = useState(false);
  const [runAlertMessage, setRunAlertMessage] = useState<{ type: 'success' | 'warn' | 'error'; text: string } | null>(null);

  // New Profile Modal state
  const [isNewProfileModalOpen, setIsNewProfileModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileCategory, setNewProfileCategory] = useState('PROJECT_REQUEST');
  const [newProfileKeywords, setNewProfileKeywords] = useState('react, node.js, web development');
  const [newProfileNegativeKeywords, setNewProfileNegativeKeywords] = useState('unpaid, tutor, intern');
  const [newProfileWindow, setNewProfileWindow] = useState('PAST_7_DAYS');
  const [newProfileEmailPolicy, setNewProfileEmailPolicy] = useState('REQUIRE_ANY_VALID');
  const [newProfileSources, setNewProfileSources] = useState<string[]>(['HACKER_NEWS', 'ARBEITNOW']);

  // Fetch Profiles
  const fetchProfiles = useCallback(async () => {
    try {
      setIsLoadingProfiles(true);
      const res = await fetch('/api/v1/opportunities/profiles');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setProfiles(json.data);
          if (json.data.length > 0 && !selectedProfileId) {
            setSelectedProfileId(json.data[0].id);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load profiles:', err);
    } finally {
      setIsLoadingProfiles(false);
    }
  }, [selectedProfileId]);

  // Fetch Records
  const fetchRecords = useCallback(async () => {
    try {
      setIsLoadingRecords(true);
      const res = await fetch('/api/v1/opportunities/records?limit=100');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setRecords(json.data);
        }
      }
    } catch (err) {
      console.error('Failed to load opportunity records:', err);
    } finally {
      setIsLoadingRecords(false);
    }
  }, []);

  // Fetch Runs
  const fetchRuns = useCallback(async () => {
    try {
      setIsLoadingRuns(true);
      const res = await fetch('/api/v1/opportunities/runs?limit=25');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setRuns(json.data);
        }
      }
    } catch (err) {
      console.error('Failed to load opportunity runs:', err);
    } finally {
      setIsLoadingRuns(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles();
    fetchRecords();
    fetchRuns();
  }, [fetchProfiles, fetchRecords, fetchRuns]);

  // Trigger Opportunity Run
  const handleTriggerRun = async () => {
    setIsRunningDiscovery(true);
    setRunAlertMessage(null);
    try {
      const res = await fetch('/api/v1/opportunities/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: selectedProfileId || undefined }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        const metrics = json.data?.metrics;
        const status = json.data?.run?.status;

        if (status === 'PARTIAL') {
          setRunAlertMessage({
            type: 'warn',
            text: `Run completed partially: ${metrics?.totalQualified || 0} qualified, ${metrics?.totalDiscovered || 0} discovered (some adapters timed out).`,
          });
        } else {
          setRunAlertMessage({
            type: 'success',
            text: `Run completed successfully: ${metrics?.totalDiscovered || 0} discovered, ${metrics?.totalQualified || 0} qualified, ${metrics?.totalDuplicates || 0} duplicates.`,
          });
        }

        // Refresh dataset
        await Promise.all([fetchRecords(), fetchRuns(), fetchProfiles()]);
      } else {
        setRunAlertMessage({
          type: 'error',
          text: json.error || 'Failed to trigger discovery run.',
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error during discovery run';
      setRunAlertMessage({ type: 'error', text: msg });
    } finally {
      setIsRunningDiscovery(false);
    }
  };

  // Status Change for single opportunity
  const handleRecordStatusChange = async (id: string, newStatus: string) => {
    try {
      const res = await fetch('/api/v1/opportunities/records', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        setRecords((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
        );
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  // Create New Profile
  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    try {
      const keywordsArray = newProfileKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const negativeKeywordsArray = newProfileNegativeKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const res = await fetch('/api/v1/opportunities/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProfileName.trim(),
          category: newProfileCategory,
          keywords: keywordsArray.length > 0 ? keywordsArray : ['developer'],
          negativeKeywords: negativeKeywordsArray,
          publicationWindow: newProfileWindow,
          emailPolicy: newProfileEmailPolicy,
          resultLimit: 25,
          isEnabled: true,
          sources: newProfileSources.length > 0 ? newProfileSources : ['HACKER_NEWS', 'ARBEITNOW'],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setProfiles((prev) => [json.data, ...prev]);
          setSelectedProfileId(json.data.id);
          setIsNewProfileModalOpen(false);
          setNewProfileName('');
        }
      }
    } catch (err) {
      console.error('Failed to create profile:', err);
    }
  };

  // Computed metric summary
  const totalQualifiedCount = records.filter((r) => r.status === 'QUALIFIED').length;
  const totalNoEmailCount = records.filter((r) => r.status === 'EXCLUDED_NO_QUALIFYING_EMAIL').length;
  const totalLowIntentCount = records.filter(
    (r) => r.status === 'EXCLUDED_LOW_INTENT' || r.status === 'EXCLUDED_OUTSIDE_WINDOW'
  ).length;
  const totalContactedCount = records.filter((r) => r.status === 'CONTACTED').length;

  const activeProfile = profiles.find((p) => p.id === selectedProfileId) || profiles[0];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <ScreenHeader
        title="Opportunities Engine"
        subtitle="Extract and qualify software project requests, public hiring posts, and job postings with zero email guessing."
        badge="Phase 2 Live"
        statsSummary={{
          label: 'Qualified Pipeline',
          value: totalQualifiedCount,
          sublabel: 'Verified verbatim contact',
        }}
        primaryAction={{
          label: isRunningDiscovery ? 'Discovery Running...' : 'Run Discovery Now',
          onClick: handleTriggerRun,
          disabled: isRunningDiscovery,
          icon: isRunningDiscovery ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
          ) : (
            <Play className="h-4 w-4 mr-2" />
          ),
        }}
        secondaryAction={{
          label: 'New Search Profile',
          onClick: () => setIsNewProfileModalOpen(true),
          icon: <Plus className="h-4 w-4 mr-1.5" />,
        }}
      />

      {/* Alert Banner */}
      {runAlertMessage && (
        <div
          className={cn(
            'p-4 rounded-2xl flex items-center justify-between text-sm transition-all',
            runAlertMessage.type === 'success' && 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
            runAlertMessage.type === 'warn' && 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
            runAlertMessage.type === 'error' && 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
          )}
        >
          <div className="flex items-center gap-2">
            {runAlertMessage.type === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            {runAlertMessage.type === 'warn' && <AlertTriangle className="h-5 w-5 text-amber-600" />}
            {runAlertMessage.type === 'error' && <AlertTriangle className="h-5 w-5 text-rose-600" />}
            <span>{runAlertMessage.text}</span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRunAlertMessage(null)}
            className="h-7 text-xs px-2"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          title="Qualified Opportunities"
          value={totalQualifiedCount}
          meaning="Records meeting intent threshold and possessing confirmed verbatim email evidence."
          period="Active Pipeline"
          definition="Strictly filtered: intent >= 0.6, within freshness window, verified verbatim email."
          icon={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
          badge="Ready for Outreach"
        />
        <MetricCard
          title="Total Discovered"
          value={records.length}
          meaning="Total raw candidate posts evaluated across all discovery runs."
          period="All-time"
          definition="Includes qualified, excluded, duplicate, and contacted records."
          icon={<Briefcase className="h-5 w-5 text-indigo-600" />}
        />
        <MetricCard
          title="Excluded: Missing Email"
          value={totalNoEmailCount}
          meaning="Posts possessing commercial intent but lacking verifiable email contact in source text."
          period="Enforced Rule"
          definition="Protected by anti-guessing policy. Never synthesized or hallucinated."
          icon={<AlertTriangle className="h-5 w-5 text-amber-500" />}
        />
        <MetricCard
          title="Excluded: Low Intent/Date"
          value={totalLowIntentCount}
          meaning="Posts outside publication freshness window or failing commercial intent keywords."
          period="Quality Gate"
          definition="Filters tutorials, self-advertisements, and expired posts."
          icon={<AlertTriangle className="h-5 w-5 text-rose-500" />}
        />
        <MetricCard
          title="Contacted / In Progress"
          value={totalContactedCount}
          meaning="Opportunities moved to contacted stage by your team."
          period="Outreach"
          definition="Lifecycle state preserved across repeated source runs."
          icon={<Check className="h-5 w-5 text-blue-600" />}
        />
      </div>

      {/* Profile & Control Ribbon */}
      <Card className="rounded-3xl border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-sm shadow-sm overflow-hidden">
        <div className="p-4 sm:p-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-zinc-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Active Search Profile:
              </span>
            </div>
            <select
              value={selectedProfileId}
              onChange={(e) => setSelectedProfileId(e.target.value)}
              className="h-9 px-3 text-sm font-medium rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category.replace(/_/g, ' ')})
                </option>
              ))}
            </select>
          </div>

          {activeProfile && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-900 font-mono text-[11px]">
                Window: {activeProfile.publicationWindow}
              </span>
              <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-900 font-mono text-[11px]">
                Policy: {activeProfile.emailPolicy}
              </span>
              <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-900 font-mono text-[11px]">
                Limit: {activeProfile.resultLimit}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Main Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as 'opportunities' | 'profiles' | 'runs')}
        className="space-y-4"
      >
        <TabsList className="bg-zinc-100 dark:bg-zinc-900 p-1 rounded-2xl h-11 border border-zinc-200 dark:border-zinc-800">
          <TabsTrigger value="opportunities" className="rounded-xl px-4 py-2 text-xs font-semibold gap-2">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Opportunities ({records.length})</span>
          </TabsTrigger>
          <TabsTrigger value="profiles" className="rounded-xl px-4 py-2 text-xs font-semibold gap-2">
            <Layers className="h-3.5 w-3.5" />
            <span>Search Profiles ({profiles.length})</span>
          </TabsTrigger>
          <TabsTrigger value="runs" className="rounded-xl px-4 py-2 text-xs font-semibold gap-2">
            <Clock className="h-3.5 w-3.5" />
            <span>Execution Runs ({runs.length})</span>
          </TabsTrigger>
          <TabsTrigger value="sources" className="rounded-xl px-4 py-2 text-xs font-semibold gap-2">
            <Globe className="h-3.5 w-3.5" />
            <span>Live Sources & Permissions</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Opportunities Table */}
        <TabsContent value="opportunities">
          {records.length === 0 && !isLoadingRecords ? (
            <EmptyState
              title="No Opportunities Discovered Yet"
              description="Run the discovery engine to evaluate candidate software projects and public briefs from your configured search profiles."
              reason="No discovery runs have been triggered for this workspace."
              primaryAction={{
                label: isRunningDiscovery ? 'Running Discovery...' : 'Run Live Discovery Now',
                onClick: handleTriggerRun,
                icon: <Play className="h-4 w-4 mr-2" />,
              }}
              icon={<Sparkles className="h-8 w-8 text-indigo-500" />}
            />
          ) : (
            <OpportunityTable
              records={records}
              isLoading={isLoadingRecords}
              onStatusChange={handleRecordStatusChange}
              onRefresh={fetchRecords}
            />
          )}
        </TabsContent>

        {/* Tab 2: Search Profiles Card Grid */}
        <TabsContent value="profiles">
          {isLoadingProfiles ? (
            <div className="p-8 text-center text-xs text-zinc-400">Loading search profiles...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {profiles.map((p) => (
                <Card
                  key={p.id}
                  className={cn(
                    'rounded-3xl border transition-all p-5 space-y-4 flex flex-col justify-between',
                    p.id === selectedProfileId
                      ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/20 dark:bg-indigo-950/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-bold text-base text-zinc-900 dark:text-zinc-100">{p.name}</h4>
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {p.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider',
                          p.isEnabled
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                        )}
                      >
                        {p.isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                        Target Keywords
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(Array.isArray(p.keywords) ? p.keywords : []).map((kw, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-zinc-500 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <div>
                        <span className="text-zinc-400">Freshness:</span> {p.publicationWindow}
                      </div>
                      <div>
                        <span className="text-zinc-400">Policy:</span> {p.emailPolicy}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant={p.id === selectedProfileId ? 'default' : 'outline'}
                      className="w-full text-xs rounded-xl"
                      onClick={() => setSelectedProfileId(p.id)}
                    >
                      {p.id === selectedProfileId ? 'Selected for Runs' : 'Select Profile'}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Execution Runs */}
        <TabsContent value="runs">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Run ID & Profile</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Discovered</th>
                    <th className="px-4 py-3">Qualified</th>
                    <th className="px-4 py-3">Excluded (No Email)</th>
                    <th className="px-4 py-3">Duplicates</th>
                    <th className="px-4 py-3">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                  {isLoadingRuns ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">
                        Loading discovery runs...
                      </td>
                    </tr>
                  ) : runs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">
                        No discovery execution runs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    runs.map((run) => (
                      <tr key={run.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                        <td className="px-4 py-3 font-medium">
                          <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {run.profile?.name || 'Search Run'}
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400">{run.id.slice(0, 8)}...</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-[10px] font-bold uppercase',
                              run.status === 'COMPLETED' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
                              run.status === 'PARTIAL' && 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                              run.status === 'RUNNING' && 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
                              run.status === 'FAILED' && 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            )}
                          >
                            {run.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">{run.totalDiscovered}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">
                          {run.totalQualified}
                        </td>
                        <td className="px-4 py-3 text-zinc-500">{run.totalExcludedNoEmail}</td>
                        <td className="px-4 py-3 text-zinc-500">{run.totalDuplicates}</td>
                        <td className="px-4 py-3 text-zinc-400">
                          {formatDistanceToNow(parseISO(run.startedAt), { addSuffix: true })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Tab 4: Live Sources & Capability Matrix */}
        <TabsContent value="sources">
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                Phase 3 Source Governance & Zero-Circumvention Policy:
              </span>
              <p>
                Extractly operates exclusively on permitted public feeds and official APIs with zero paid subscriptions. Sources protected by login walls, CAPTCHAs, or terms forbidding extraction (LinkedIn, Naukri) remain strictly disabled.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.values(SOURCE_CAPABILITY_MATRIX).map((source) => (
                <Card
                  key={source.sourceId}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <h4 className="font-bold text-sm text-zinc-900 dark:text-zinc-100">{source.name}</h4>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider',
                          source.accessStatus === 'ACTIVE_PERMITTED' &&
                            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
                          source.accessStatus === 'RESTRICTED_COMMERCIAL' &&
                            'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                          source.accessStatus === 'UNAUTHORIZED' &&
                            'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
                          source.accessStatus === 'OFFLINE_TEST' &&
                            'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        )}
                      >
                        {source.accessStatus.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{source.notes}</p>

                    <div className="pt-2 text-[11px] space-y-1 text-zinc-500">
                      <div>
                        <strong className="text-zinc-700 dark:text-zinc-300">Supported: </strong>
                        {source.supportedCategories.join(', ')}
                      </div>
                      <div>
                        <strong className="text-zinc-700 dark:text-zinc-300">Rate Guidance: </strong>
                        {source.rateLimitGuidance}
                      </div>
                      <div>
                        <strong className="text-zinc-700 dark:text-zinc-300">Attribution: </strong>
                        {source.attributionRequired ? 'Mandatory' : 'Optional'}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* New Profile Modal */}
      {isNewProfileModalOpen && (
        <Modal
          isOpen={isNewProfileModalOpen}
          onClose={() => setIsNewProfileModalOpen(false)}
          title="Create Opportunity Search Profile"
          description="Configure keywords, qualification policies, and source filters for project discovery."
        >
          <form onSubmit={handleCreateProfile} className="p-6 space-y-4 text-sm">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Profile Name</label>
              <Input
                placeholder="e.g. Fullstack React & Node.js Projects"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Category</label>
                <select
                  value={newProfileCategory}
                  onChange={(e) => setNewProfileCategory(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                >
                  <option value="PROJECT_REQUEST">Project Request</option>
                  <option value="PUBLIC_HIRING_POST">Public Hiring Post</option>
                  <option value="JOB_POSTING">Job Posting</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Freshness Window</label>
                <select
                  value={newProfileWindow}
                  onChange={(e) => setNewProfileWindow(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                >
                  <option value="PAST_24_HOURS">Past 24 Hours</option>
                  <option value="PAST_3_DAYS">Past 3 Days</option>
                  <option value="PAST_7_DAYS">Past 7 Days</option>
                  <option value="ANY">Any Time</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Search Keywords (comma-separated)</label>
              <Input
                placeholder="react, next.js, web development, redesign"
                value={newProfileKeywords}
                onChange={(e) => setNewProfileKeywords(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Negative Keywords (exclusion tokens)</label>
              <Input
                placeholder="unpaid, tutor, intern, homework"
                value={newProfileNegativeKeywords}
                onChange={(e) => setNewProfileNegativeKeywords(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Email Requirement Policy</label>
              <select
                value={newProfileEmailPolicy}
                onChange={(e) => setNewProfileEmailPolicy(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
              >
                <option value="REQUIRE_ANY_VALID">Require Any Valid Verbatim Email</option>
                <option value="REQUIRE_CORPORATE_ONLY">Require Corporate Domain Email Only</option>
                <option value="OPTIONAL">Email Optional (Include Posts Without Contact)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Enabled Discovery Sources
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <input
                    type="checkbox"
                    checked={newProfileSources.includes('HACKER_NEWS')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setNewProfileSources((prev) => [...prev, 'HACKER_NEWS']);
                      } else {
                        setNewProfileSources((prev) => prev.filter((s) => s !== 'HACKER_NEWS'));
                      }
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Hacker News (YC Official)</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <input
                    type="checkbox"
                    checked={newProfileSources.includes('ARBEITNOW')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setNewProfileSources((prev) => [...prev, 'ARBEITNOW']);
                      } else {
                        setNewProfileSources((prev) => prev.filter((s) => s !== 'ARBEITNOW'));
                      }
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Arbeitnow Job Board</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <input
                    type="checkbox"
                    checked={newProfileSources.includes('MOCK_OPPORTUNITY_ADAPTER')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setNewProfileSources((prev) => [...prev, 'MOCK_OPPORTUNITY_ADAPTER']);
                      } else {
                        setNewProfileSources((prev) => prev.filter((s) => s !== 'MOCK_OPPORTUNITY_ADAPTER'));
                      }
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Mock Fixtures (Testing)</span>
                </label>
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsNewProfileModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Save & Enable Profile
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
