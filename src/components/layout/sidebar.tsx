'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Search,
  Database,
  Settings,
  HelpCircle,
  Menu,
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
  Play
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSidebar } from '@/context/sidebar-context';

export function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, setIsCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-zinc-950/80 backdrop-blur-sm md:hidden transition-opacity duration-300",
          isMobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsMobileOpen(false)}
      />

      <aside
        className={cn(
          "absolute inset-y-0 left-0 z-50 transform md:relative md:translate-x-0 h-screen border-r border-zinc-200 bg-white transition-all duration-300 dark:border-zinc-800 dark:bg-zinc-950",
          isCollapsed && !isMobileOpen ? "w-16" : "w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-3 overflow-hidden" onClick={() => setIsMobileOpen(false)}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center">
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
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 flex flex-col gap-1 px-2">
          {[
            { label: 'Dashboard', icon: LayoutDashboard, href: '/' },
            { label: 'Extractors', icon: Search, href: '/extractors' },
            { label: 'Intelligence Hub', icon: Database, href: '/business' },
            { label: 'Lead Targeting', icon: Target, href: '/lead-targeting' },
            { label: 'Tech Scanner', icon: Cpu, href: '/tech-scanner' },
            { label: 'SEO Intelligence', icon: BarChart3, href: '/seo-report' },
            { label: 'Lead Pipeline', icon: Activity, href: '/pipeline' },
            { label: 'Revenue Analytics', icon: DollarSign, href: '/revenue-analytics' },
            { label: 'Daily Pipeline', icon: Play, href: '/daily-pipeline' },
            { label: 'Message Room', icon: MessageSquare, href: '/messages' },
            { label: 'AutoSender', icon: Zap, href: '/autosender' },
            { label: 'Upcoming Follow-ups', icon: PhoneCall, href: '/follow-ups' },
            { label: 'Timeline', icon: History, href: '/timeline' },
            { label: 'Data Center', icon: Briefcase, href: '/data-center' },
            { label: 'Settings', icon: Settings, href: '/settings' },
          ].map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileOpen(false)}
                className={cn(
                  "group flex items-center rounded-lg px-3 py-2 text-sm font-semibold transition-all duration-200",
                  isCollapsed && !isMobileOpen ? "justify-center" : "justify-start",
                  isActive
                    ? "bg-primary text-primary-foreground font-bold shadow-lg"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50 font-semibold"
                )}
              >
                <item.icon className={cn(
                  "h-5 w-5 shrink-0 transition-colors",
                  isActive ? "text-primary dark:text-primary" : "text-zinc-400 dark:text-zinc-500 group-hover:text-primary"
                )} />
                {(!isCollapsed || isMobileOpen) && <span className="ml-3 truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-4 left-0 w-full px-2">
          <Link
            href="/help"
            onClick={() => setIsMobileOpen(false)}
            className="flex h-10 w-full items-center rounded-lg px-3 text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
          >
            <HelpCircle className="h-5 w-5 shrink-0" />
            {(!isCollapsed || isMobileOpen) && <span className="ml-3">Help Center</span>}
          </Link>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="mt-2 hidden md:flex h-10 w-full items-center rounded-lg px-3 text-sm font-semibold text-zinc-500 transition-all hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
          >
            {isCollapsed ? (
              <ChevronLeft className="h-5 w-5 rotate-180" />
            ) : (
              <div className="flex items-center">
                <ChevronLeft className="h-5 w-5" />
                <span className="ml-3">Collapse</span>
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

