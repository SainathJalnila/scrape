'use client';

import { Bell, Search, User, Menu } from 'lucide-react';
import { ThemeToggle } from './theme-toggle';

export function Navbar({ onMenuClick }: { onMenuClick?: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-zinc-200 bg-white/80 px-4 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="flex flex-1 items-center gap-2 sm:gap-4">
        <button 
          onClick={onMenuClick}
          className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-transparent text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="relative group max-w-md w-full">
          <label htmlFor="search-input" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-zinc-950 dark:group-focus-within:text-zinc-50 transition-colors">
            <Search className="h-4 w-4" />
          </label>
          <input
            id="search-input"
            type="text"
            placeholder="Search everything..."
            className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-sm font-medium text-zinc-950 outline-none transition-all placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-50 dark:focus:border-zinc-700 dark:placeholder:text-zinc-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-transparent text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50">
          <Bell className="h-[1.2rem] w-[1.2rem]" />
        </button>
        <ThemeToggle />
        <div className="ml-2 h-8 w-[1px] bg-zinc-200 dark:bg-zinc-800" />
        <button className="flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-transparent px-3 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-50 dark:hover:bg-zinc-900">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-950 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-950">
            JD
          </div>
          <span className="hidden sm:inline-block">John Doe</span>
        </button>
      </div>
    </header>
  );
}
