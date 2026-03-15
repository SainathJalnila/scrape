import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(
    _req: NextRequest,
    { params }: { params: { slug: string } }
) {
    try {
        const business = await (prisma as any).business.findUnique({
            where: { slug: params.slug },
            include: {
                reviews: {
                    orderBy: { createdAt: 'desc' },
                    take: 100,
                },
            },
        });

        if (!business) {
            return NextResponse.json({ error: 'Business not found' }, { status: 404 });
        }

        return NextResponse.json(business);
    } catch (err: any) {
        console.error('[API] /api/businesses/[slug] error:', err.message);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
