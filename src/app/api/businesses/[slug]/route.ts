import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const business = await (prisma as any).business.findFirst({
            where: { 
                slug: slug,
                userId: userId
            },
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
