'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  History, Globe, Phone, MessageCircle, MessageSquare, FileText, Target,
  RefreshCw, Users, Filter, Search, ChevronDown
} from 'lucide-react';
import { format } from 'date-fns';
import axios from 'axios';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { cn } from '@/lib/utils';
import { Button } from "@/components/ui/button";

interface TimelineEvent {
  id: number;
  businessId: number;
  businessName: string;
  type: string;
  content: string;
  source: string;
  nextFollowUp: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function TimelinePage() {
  const [latestTimeline, setLatestTimeline] = useState<TimelineEvent[]>([]);
  const [latestTimelineLoading, setLatestTimelineLoading] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [userFilter, setUserFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);

  const getTimelineIcon = (type: string) => {
    const icons: Record<string, React.ReactNode> = {
      CALL: <Phone className="h-4 w-4 text-blue-400" />,
      WHATSAPP: <MessageCircle className="h-4 w-4 text-green-400" />,
      EMAIL: <MessageSquare className="h-4 w-4 text-amber-400" />,
      SITE_VISIT: <Globe className="h-4 w-4 text-purple-400" />,
      NOTE: <FileText className="h-4 w-4 text-zinc-400" />,
      CUSTOM: <History className="h-4 w-4 text-rose-400" />,
      LEAD_CONVERSION: <Target className="h-4 w-4 text-emerald-400" />,
    };
    return icons[type] || <History className="h-4 w-4 text-zinc-400" />;
  };

  const getTimelineTypeColor = (type: string, content: string) => {
    if (type === 'LEAD_CONVERSION') {
      if (content.includes('WON')) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      if (content.includes('LOST')) return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    }
    
    const colors: Record<string, string> = {
      CALL: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      WHATSAPP: 'bg-green-500/20 text-green-400 border-green-500/30',
      EMAIL: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      SITE_VISIT: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      NOTE: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
      CUSTOM: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
    };
    return colors[type] || 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30';
  };

  const fetchLatestTimeline = useCallback(async () => {
    setLatestTimelineLoading(true);
    try {
      const params = new URLSearchParams({
        limit: '50',
        order: 'desc',
      });
      if (userFilter) params.append('userId', userFilter);
      
      const res = await axios.get<{ timelines: TimelineEvent[] }>(`/api/timelines/latest?${params.toString()}`);
      setLatestTimeline(res.data.timelines || []);
    } catch (error) {
      console.error('Failed to fetch latest timeline:', error);
      setLatestTimeline([]);
    }
    setLatestTimelineLoading(false);
  }, [userFilter]);

  const fetchSession = async () => {
    try {
      const res = await axios.get<any>('/api/auth/me');
      setSession(res.data);
      
      if (res.data.role === 'SUPERADMIN') {
        const resUsers = await axios.get<any>('/api/users');
        setUsers(resUsers.data.users || []);
      }
    } catch (e) {
      console.error('Session fetch failed:', e);
    }
  };

  useEffect(() => {
    fetchSession();
    fetchLatestTimeline();
  }, [fetchLatestTimeline]);

  useEffect(() => {
    fetchLatestTimeline();
  }, [fetchLatestTimeline]);

  const filteredTimeline = latestTimeline.filter(event => {
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        event.businessName.toLowerCase().includes(q) ||
        event.content.toLowerCase().includes(q) ||
        event.type.toLowerCase().includes(q) ||
        event.source.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const stats = {
    total: latestTimeline.length,
    calls: latestTimeline.filter(e => e.type === 'CALL').length,
    conversions: latestTimeline.filter(e => e.type === 'LEAD_CONVERSION').length,
    visits: latestTimeline.filter(e => e.type === 'SITE_VISIT').length,
  };

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <History className="h-6 w-6 text-amber-500" />
            <div>
              <h1 className="text-2xl font-bold text-white">Latest Timeline</h1>
              <p className="text-sm text-zinc-400">Real-time activity tracking across all businesses</p>
            </div>
          </div>
          <button
            onClick={() => fetchLatestTimeline()}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-400 hover:text-white hover:border-zinc-600 transition-all"
          >
            <RefreshCw className={cn('h-4 w-4', latestTimelineLoading && 'animate-spin')} />
            Refresh
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Total Events</span>
              <History className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold text-white mt-1">{stats.total}</div>
          </div>
          
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Calls</span>
              <Phone className="h-4 w-4 text-blue-400" />
            </div>
            <div className="text-2xl font-bold text-blue-400 mt-1">{stats.calls}</div>
          </div>
          
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Conversions</span>
              <Target className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">{stats.conversions}</div>
          </div>
          
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Site Visits</span>
              <Globe className="h-4 w-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold text-purple-400 mt-1">{stats.visits}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search timeline events..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-blue-500/50 transition-colors"
            />
          </div>
          
          {session?.role === 'SUPERADMIN' && (
            <div className="relative min-w-[220px]">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" />
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="w-full h-10 pl-10 pr-10 bg-zinc-900 border border-zinc-800 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-blue-500/50 transition-all appearance-none shadow-inner"
              >
                <option value="">User: All Clusters</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.email.split('@')[0]}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 pointer-events-none opacity-50" />
            </div>
          )}
        </div>

        {/* Timeline Events */}
        {latestTimelineLoading ? (
          <div className="flex items-center justify-center py-24 text-zinc-500 text-sm">
            <RefreshCw className="h-5 w-5 animate-spin mr-2" />
            Loading timeline events...
          </div>
        ) : filteredTimeline.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-600 gap-3">
            <History className="h-8 w-8" />
            <p className="text-sm font-bold uppercase tracking-widest">No timeline events found</p>
            <p className="text-xs text-zinc-500">Timeline events will appear here when businesses are processed</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTimeline.map((event, index) => (
              <div key={index} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-all">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center">
                    {getTimelineIcon(event.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-sm font-bold text-white truncate">{event.businessName}</h3>
                      <span className="text-xs text-zinc-500 whitespace-nowrap">
                        {format(new Date(event.createdAt), 'MMM dd, yyyy HH:mm')}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-300 mb-3">{event.content}</p>
                    <div className="flex items-center gap-3 text-xs">
                      <span className={cn(
                        "px-2 py-1 rounded border font-medium",
                        getTimelineTypeColor(event.type, event.content)
                      )}>
                        {event.type}
                      </span>
                      {event.source && (
                        <span className="text-zinc-500">Source: {event.source}</span>
                      )}
                      {event.nextFollowUp && (
                        <span className="text-amber-500">Follow-up: {format(new Date(event.nextFollowUp), 'MMM dd')}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
