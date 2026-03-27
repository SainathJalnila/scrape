'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Breadcrumbs() {
  const pathname = usePathname();
  const paths = pathname.split('/').filter(p => p);
  
  if (pathname === '/') return null;

  return (
    <nav className="flex items-center gap-2 mb-6 animate-in fade-in slide-in-from-left-2 duration-500">
      <Link 
        href="/" 
        className="flex items-center justify-center h-7 w-7 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-all shadow-sm"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>
      
      {paths.map((path, idx) => {
        const href = `/${paths.slice(0, idx + 1).join('/')}`;
        const isLast = idx === paths.length - 1;
        
        return (
          <div key={href} className="flex items-center gap-2">
            <ChevronRight className="h-3 w-3 text-zinc-300 dark:text-zinc-700" />
            <Link
              href={href}
              className={cn(
                "text-[10px] font-black uppercase tracking-[0.2em] transition-all",
                isLast 
                  ? "text-zinc-950 dark:text-zinc-100 cursor-default" 
                  : "text-zinc-400 hover:text-zinc-950 dark:text-zinc-600 dark:hover:text-zinc-300"
              )}
            >
              {path.replace(/-/g, ' ')}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
