import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NovaBackground } from '@/components/ui/nova-background';
import { Card } from '@/components/ui/card';
import { Settings } from 'lucide-react';
import { SeedButton } from './seed-button';

export default function SettingsPage() {
    return (
        <DashboardLayout>
            <div className="relative animate-in fade-in duration-700 min-h-[calc(100vh-80px)] flex items-center justify-center p-6">
                {/* <NovaBackground /> */}
                <div className="accent-lines">
                    <div className="hline top-[15%]" />
                    <div className="hline bottom-[20%]" />
                    <div className="vline left-[10%]" />
                    <div className="vline right-[15%]" />
                </div>

                <Card className="premium-card p-12 max-w-2xl text-center border-zinc-200 dark:border-zinc-800 shadow-2xl z-10">
                    <div className="space-y-6 flex flex-col items-center">
                        <div className="h-20 w-20 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shadow-inner">
                            <Settings className="h-10 w-10 text-zinc-400 dark:text-zinc-600" />
                        </div>
                        <div className="text-2xl md:text-3xl font-black text-zinc-950 dark:text-white italic tracking-tighter uppercase">
                            Environment Settings
                        </div>
                        <p className="text-zinc-500 dark:text-zinc-400 max-w-md mx-auto text-sm leading-relaxed font-medium">
                            Configure API keys, adjust global scrape behaviors, and modify the core UI intelligence configurations here.
                        </p>
                        <div className="pt-8 w-full border-t border-zinc-200 dark:border-zinc-800 mt-8">
                            <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-6">Database Tools</h3>
                            <SeedButton />
                        </div>
                    </div>
                </Card>
            </div>
        </DashboardLayout>
    );
}
