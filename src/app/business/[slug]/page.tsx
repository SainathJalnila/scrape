import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import {
    Globe,
    Phone,
    MapPin,
    Search,
    Database,
    Zap,
    Star,
    ArrowLeft,
    MessageSquare,
    Building2,
    ExternalLink
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NovaBackground } from "@/components/ui/nova-background";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Review {
    id: number;
    reviewerName: string | null;
    rating: number | null;
    reviewText: string | null;
    reviewDate: string | null;
    profileLink: string | null;
    source: string | null;
    createdAt: string;
}

interface Business {
    id: number;
    name: string;
    slug: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    website: string | null;
    rating: number | null;
    reviewCount: number | null;
    category: string | null;
    location: string | null;
    source: string | null;
    createdAt: string;
    reviews: Review[];
}

async function getBusiness(slug: string): Promise<Business | null> {
    if (!slug) return null;
    const normalizedSlug = slug.toLowerCase().replace(/\s+/g, '-').replace(/-+/g, '-').trim();

    try {
        let business = await (prisma as any).business.findUnique({
            where: { slug: normalizedSlug },
            include: {
                reviews: {
                    orderBy: { createdAt: 'desc' },
                    take: 100,
                },
            },
        });

        if (!business) {
            business = await (prisma as any).business.findFirst({
                where: {
                    OR: [
                        { slug: { equals: slug, mode: 'insensitive' } },
                        { slug: { equals: normalizedSlug, mode: 'insensitive' } }
                    ]
                },
                include: {
                    reviews: { orderBy: { createdAt: 'desc' }, take: 100 }
                }
            });
        }

        if (!business) return null;

        return {
            ...business,
            createdAt: business.createdAt.toISOString(),
            reviews: business.reviews.map((r: any) => ({
                ...r,
                createdAt: r.createdAt.toISOString(),
            })),
        } as any;
    } catch (error) {
        console.error('[DEBUG] Error fetching business by slug:', error);
        return null;
    }
}

function StarRating({ rating, size = 18 }: { rating: number; size?: number }) {
    return (
        <div className="flex items-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
                <Star
                    key={i}
                    size={size}
                    className={cn(
                        "transition-colors",
                        i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-zinc-800"
                    )}
                />
            ))}
            <span className="ml-2 font-black text-amber-500 tracking-tighter">{rating.toFixed(1)}</span>
        </div>
    );
}

function SourceBadge({ source }: { source: string | null }) {
    const isYelp = source?.toLowerCase().includes('yelp');
    const isGoogle = source?.toLowerCase().includes('google');
    const isYellow = source?.toLowerCase().includes('yellow');

    return (
        <span className={cn(
            "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.2em] border transition-all duration-300",
            isYelp ? "bg-red-500/10 text-red-500 border-red-500/20" :
                isGoogle ? "bg-blue-500/10 text-blue-500 border-blue-500/20" :
                    isYellow ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                        "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
        )}>
            {source || 'External Node'}
        </span>
    );
}

function normalizeWhatsAppPhone(phone: string): string {
    if (!phone) return '';
    return phone.replace(/\D/g, ''); // Remove all non-numeric characters
}

function generateWhatsAppUrl(phone: string, businessName: string): string {
    const normalizedPhone = normalizeWhatsAppPhone(phone);
    const message = `Hello ${businessName}, I found your business online and wanted to connect.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const biz = await getBusiness(slug);
    if (!biz) return { title: 'Intelligence Node Not Found' };
    return {
        title: `${biz.name} | Extractly Intelligence Node`,
        description: `Deep analysis of ${biz.name} - Intelligence Repository Access.`,
    };
}

export default async function BusinessProfilePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const biz = await getBusiness(slug);
    if (!biz) notFound();

    const websiteHref = biz.website
        ? (biz.website.startsWith('http') ? biz.website : `https://${biz.website}`)
        : null;

    const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        name: biz.name,
        address: biz.address,
        telephone: biz.phone,
        url: websiteHref,
        aggregateRating: biz.rating ? {
            '@type': 'AggregateRating',
            ratingValue: biz.rating,
            reviewCount: biz.reviewCount || biz.reviews.length,
        } : undefined,
    };

    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-300 selection:bg-zinc-100 selection:text-zinc-900 font-sans">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
            />
            <style dangerouslySetInnerHTML={{
                __html: `
                .glass-container {
                    background: rgba(9, 9, 11, 0.6);
                    backdrop-filter: blur(20px);
                    border: 1px solid rgba(39, 39, 42, 0.5);
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                }
                .accent-lines .hline {
                    position: fixed; left: 0; right: 0; height: 1px;
                    background: linear-gradient(90deg, transparent, rgba(161, 161, 170, 0.1), transparent);
                    z-index: 1; pointer-events: none;
                }
                .accent-lines .vline {
                    position: fixed; top: 0; bottom: 0; width: 1px;
                    background: linear-gradient(180deg, transparent, rgba(161, 161, 170, 0.1), transparent);
                    z-index: 1; pointer-events: none;
                }
                @keyframes slideRight { from { transform: translateX(-100%); } to { transform: translateX(100vw); } }
                .shimmer { position: relative; overflow: hidden; }
                .shimmer::after {
                    content: ""; position: absolute; inset: 0;
                    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent);
                    animation: slideRight 3s infinite;
                }
            `}} />

            <NovaBackground />

            {/* Architectural Accents */}
            <div className="accent-lines">
                <div className="hline top-[15%]" />
                <div className="hline bottom-[20%]" />
                <div className="vline left-[10%]" />
                <div className="vline right-[15%]" />
            </div>

            {/* Header */}
            <header className="sticky top-0 z-[50] border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-xl">
                <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 md:h-20 flex items-center justify-between">
                    <Link href="/" className="group flex items-center gap-3 md:gap-4 hover:opacity-80 transition-all">
                        <div className="h-8 w-8 md:h-10 md:w-10 rounded-xl bg-zinc-100 flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.1)] group-hover:scale-110 transition-transform">
                            <Zap className="h-4 w-4 md:h-5 md:w-5 text-zinc-950 fill-zinc-950" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-xs md:text-sm font-black tracking-[0.3em] text-zinc-100 uppercase italic leading-none">Extractly</span>
                            <span className="text-[8px] md:text-[10px] font-bold tracking-widest text-zinc-500 uppercase mt-1">Intelligence Grid</span>
                        </div>
                    </Link>
                    <Link href="/">
                        <Button variant="ghost" className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-100 transition-colors gap-2 px-2 md:px-4">
                            <ArrowLeft className="h-3 w-3 md:h-4 md:w-4" />
                            <span className="hidden sm:inline">Return to Core</span>
                        </Button>
                    </Link>
                </div>
            </header>

            <main className="relative z-10  mx-auto px-4 md:px-6 py-6 md:py-12 space-y-6 md:space-y-8">
                {/* Business Information Card */}
                <Card className="glass-container overflow-hidden border-zinc-800/50 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <div className="p-6 md:p-12 space-y-6 md:space-y-8">
                        <div className="flex flex-col lg:flex-row justify-between items-start gap-6 md:gap-8">
                            <div className="space-y-4 flex-1 w-full min-w-0">
                                <div className="flex flex-wrap items-center gap-3">
                                    <SourceBadge source={biz.source} />
                                    <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest border border-zinc-800 px-2 py-0.5 rounded">ID: #{biz.id}</span>
                                </div>
                                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white italic tracking-tighter leading-tight break-words">
                                    {biz.name}
                                </h1>
                                <div className="flex flex-wrap items-center gap-4 md:gap-6">
                                    {biz.rating && <StarRating rating={biz.rating} size={20} />}
                                    {biz.reviewCount !== null && (
                                        <div className="flex items-center gap-2 text-zinc-500">
                                            <MessageSquare className="h-4 w-4" />
                                            <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">{biz.reviewCount} Reports</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col sm:flex-row w-full lg:w-auto gap-3 shrink-0">
                                {biz.phone && (
                                    <Link href={generateWhatsAppUrl(biz.phone, biz.name)} target="_blank" className="w-full sm:w-auto">
                                        <Button className="w-full sm:w-auto h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl bg-[#25D366] text-white hover:bg-[#20bd5a] font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-[0_10px_30px_rgba(37,211,102,0.15)] border-0 transition-colors">
                                            <MessageSquare className="h-4 w-4" />
                                            Chat on WhatsApp
                                        </Button>
                                    </Link>
                                )}
                                {websiteHref && (
                                    <Link href={websiteHref} target="_blank" className="w-full sm:w-auto">
                                        <Button className="w-full sm:w-auto h-12 md:h-14 px-6 md:px-8 rounded-xl md:rounded-2xl bg-zinc-100 text-zinc-950 hover:bg-zinc-300 font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-[0_10px_30px_rgba(255,255,255,0.1)]">
                                            WebSite
                                            <ExternalLink className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pt-8 border-t border-zinc-800/50">
                            {[
                                { label: 'Geographic Sector', value: biz.address ? [biz.address, biz.city, biz.state, biz.zip].filter(Boolean).join(', ') : 'N/A', icon: MapPin },
                                { label: 'Connectivity', value: biz.phone || 'Inactive', icon: Phone, isLink: biz.phone ? `tel:${biz.phone}` : null },
                                { label: 'Classification', value: biz.category || 'Unclassified', icon: Building2 },
                                { label: 'Global Coordinate', value: biz.location || 'N/A', icon: Globe },
                            ].map((item, idx) => (
                                <div key={idx} className="space-y-3">
                                    <div className="flex items-center gap-2 text-zinc-600">
                                        <item.icon className="h-3 w-3" />
                                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">{item.label}</span>
                                    </div>
                                    <div className="text-sm font-bold text-zinc-200">
                                        {item.isLink ? (
                                            <a href={item.isLink} className="text-zinc-100 hover:text-white underline decoration-zinc-800 transition-colors italic">
                                                {item.value}
                                            </a>
                                        ) : (
                                            item.value
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                {/* Reviews Section */}
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="h-8 w-1 bg-zinc-100 rounded-full" />
                            <h2 className="text-xl font-black text-white italic uppercase tracking-tight">Intelligence Reports</h2>
                        </div>
                        <div className="px-4 py-2 rounded-xl bg-zinc-900/50 border border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                            {biz.reviews.length} Verified Blocks
                        </div>
                    </div>

                    {biz.reviews.length === 0 ? (
                        <Card className="glass-container p-20 text-center border-zinc-800/50">
                            <div className="max-w-xs mx-auto space-y-4">
                                <div className="h-16 w-16 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
                                    <MessageSquare className="h-8 w-8 text-zinc-700" />
                                </div>
                                <h3 className="text-lg font-bold text-zinc-200 italic">No Intelligence Collected</h3>
                                <p className="text-xs text-zinc-500 uppercase tracking-widest leading-relaxed">Activate review harvesting in the primary dashboard to populate this data node.</p>
                            </div>
                        </Card>
                    ) : (
                        <div className="grid gap-4">
                            {biz.reviews.map((review, idx) => (
                                <Card key={review.id} className="glass-container border-zinc-800/50 hover:border-zinc-700 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${idx * 50}ms` }}>
                                    <div className="p-6 md:p-8 space-y-6">
                                        <div className="flex justify-between items-start gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-lg font-black text-zinc-200 shadow-xl italic">
                                                    {(review.reviewerName || 'A')[0].toUpperCase()}
                                                </div>
                                                <div className="space-y-1">
                                                    {review.profileLink ? (
                                                        <a href={review.profileLink} target="_blank" className="text-sm font-black text-white hover:text-zinc-300 transition-colors uppercase tracking-tight">
                                                            {review.reviewerName || 'Anonymous Agent'}
                                                        </a>
                                                    ) : (
                                                        <span className="text-sm font-black text-white uppercase tracking-tight">
                                                            {review.reviewerName || 'Anonymous Agent'}
                                                        </span>
                                                    )}
                                                    <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest flex items-center gap-2">
                                                        <span>{review.reviewDate}</span>
                                                        <span>•</span>
                                                        <div className="flex gap-0.5">
                                                            {Array.from({ length: 5 }).map((_, i) => (
                                                                <Star key={i} size={8} className={cn(i < Math.round(review.rating || 0) ? "fill-zinc-400 text-zinc-400" : "text-zinc-800")} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            {review.rating !== null && (
                                                <div className="bg-zinc-900/50 border border-zinc-800 px-3 py-1 rounded-lg text-amber-500 font-black text-sm italic tracking-tighter shadow-inner">
                                                    {review.rating.toFixed(1)}
                                                </div>
                                            )}
                                        </div>
                                        {review.reviewText && (
                                            <p className="text-sm text-zinc-400 leading-relaxed font-medium pl-14">
                                                {review.reviewText}
                                            </p>
                                        )}
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            <footer className="relative z-10 py-16 border-t border-zinc-900/50 mt-20 bg-zinc-950/40">
                <div className="max-w-6xl mx-auto px-6 text-center space-y-4">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <Zap className="h-4 w-4 text-zinc-600" />
                        <span className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-600">Unified Intelligence Grid</span>
                    </div>
                    <p className="text-[10px] text-zinc-600 uppercase tracking-widest leading-relaxed">
                        Extractly © {new Date().getFullYear()} · Distributed Intelligence Nodes · High Fidelity Data Synthesis
                    </p>
                </div>
            </footer>
        </div>
    );
}

