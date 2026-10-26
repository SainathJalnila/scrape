'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Search,
  Database,
  Settings,
  HelpCircle,
  ChevronLeft,
  Briefcase,
  X,
  Activity,
  PhoneCall,
  Target,
  History,
  Cpu,
  BarChart3,
  MessageSquare,
  Zap,
  DollarSign,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSidebar } from '@/context/sidebar-context';

interface NavItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAVIGATION_SECTIONS: NavSection[] = [
  {
    title: 'Core Platform',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, href: '/' },
      { label: 'Extractors', icon: Search, href: '/extractors' },
      { label: 'Intelligence Hub', icon: Database, href: '/business' },
      { label: 'Data Center', icon: Briefcase, href: '/data-center' },
    ],
  },
  {
    title: 'Pipeline & Leads',
    items: [
      { label: 'Daily Pipeline', icon: Play, href: '/daily-pipeline' },
      { label: 'Pipeline Config', icon: SlidersHorizontal, href: '/daily-pipeline/configuration' },
      { label: 'Lead Pipeline', icon: Activity, href: '/pipeline' },
      { label: 'Opportunities', icon: Briefcase, href: '/opportunities' },
      { label: 'Lead Targeting', icon: Target, href: '/lead-targeting' },
      { label: 'Upcoming Follow-ups', icon: PhoneCall, href: '/follow-ups' },
    ],
  },
  {
    title: 'Outreach & Comms',
    items: [
      { label: 'Message Room', icon: MessageSquare, href: '/messages' },
      { label: 'AutoSender', icon: Zap, href: '/autosender' },
    ],
  },
  {
    title: 'Analytics & Insights',
    items: [
      { label: 'Tech Scanner', icon: Cpu, href: '/tech-scanner' },
      { label: 'SEO Intelligence', icon: BarChart3, href: '/seo-report' },
      { label: 'Revenue Analytics', icon: DollarSign, href: '/revenue-analytics' },
      { label: 'Timeline', icon: History, href: '/timeline' },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Settings', icon: Settings, href: '/settings' },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();

  return (
    <>
      {/* Mobile Overlay */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-zinc-950/80 backdrop-blur-sm md:hidden transition-opacity duration-300",
          isMobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsMobileOpen(false)}
      />

      {/* Main Sidebar Shell */}
      <aside
        className={cn(
          "absolute inset-y-0 left-0 z-50 transform md:relative md:translate-x-0 h-screen flex flex-col border-r border-zinc-200 bg-white transition-all duration-300 dark:border-zinc-800 dark:bg-zinc-950 overflow-hidden select-none",
          isCollapsed && !isMobileOpen ? "w-16" : "w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Header / Branding */}
        <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-zinc-100 dark:border-zinc-900">
          <Link href="/" className="flex items-center gap-3 overflow-hidden" onClick={() => setIsMobileOpen(false)}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 p-1">
              <img src="/logo.png" alt="Extractly Logo" className="h-full w-full object-contain drop-shadow-sm" />
            </div>
            {(!isCollapsed || isMobileOpen) && (
              <span className="font-bold tracking-tight text-primary uppercase italic text-sm">
                Extractly
              </span>
            )}
          </Link>
          <button
            className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3 space-y-3 [scrollbar-width:thin]">
          {NAVIGATION_SECTIONS.map((section, sIdx) => (
            <div key={section.title || sIdx} className="space-y-0.5">
              {(!isCollapsed || isMobileOpen) ? (
                <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500">
                  {section.title}
                </div>
              ) : (
                sIdx > 0 && <div className="my-2 mx-auto w-6 h-px bg-zinc-200 dark:bg-zinc-800/80" />
              )}

              {section.items.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileOpen(false)}
                    title={isCollapsed && !isMobileOpen ? item.label : undefined}
                    className={cn(
                      "group flex items-center rounded-xl px-3 py-2 text-xs font-bold transition-all duration-150",
                      isCollapsed && !isMobileOpen ? "justify-center" : "justify-start",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm font-black"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 hover:text-zinc-950 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive
                          ? "text-primary-foreground"
                          : "text-zinc-400 dark:text-zinc-500 group-hover:text-primary dark:group-hover:text-primary"
                      )}
                    />
                    {(!isCollapsed || isMobileOpen) && (
                      <span className="ml-3 truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Utility & Collapse Controls */}
        <div className="shrink-0 p-2 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/70 space-y-1">
          <Link
            href="/help"
            onClick={() => setIsMobileOpen(false)}
            title={isCollapsed && !isMobileOpen ? 'Help Center' : undefined}
            className={cn(
              "flex h-9 w-full items-center rounded-xl px-3 text-xs font-semibold text-zinc-600 dark:text-zinc-400 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-zinc-50",
              isCollapsed && !isMobileOpen ? "justify-center" : "justify-start",
              pathname === '/help' ? "bg-zinc-100 dark:bg-zinc-900 text-foreground font-bold" : ""
            )}
          >
            <HelpCircle className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              pathname === '/help' ? "text-primary" : "text-zinc-400"
            )} />
            {(!isCollapsed || isMobileOpen) && <span className="ml-3 truncate">Help Center</span>}
          </Link>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className={cn(
              "hidden md:flex h-9 w-full items-center rounded-xl px-3 text-xs font-semibold text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50 transition-all",
              isCollapsed ? "justify-center" : "justify-start"
            )}
          >
            {isCollapsed ? (
              <ChevronLeft className="h-4 w-4 rotate-180 text-zinc-400" />
            ) : (
              <div className="flex items-center">
                <ChevronLeft className="h-4 w-4 text-zinc-400" />
                <span className="ml-3">Collapse</span>
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
