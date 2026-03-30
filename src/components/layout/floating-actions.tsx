'use client';

import * as React from 'react';
import { MoonStar, SunMedium } from 'lucide-react';
import { useTheme } from 'next-themes';

/**
 * A single fixed container that stacks the theme toggle above any children
 * (e.g. the page-level FAB). Using one container eliminates all z-index /
 * position clash between the two buttons.
 */
export function FloatingActions({ children }: { children?: React.ReactNode }) {
  const { theme, setTheme } = useTheme();

  return (
    <div className="fixed bottom-8 right-8 z-50 hidden md:flex flex-col items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Theme Toggle — always on top */}
      <button
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        className="relative h-10 w-10 inline-flex items-center justify-center rounded-full border border-zinc-200 bg-white/90 backdrop-blur-sm text-zinc-950 shadow-md transition-all hover:bg-zinc-100 hover:scale-110 active:scale-95 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-50 dark:hover:bg-zinc-800"
        aria-label="Toggle theme"
      >
        <SunMedium className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <MoonStar className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      </button>

      {/* Page-level FAB (passed as children) */}
      {children}
    </div>
  );
}
