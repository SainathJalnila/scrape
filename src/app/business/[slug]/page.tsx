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
    ExternalLink,
    Download,
    MoreVertical,
    SlidersHorizontal
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NovaBackground } from "@/components/ui/nova-background";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SmartImage } from '@/components/ui/smart-image';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Review {
    id: number;
    reviewerName: string | null;
    reviewerImage: string | null;
    rating: number | null;
    reviewText: string | null;
    reviewDate: string | null;
    profileLink: string | null;
    source: string | null;
    images: string[];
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
    images: string[];
    createdAt: string;
    status: string;
    pipelineStage?: string | null;
    leadStatus: string | null;
    leadValue: number | null;
    priority: string | null;
    reviews: Review[];
}

async function getBusiness(slug: string): Promise<Business | null> {
    if (!slug) return null;
    const normalizedSlug = slug.toLowerCase().replace(/\s+/g, '-').replace(/-+/g, '-').trim();

    try {
        let business = await (prisma as any).business.findFirst({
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
                        { slug: { equals: slug } },
                        { slug: { equals: normalizedSlug } }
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
            <span className="ml-2 font-bold text-amber-500 tracking-tighter">{rating.toFixed(1)}</span>
        </div>
    );
}

function SourceBadge({ source }: { source: string | null }) {
    const isYelp = source?.toLowerCase().includes('yelp');
    const isGoogle = source?.toLowerCase().includes('google');
    const isYellow = source?.toLowerCase().includes('yellow');

    return (
        <span className={cn(
            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] border transition-all duration-300",
            isYelp ? "bg-red-600 text-white border-red-700" :
                isGoogle ? "bg-blue-600 text-white border-blue-700" :
                    isYellow ? "bg-amber-500 text-black border-amber-600" :
                        "bg-zinc-600 text-white border-zinc-700"
        )}>
            {source || 'External Node'}
        </span>
    );
}

function normalizeWhatsAppPhone(phone: string): string {
    if (!phone) return '';
    return phone.replace(/\D/g, '');
}

function generateWhatsAppUrl(phone: string, businessName: string): string {
    const normalizedPhone = normalizeWhatsAppPhone(phone);
    const message = `Hello ${businessName}, I found your business inside the Extractly repository and wanted to connect.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const biz = await getBusiness(slug);
    if (!biz) return { title: 'Intelligence Node Not Found' };
    return {
        title: `${biz.name} | Business Intelligence Repository`,
        description: `Verified intelligence for ${biz.name} located in ${biz.city}, ${biz.state}. Category: ${biz.category}.`,
    };
}

import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { BusinessTimeline } from '@/components/dashboard/business-timeline';
import { BusinessContactActions, BusinessSmallContact } from '@/components/dashboard/business-actions';
import { TechAnalysisEmbed } from '@/components/dashboard/tech-analysis';
import { LeadWhatsAppCard } from '@/components/dashboard/lead-whatsapp-card';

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

    const floatingFab = (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button className="h-14 w-14 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-[0_8px_32px_rgba(0,0,0,0.35)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.5)] hover:scale-110 active:scale-95 transition-all outline-none border-0">
                    <SlidersHorizontal className="h-6 w-6" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                side="top"
                sideOffset={16}
                className="w-64 p-3 rounded-2xl shadow-2xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col gap-2 relative"
            >
                 <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-500 italic px-2">Entity Actions</DropdownMenuLabel>
                 <div className="px-2 pb-2">
                    <BusinessContactActions
                        businessId={biz.id}
                        businessName={biz.name}
                        phone={biz.phone}
                        isLead={biz.status === 'LEAD'}
                        leadStatus={biz.leadStatus}
                        leadValue={biz.leadValue}
                        priority={biz.priority}
                        variant="compact"
                    />
                 </div>

                 <DropdownMenuSeparator className="mx-2" />

                 {websiteHref && (
                    <DropdownMenuItem asChild>
                        <Link href={websiteHref} target="_blank" className="flex items-center gap-3 text-xs font-bold cursor-pointer rounded-xl p-3 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors">
                            <ExternalLink className="h-4 w-4" />
                            Visit Original Website
                        </Link>
                    </DropdownMenuItem>
                 )}

                 <DropdownMenuItem asChild>
                    <a href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(biz, null, 2))}`} download={`${biz.slug}-data.json`} className="flex items-center gap-3 text-xs font-bold cursor-pointer rounded-xl p-3 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors">
                        <Download className="h-4 w-4" />
                        Export JSON Source Data
                    </a>
                 </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    return (
        <DashboardLayout floatingChildren={floatingFab}>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
            />
            <div className="relative animate-in fade-in duration-700">
                {/* <NovaBackground /> */}

                {/* Architectural Accents */}
                <div className="accent-lines">
                    <div className="hline top-[15%]" />
                    <div className="hline bottom-[20%]" />
                    <div className="vline left-[10%]" />
                    <div className="vline right-[15%]" />
                </div>

                {/* Business Information Card */}
                <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800">
                    <div className="p-6 md:p-12 space-y-6 md:space-y-8">
                        <div className="flex flex-col xl:flex-row justify-between items-start gap-6 md:gap-8">
                            <div className="space-y-4 flex-1 w-full min-w-0">
                                <div className="flex flex-wrap items-center gap-3">
                                    <SourceBadge source={biz.source} />
                                    <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-500 uppercase tracking-widest border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 rounded">ID: #{biz.id}</span>
                                    {biz.pipelineStage === 'OUTREACH_READY' ? (
                                        <span className="text-[10px] font-bold uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                                            Outreach-Ready 🚀
                                        </span>
                                    ) : biz.pipelineStage === 'QUALIFIED' ? (
                                        <span className="text-[10px] font-bold uppercase tracking-widest bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                                            Qualified Lead 🎯
                                        </span>
                                    ) : biz.pipelineStage === 'ENRICHED' ? (
                                        <span className="text-[10px] font-bold uppercase tracking-widest bg-sky-500/20 text-sky-400 border border-sky-500/30 px-2.5 py-0.5 rounded-full">
                                            Enriched Prospect
                                        </span>
                                    ) : null}
                                </div>
                                <div className="text-2xl md:text-3xl font-bold text-zinc-950 dark:text-white tracking-tighter leading-tight break-words">
                                    {biz.name}
                                </div>
                                <div className="flex flex-wrap items-center gap-4 md:gap-6">
                                    {biz.rating && <StarRating rating={biz.rating} size={20} />}
                                    {biz.reviewCount !== null && (
                                        <div className="flex items-center gap-2 text-zinc-500">
                                            <MessageSquare className="h-4 w-4" />
                                            <span className="text-[10px] md:text-xs font-semibold uppercase tracking-widest">{biz.reviewCount} Reports</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col sm:flex-row w-full lg:w-auto gap-3 shrink-0">
                                {/* Actions moved to floating button */}
                                <div className="hidden">
                                     Actions have been moved to the floating menu
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pt-8 border-t border-zinc-200 dark:border-zinc-800">
                            {[
                                { label: 'Geographic Sector', value: biz.address ? [biz.address, biz.city, biz.state, biz.zip].filter(Boolean).join(', ') : 'N/A', icon: MapPin },
                                { label: 'Connectivity', value: biz.phone || 'Inactive', icon: Phone, isLink: biz.phone ? `tel:${biz.phone}` : null },
                                { label: 'Classification', value: biz.category || 'Unclassified', icon: Building2 },
                                { label: 'Global Coordinate', value: biz.location || 'N/A', icon: Globe },
                            ].map((item, idx) => (
                                <div key={idx} className="space-y-3">
                                    <div className="flex items-center gap-2 text-zinc-500">
                                        <item.icon className="h-3 w-3" />
                                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">{item.label}</span>
                                    </div>
                                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-200">
                                        {item.isLink && item.label === 'Connectivity' && biz.phone ? (
                                            <BusinessSmallContact
                                                businessId={biz.id}
                                                phone={biz.phone}
                                                label={item.label}
                                                value={item.value}
                                            />
                                        ) : item.isLink ? (
                                            <a href={item.isLink} className="text-zinc-950 dark:text-zinc-100 hover:opacity-80 transition-colors italic">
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

                {/* Tech Analysis Section */}
                {websiteHref && (
                    <div className="mt-8">
                        <TechAnalysisEmbed url={websiteHref} businessName={biz.name} />
                    </div>
                )}

                {/* Photo Gallery Section */}
                {(biz as any).images?.length > 0 && (
                    <div className="mt-8 space-y-4">
                        <div className="flex items-center gap-4">
                            <div className="h-8 w-1 bg-zinc-950 dark:bg-zinc-100 rounded-full" />
                            <h2 className="text-xl font-bold text-zinc-950 dark:text-white uppercase tracking-tight">Photo Gallery</h2>
                            <div className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">
                                {(biz as any).images.length} Images
                            </div>
                        </div>
                        <Card className="premium-card overflow-hidden border-zinc-200 dark:border-zinc-800">
                            <div className="p-4 md:p-6">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 md:gap-3">
                                    {(biz as any).images.map((src: string, idx: number) => (
                                        <a
                                            key={idx}
                                            href={src}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="group relative aspect-square overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all duration-300 shadow-sm"
                                        >
                                            <SmartImage
                                                src={src}
                                                alt={`${biz.name} photo ${idx + 1}`}
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                            />
                                            <div className="absolute inset-0 bg-transparent group-hover:bg-zinc-950/40 transition-all duration-300 flex items-center justify-center">
                                                <ExternalLink className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 drop-shadow-lg" />
                                            </div>
                                        </a>
                                    ))}
                                </div>
                            </div>
                        </Card>
                    </div>
                )}

                {/* Timeline Grid Layout */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 mt-12">
                    <div className="xl:col-span-8 space-y-12">
                        {/* Reviews Section */}
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="h-8 w-1 bg-zinc-950 dark:bg-zinc-100 rounded-full" />
                                    <h2 className="text-xl font-bold text-zinc-950 dark:text-white uppercase tracking-tight">Intelligence Reports</h2>
                                </div>
                                <div className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                                    {biz.reviews.length} Verified Blocks
                                </div>
                            </div>

                            {biz.reviews.length === 0 ? (
                                <Card className="premium-card p-20 text-center border-zinc-200 dark:border-zinc-800">
                                    <div className="max-w-xs mx-auto space-y-4">
                                        <div className="h-16 w-16 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
                                            <MessageSquare className="h-8 w-8 text-zinc-400 dark:text-zinc-700" />
                                        </div>
                                        <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-200 italic">No Intelligence Collected</h3>
                                        <p className="text-xs text-zinc-500 uppercase tracking-widest leading-relaxed">Activate review harvesting in the primary dashboard to populate this data node.</p>
                                    </div>
                                </Card>
                            ) : (
                                <div className="grid gap-4">
                                    {biz.reviews.map((review, idx) => (
                                        <Card key={review.id} className="premium-card border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${idx * 50}ms` }}>
                                            <div className="p-6 md:p-8 space-y-6">
                                                <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                                                    <div className="flex items-center gap-4">
                                                        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden flex items-center justify-center text-lg font-bold text-zinc-950 dark:text-zinc-200 shadow-sm italic relative shrink-0">
                                                            {review.reviewerImage ? (
                                                                <SmartImage
                                                                    src={review.reviewerImage}
                                                                    alt={review.reviewerName || 'A'}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <span>{(review.reviewerName || 'A')[0].toUpperCase()}</span>
                                                            )}
                                                        </div>
                                                        <div className="space-y-1">
                                                            {review.profileLink ? (
                                                                <a href={review.profileLink} target="_blank" className="text-sm font-bold text-zinc-950 dark:text-white hover:opacity-80 transition-colors uppercase tracking-tight">
                                                                    {review.reviewerName || 'Anonymous Agent'}
                                                                </a>
                                                            ) : (
                                                                <span className="text-sm font-bold text-zinc-950 dark:text-white uppercase tracking-tight">
                                                                    {review.reviewerName || 'Anonymous Agent'}
                                                                </span>
                                                            )}
                                                            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-600 uppercase tracking-widest flex items-center gap-2">
                                                                <span>{review.reviewDate}</span>
                                                                <span>•</span>
                                                                <div className="flex gap-0.5">
                                                                    {Array.from({ length: 5 }).map((_, i) => (
                                                                        <Star key={i} size={8} className={cn(i < Math.round(review.rating || 0) ? "fill-zinc-400 text-zinc-500 dark:text-zinc-400" : "text-zinc-200 dark:text-zinc-800")} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {review.rating !== null && (
                                                        <div className="bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-1 rounded-lg text-amber-500 font-bold text-sm italic tracking-tighter shadow-inner">
                                                            {review.rating.toFixed(1)}
                                                        </div>
                                                    )}
                                                </div>
                                                {review.reviewText && (
                                                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium pl-0 sm:pl-14 md:pl-16">
                                                        {review.reviewText}
                                                    </p>
                                                )}
                                                {/* Review Images */}
                                                {review.images?.length > 0 && (
                                                    <div className="pl-0 sm:pl-14 md:pl-16 flex flex-wrap gap-2">
                                                        {review.images.map((src, imgIdx) => (
                                                            <a
                                                                key={imgIdx}
                                                                href={src}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="group relative h-20 w-20 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all duration-200 shrink-0"
                                                            >
                                                                <SmartImage
                                                                    src={src}
                                                                    alt={`Review ${idx + 1} photo ${imgIdx + 1}`}
                                                                    className="w-full h-full object-cover pointer-events-none"
                                                                />
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="xl:col-span-4 space-y-8">
                        <LeadWhatsAppCard
                            businessId={biz.id}
                            businessName={biz.name}
                            phone={biz.phone}
                            city={biz.city}
                            category={biz.category}
                            initialStatus={(biz as any).whatsappStatus || 'UNKNOWN'}
                            initialCheckedAt={(biz as any).whatsappCheckedAt ? new Date((biz as any).whatsappCheckedAt).toISOString() : null}
                            initialError={(biz as any).whatsappCheckError}
                            initialJid={(biz as any).whatsappJid}
                        />
                        <BusinessTimeline businessId={biz.id} />
                    </div>
                </div>
                


                {/* Mobile Floating Actions inside doc view */}
                <div className="md:hidden mt-12 mb-6">
                    <Card className="premium-card p-4 border-zinc-200 dark:border-zinc-800 space-y-3">
                         <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500 italic px-2 mb-2">Entity Actions</div>
                         <BusinessContactActions
                            businessId={biz.id}
                            businessName={biz.name}
                            phone={biz.phone}
                            isLead={biz.status === 'LEAD'}
                            leadStatus={biz.leadStatus}
                            leadValue={biz.leadValue}
                            priority={biz.priority}
                         />
                         {websiteHref && (
                            <Link href={websiteHref} target="_blank" className="w-full">
                                <Button variant="outline" className="w-full h-12 px-6 rounded-xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-md transition-all">
                                    WebSite
                                    <ExternalLink className="h-4 w-4" />
                                </Button>
                            </Link>
                         )}
                    </Card>
                </div>
            </div>
        </DashboardLayout>
    );
}
