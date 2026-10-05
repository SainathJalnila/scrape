import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const sessionUserId = session.id;
        const isAdmin = session.role === 'SUPERADMIN';

        const { searchParams } = new URL(request.url);
        const category = searchParams.get('category');
        const location = searchParams.get('location');
        const source = searchParams.get('source');
        const jobId = searchParams.get('jobId');
        const search = searchParams.get('search');
        const status = searchParams.get('status');
        const stage = searchParams.get('stage') || searchParams.get('pipelineStage');
        const whatsappStatus = searchParams.get('whatsappStatus');
        const filterUserId = searchParams.get('userId');
        const page = parseInt(searchParams.get('page') || '1');
        const pageSize = parseInt(searchParams.get('limit') || '10');

        let where: any = {};

        if (isAdmin) {
            if (filterUserId) {
                where.userId = parseInt(filterUserId);
            }
        } else {
            where.userId = sessionUserId;
        }

        if (category) where.category = category;
        if (location) where.location = location;
        if (source) where.source = source;
        if (jobId) where.jobId = jobId;
        if (status) where.status = status;
        if (stage) where.pipelineStage = stage;
        if (whatsappStatus) where.whatsappStatus = whatsappStatus;
        if (search) {
            const orConditions: any[] = [
                { name: { contains: search } },
                { city: { contains: search } },
                { address: { contains: search } },
            ];

            const numSearch = Number(search);
            if (!isNaN(numSearch) && numSearch > 0) {
                orConditions.push({ id: numSearch });
            }

            where.OR = orConditions;
        }

        const [businesses, total, jobs, categoryData, locationData, sourceData] = await Promise.all([
            prisma.business.findMany({
                where,
                skip: (page - 1) * pageSize,
                take: pageSize,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.business.count({ where }),
            (prisma as any).scrapeJob.findMany({
                where: where.userId ? { userId: where.userId } : {},
                select: { id: true, createdAt: true },
                orderBy: { createdAt: 'desc' }
            }),
            prisma.business.findMany({ 
                where: { userId: where.userId }, 
                distinct: ['category'], 
                select: { category: true } 
            }),
            prisma.business.findMany({ 
                where: { userId: where.userId }, 
                distinct: ['location'], 
                select: { location: true } 
            }),
            prisma.business.findMany({ 
                where: { userId: where.userId }, 
                distinct: ['source'], 
                select: { source: true } 
            })
        ]);

        // Fetch latest timeline events for all businesses
        const businessIds = businesses.map(b => b.id);
        const latestTimelineEvents = businessIds.length > 0 ? await (prisma as any).timeline.findMany({
            where: {
                businessId: { in: businessIds },
                ...(where.userId ? { userId: where.userId } : {}),
            },
            orderBy: { createdAt: 'desc' },
        }) : [];

        // Group timeline events by business and get the latest for each
        const latestTimelineByBusiness = new Map();
        latestTimelineEvents.forEach((event: any) => {
            if (!latestTimelineByBusiness.has(event.businessId)) {
                latestTimelineByBusiness.set(event.businessId, event);
            }
        });

        // Attach latest timeline to businesses
        const businessesWithTimeline = businesses.map((business: any) => ({
            ...business,
            latestTimeline: latestTimelineByBusiness.get(business.id) || null
        }));

        // Count businesses per job
        const jobCounts = await prisma.business.groupBy({
            by: ['jobId'],
            where: { 
                ...(where.userId ? { userId: where.userId } : {}),
                jobId: { not: null } 
            },
            _count: { jobId: true },
        });
        const jobCountMap = new Map(jobCounts.map(j => [j.jobId, j._count.jobId]));

        const jobStats = (jobs as any[]).map(j => ({
            jobId: j.id,
            count: jobCountMap.get(j.id) ?? 0,
            createdAt: j.createdAt,
        }));

        const categories = categoryData.map(c => c.category).filter(Boolean);
        const locations = locationData.map(l => l.location).filter(Boolean);
        const sources = sourceData.map(s => s.source).filter(Boolean);

        return NextResponse.json({
            businesses: businessesWithTimeline,
            meta: {
                total,
                page,
                pageSize,
                totalPages: Math.ceil(total / pageSize),
                filters: {
                    categories,
                    locations,
                    sources,
                    jobIds: jobStats.map(j => j.jobId),
                },
                jobStats,
            },
        });
    } catch (error: any) {
        console.error('[API] Error fetching businesses:', error);
        return NextResponse.json({ 
            error: 'Failed to fetch data', 
            details: error?.message || error?.toString() || 'Unknown error' 
        }, { status: 500 });
    }
}
