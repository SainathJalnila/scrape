import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const { searchParams } = new URL(request.url);
        const category = searchParams.get('category');
        const location = searchParams.get('location');
        const source = searchParams.get('source');
        const jobId = searchParams.get('jobId');
        const search = searchParams.get('search');
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = 50;

        let where: any = { userId };

        if (category) where.category = category;
        if (location) where.location = location;
        if (source) where.source = source;
        if (jobId) where.jobId = jobId;
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { city: { contains: search, mode: 'insensitive' } },
                { address: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [businesses, total, jobs] = await Promise.all([
            prisma.business.findMany({
                where,
                skip: (page - 1) * pageSize,
                take: pageSize,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.business.count({ where }),
            (prisma as any).scrapeJob.findMany({
                where: { userId },
                select: { id: true, createdAt: true },
                orderBy: { createdAt: 'desc' }
            })
        ]);

        const jobStats = (jobs as any[]).map(j => ({
            jobId: j.id,
            createdAt: j.createdAt
        }));

        return NextResponse.json({
            businesses,
            jobStats,
            meta: {
                total,
                page,
                pageSize,
                totalPages: Math.ceil(total / pageSize),
            },
        });
    } catch (error: any) {
        console.error('[API] Error fetching businesses:', error);
        return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
    }
}
