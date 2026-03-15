import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';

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
    if (!slug) {
        console.warn('[DEBUG] getBusiness called with empty slug');
        return null;
    }
    // Normalize the slug: replace spaces with dashes and collapse multiple dashes
    const normalizedSlug = slug.toLowerCase().replace(/\s+/g, '-').replace(/-+/g, '-').trim();
    
    console.log(`[DEBUG] getBusiness called with slug: "${slug}", normalized to: "${normalizedSlug}"`);
    
    try {
        // Try normalized slug first
        let business = await (prisma as any).business.findUnique({
            where: { slug: normalizedSlug },
            include: {
                reviews: {
                    orderBy: { createdAt: 'desc' },
                    take: 100,
                },
            },
        });

        // If not found, try exact matches (case-insensitive)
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

        if (!business) {
            console.log(`[DEBUG] No business found for slug: "${slug}" or normalized: "${normalizedSlug}"`);
            return null;
        }

        console.log(`[DEBUG] Found business: ${business.name} (id: ${business.id})`);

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

function StarRating({ rating }: { rating: number }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} style={{ color: i < Math.round(rating) ? '#f59e0b' : '#334155', fontSize: 18 }}>★</span>
            ))}
            <span style={{ marginLeft: 6, fontWeight: 700, color: '#f59e0b' }}>{rating.toFixed(1)}</span>
        </div>
    );
}

function SourceBadge({ source }: { source: string | null }) {
    const color = source?.includes('.in') ? '#10b981'
        : source?.includes('yelp') ? '#ef4444'
            : source?.includes('google') ? '#3b82f6'
                : '#6366f1';
    return (
        <span style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 600,
            background: `${color}22`,
            color,
            border: `1px solid ${color}44`,
        }}>
            {source || 'Unknown Source'}
        </span>
    );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const biz = await getBusiness(slug);
    if (!biz) return { title: 'Business Not Found' };
    return {
        title: `${biz.name} – Business Profile`,
        description: `Business details for ${biz.name}. Address: ${biz.address || biz.city || biz.location || 'N/A'}. Phone: ${biz.phone || 'N/A'}.`,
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
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
            />
            <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {/* Header */}
                <header style={{
                    background: 'rgba(10,10,15,0.95)',
                    backdropFilter: 'blur(20px)',
                    borderBottom: '1px solid var(--border)',
                    padding: '0 24px',
                    position: 'sticky', top: 0, zIndex: 100,
                }}>
                    <div style={{ maxWidth: 900, margin: '0 auto', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <a href="/" style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            textDecoration: 'none', color: 'inherit',
                        }}>
                            <div style={{
                                width: 32, height: 32, borderRadius: 8,
                                background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                                </svg>
                            </div>
                            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>YP Scraper</span>
                        </a>
                        <a href="/" style={{
                            fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'none',
                            display: 'flex', alignItems: 'center', gap: 6,
                        }}>
                            ← Back to Dashboard
                        </a>
                    </div>
                </header>

                <main style={{ maxWidth: 900, margin: '0 auto', padding: '32px 20px' }}>
                    {/* Business Card */}
                    <div style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border)',
                        borderRadius: 16,
                        padding: '28px 28px 24px',
                        marginBottom: 24,
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                            <div>
                                <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                                    {biz.name}
                                </h1>
                                <SourceBadge source={biz.source} />
                            </div>
                            {biz.rating && <StarRating rating={biz.rating} />}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px 24px' }}>
                            {biz.address && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Address</div>
                                    <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                                        {[biz.address, biz.city, biz.state, biz.zip].filter(Boolean).join(', ')}
                                    </div>
                                </div>
                            )}

                            {biz.phone && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Phone</div>
                                    <a href={`tel:${biz.phone}`} style={{ fontSize: 14, color: '#818cf8', textDecoration: 'none', fontWeight: 600 }}>
                                        {biz.phone}
                                    </a>
                                </div>
                            )}

                            {websiteHref && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Website</div>
                                    <a href={websiteHref} target="_blank" rel="noreferrer noopener" style={{ fontSize: 14, color: '#818cf8', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
                                        {biz.website.replace(/^https?:\/\//, '')}
                                    </a>
                                </div>
                            )}

                            {biz.category && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Category</div>
                                    <span style={{
                                        display: 'inline-block', padding: '2px 10px', borderRadius: 20,
                                        fontSize: 12, fontWeight: 500,
                                        background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8',
                                        border: '1px solid rgba(99, 102, 241, 0.25)',
                                    }}>{biz.category}</span>
                                </div>
                            )}

                            {biz.reviewCount !== null && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Reviews</div>
                                    <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{biz.reviewCount?.toLocaleString()} review{biz.reviewCount !== 1 ? 's' : ''}</div>
                                </div>
                            )}

                            {biz.location && (
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Search Location</div>
                                    <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{biz.location}</div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Reviews Section */}
                    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden' }}>
                        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                                Customer Reviews
                            </h2>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {biz.reviews.length} review{biz.reviews.length !== 1 ? 's' : ''} scraped
                            </span>
                        </div>

                        {biz.reviews.length === 0 ? (
                            <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                                <div style={{ fontSize: 32, marginBottom: 10 }}>💬</div>
                                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>No reviews scraped yet</div>
                                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                                    Enable "Scrape Reviews" when starting a job to collect reviews.
                                </div>
                            </div>
                        ) : (
                            <div>
                                {biz.reviews.map((review, idx) => (
                                    <div
                                        key={review.id}
                                        style={{
                                            padding: '18px 24px',
                                            borderBottom: idx < biz.reviews.length - 1 ? '1px solid rgba(42, 42, 69, 0.6)' : 'none',
                                            transition: 'background 0.2s',
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <div style={{
                                                    width: 34, height: 34, borderRadius: '50%',
                                                    background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: 14, fontWeight: 700, color: 'white', flexShrink: 0,
                                                }}>
                                                    {(review.reviewerName || 'A')[0].toUpperCase()}
                                                </div>
                                                <div>
                                                    {review.profileLink ? (
                                                        <a href={review.profileLink} target="_blank" rel="noreferrer noopener"
                                                            style={{ fontSize: 14, fontWeight: 600, color: '#818cf8', textDecoration: 'none' }}>
                                                            {review.reviewerName || 'Anonymous'}
                                                        </a>
                                                    ) : (
                                                        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                                                            {review.reviewerName || 'Anonymous'}
                                                        </span>
                                                    )}
                                                    {review.reviewDate && (
                                                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{review.reviewDate}</div>
                                                    )}
                                                </div>
                                            </div>
                                            {review.rating !== null && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                    {Array.from({ length: 5 }).map((_, i) => (
                                                        <span key={i} style={{ color: i < Math.round(review.rating!) ? '#f59e0b' : '#334155', fontSize: 14 }}>★</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        {review.reviewText && (
                                            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0, paddingLeft: 44 }}>
                                                {review.reviewText}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </main>

                <footer style={{ padding: '24px', textAlign: 'center', borderTop: '1px solid var(--border)', marginTop: 48 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        YP Scraper © {new Date().getFullYear()} · <a href="/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Dashboard</a>
                    </span>
                </footer>
            </div>
        </>
    );
}
