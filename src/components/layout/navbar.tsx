'use client';

import { Bell, Search, User, Menu, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useSidebar } from '@/context/sidebar-context';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

export function Navbar() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [loadingUser, setLoadingUser] = useState(true);
  const [user, setUser] = useState<{ displayName: string; initials: string } | null>(null);
  const { setIsMobileOpen } = useSidebar();

  useEffect(() => {
    async function fetchUser() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        setUser(data);
      } catch (e) {
        console.error('User fetch failed:', e);
      } finally {
        setLoadingUser(false);
      }
    }
    fetchUser();
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (e) {
      console.error('Logout failed:', e);
      setIsLoggingOut(false);
    }
  };
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-md shadow-sm">
      <div className="flex flex-1 items-center gap-2 sm:gap-4">
        <button 
          onClick={() => setIsMobileOpen(true)}
          className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground shadow-sm"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex md:hidden items-center gap-2">
          <img src="/logo.png" alt="Extractly" className="h-7 w-auto object-contain drop-shadow-sm" />
          <span className="font-bold tracking-tight text-primary uppercase italic text-sm">Extractly</span>
        </div>
        <div className="hidden md:block relative group max-w-md w-full">
          <label htmlFor="search-input" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors">
            <Search className="h-4 w-4" />
          </label>
          <input
            id="search-input"
            type="text"
            placeholder="Search everything..."
            className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-4 text-sm font-medium text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary shadow-inner"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex h-9 items-center gap-2 rounded-lg border border-border bg-transparent px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted shadow-sm group dark:hover:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-premium ring-2 ring-primary/20 group-hover:scale-110 transition-transform uppercase">
                {loadingUser ? '...' : (user?.initials || '??')}
              </div>
              <span className="hidden sm:inline-block max-w-[120px] truncate font-bold text-xs uppercase tracking-tight italic">
                {loadingUser ? 'Loading...' : (user?.displayName || 'Protocol User')}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 mt-2">
            <DropdownMenuLabel className="font-bold uppercase tracking-wider text-xs text-zinc-500">My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900">
              <User className="mr-2 h-4 w-4 text-zinc-500" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              className="text-red-500 focus:text-red-500 focus:bg-red-50 dark:focus:bg-red-950/50 cursor-pointer font-medium hover:bg-red-50 dark:hover:bg-red-900/20"
              onClick={(e) => {
                e.preventDefault();
                handleLogout();
              }}
              disabled={isLoggingOut}
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
