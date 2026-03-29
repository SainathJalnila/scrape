'use client';

import * as React from 'react';
import { Sidebar } from './sidebar';
import { Navbar } from './navbar';
import { Breadcrumbs } from './breadcrumbs';
import { ThemeToggle } from './theme-toggle';

export function DashboardLayout({ children }: { children: React.ReactNode }) {

  return (
    <div className="flex h-screen w-full bg-background text-foreground transition-colors duration-300 relative overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden w-full max-w-full">
        <Navbar />
        <main className="flex-1 overflow-x-hidden overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="mx-auto">
            <Breadcrumbs />
            {children}
          </div>
        </main>
      </div>
      <ThemeToggle />
    </div>
  );
}

