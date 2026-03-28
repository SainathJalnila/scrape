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

        // Fetch category distribution
        const categoryStats = await prisma.business.groupBy({
            by: ['category'],
            where: { userId },
            _count: {
                _all: true
            },
            orderBy: {
                _count: {
                    category: 'desc'
                }
            }
        });

        // Fetch location distribution
        const locationStats = await prisma.business.groupBy({
            by: ['location'],
            where: { userId },
            _count: {
                _all: true
            },
            orderBy: {
                _count: {
                    location: 'desc'
                }
            },
            take: 10
        });

        // Total count
        const totalCount = await prisma.business.count({ where: { userId } });

        // Estimate data size
        // Average business record (~1.5KB) + images/meta
        const estimatedBytesPerRow = 1536; 
        const totalBytes = totalCount * estimatedBytesPerRow;
        const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);

        // Timeline events count
        const totalEvents = await prisma.timeline.count({
            where: { business: { userId } }
        });

        // Lead count
        const totalLeads = await prisma.business.count({
            where: { userId, status: 'LEAD' as any }
        });

        return NextResponse.json({
            summary: {
                totalAssets: totalCount,
                totalEvents,
                totalLeads,
                storageAcquired: `${totalMB} MB`,
                storageBytes: totalBytes,
                healthProtocol: 'Optimal'
            },
            categories: categoryStats.map(s => ({
                name: s.category || 'Unclassified',
                count: s._count._all
            })),
            locations: locationStats.map(s => ({
                name: s.location || 'Unknown',
                count: s._count._all
            }))
        });
    } catch (error: any) {
        console.error('[API] Data Center Error:', error);
        return NextResponse.json({ error: 'Data aggregation failed' }, { status: 500 });
    }
}
