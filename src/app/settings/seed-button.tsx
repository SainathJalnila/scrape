'use client';

import { useState } from 'react';
import { DatabaseBackup, Loader2 } from 'lucide-react';

export function SeedButton() {
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'idle' | 'success' | 'error', message: string }>({ type: 'idle', message: '' });

    const handleSeed = async () => {
        if (!confirm('WARNING: This will delete ALL your existing data (Businesses, Scrape Jobs, Timelines) and generate new fake data spanning Feb 2026 to Aug 2026. Are you sure?')) {
            return;
        }

        setIsLoading(true);
        setStatus({ type: 'idle', message: '' });

        try {
            const res = await fetch('/api/seed', { method: 'POST' });
            const data = await res.json();

            if (res.ok) {
                setStatus({ type: 'success', message: data.message || 'Data seeded successfully!' });
            } else {
                setStatus({ type: 'error', message: data.details || data.error || 'Failed to seed data' });
            }
        } catch (error: any) {
            setStatus({ type: 'error', message: error.message || 'An unexpected error occurred' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center space-y-4">
            <button
                onClick={handleSeed}
                disabled={isLoading}
                className="group relative inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-semibold text-white transition-all duration-300 ease-out bg-rose-600 hover:bg-rose-500 border border-rose-500 rounded-full shadow-[0_0_20px_rgba(225,29,72,0.3)] hover:shadow-[0_0_30px_rgba(225,29,72,0.5)] disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
            >
                <div className="absolute inset-0 w-full h-full bg-gradient-to-tr from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out"></div>
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                    <DatabaseBackup className="w-4 h-4" />
                )}
                <span className="relative z-10 tracking-wide">
                    {isLoading ? 'Seeding Data...' : 'Reset & Seed Data (Feb - Aug 2026)'}
                </span>
            </button>
            
            {status.message && (
                <div className={`text-sm font-medium px-4 py-2 rounded-lg ${status.type === 'success' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-red-500/10 text-red-500 border border-red-500/20'}`}>
                    {status.message}
                </div>
            )}
        </div>
    );
}
