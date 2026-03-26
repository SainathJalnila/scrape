import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NovaBackground } from '@/components/ui/nova-background';
import { Card } from '@/components/ui/card';
import { Database } from 'lucide-react';

export default function DataHubPage() {
    return (
        <DashboardLayout>
            <div className="relative animate-in fade-in duration-700 min-h-[calc(100vh-80px)] flex items-center justify-center p-6">
                <NovaBackground />
                <div className="accent-lines">
                    <div className="hline top-[35%]" />
                    <div className="hline bottom-[40%]" />
                    <div className="vline left-[30%]" />
                    <div className="vline right-[25%]" />
                </div>

                <Card className="glass-container p-12 max-w-2xl text-center border-zinc-200 dark:border-zinc-800/50 shadow-2xl z-10">
                    <div className="space-y-6 flex flex-col items-center">
                        <div className="h-20 w-20 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shadow-inner relative overflow-hidden">
                            <Database className="h-10 w-10 text-zinc-400 dark:text-zinc-600 relative z-10" />
                        </div>
                        <h1 className="text-3xl font-black text-zinc-950 dark:text-white italic tracking-tighter uppercase">
                            Data Hub Core
                        </h1>
                        <p className="text-zinc-500 dark:text-zinc-400 max-w-md mx-auto text-sm leading-relaxed font-medium">
                            A centralized vault for analyzing and mapping your scraped data points in bulk. Batch transformations and API relays are being configured.
                        </p>
                        <div className="pt-4">
                            <span className="px-4 py-2 rounded-full border border-sky-500/20 bg-sky-500/10 text-[10px] font-black uppercase tracking-widest text-sky-600 dark:text-sky-500">
                                Coming Soon
                            </span>
                        </div>
                    </div>
                </Card>
            </div>
        </DashboardLayout>
    );
}
