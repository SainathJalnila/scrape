import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const userId = Number(session.id);

    // 1. Time-based Activity Distribution (What time was scraped the most - approximated by creation hour)
    const timeDistQuery = await prisma.$queryRaw`
      SELECT EXTRACT(HOUR FROM "createdAt") as hour, COUNT(*) as count 
      FROM "Business" 
      WHERE "userId" = ${userId}
      GROUP BY EXTRACT(HOUR FROM "createdAt")
      ORDER BY hour ASC
    `;
    const timeDistribution = (timeDistQuery as any[]).map(row => ({
      hour: String(row.hour).padStart(2, '0') + ':00',
      count: Number(row.count)
    }));

    // 2. Top Scraped Categories
    const topCategories = await prisma.business.groupBy({
      by: ['category'],
      where: { userId, category: { not: null } },
      _count: true,
      orderBy: { _count: { category: 'desc' } },
      take: 5
    });

    // 3. Top Locations
    const topLocations = await prisma.business.groupBy({
      by: ['location'],
      where: { userId, location: { not: null } },
      _count: true,
      orderBy: { _count: { location: 'desc' } },
      take: 5
    });

    // 4. Most Responsive Businesses (most Timeline entries excluding SYSTEM)
    // We will query businesses linked to heavy timeline interactions
    const responsiveQuery = await prisma.timeline.groupBy({
        by: ['businessId'],
        where: { userId, source: { not: 'SYSTEM' } },
        _count: true,
        orderBy: { _count: { businessId: 'desc' } },
        take: 5
    });

    const responsiveBusinessIds = responsiveQuery.map(r => r.businessId);
    let mostResponsive: any[] = [];
    if (responsiveBusinessIds.length > 0) {
        const businesses = await prisma.business.findMany({
            where: { id: { in: responsiveBusinessIds }, userId },
            select: { id: true, name: true, category: true }
        });
        mostResponsive = responsiveQuery.map(r => ({
           id: r.businessId,
           name: businesses.find(b => b.id === r.businessId)?.name || 'Unknown',
           category: businesses.find(b => b.id === r.businessId)?.category || 'Unknown',
           interactions: r._count
        }));
    }

    // 5. Most Active Execution Methods (WHATSAPP vs CALL)
    const activeMethods = await prisma.timeline.groupBy({
        by: ['type'],
        where: { userId },
        _count: true,
        orderBy: { _count: { type: 'desc' } }
    });

    // 6. Lead Conversions Analytics (by category and location)
    const leadCategories = await prisma.business.groupBy({
        by: ['category'],
        where: { userId, status: 'LEAD', category: { not: null } },
        _count: true,
        orderBy: { _count: { category: 'desc' } },
        take: 5
    });

    const leadLocations = await prisma.business.groupBy({
        by: ['location'],
        where: { userId, status: 'LEAD', location: { not: null } },
        _count: true,
        orderBy: { _count: { location: 'desc' } },
        take: 5
    });

    return NextResponse.json({
        timeDistribution,
        categories: topCategories.map(c => ({ name: c.category, count: c._count })),
        locations: topLocations.map(l => ({ name: l.location, count: l._count })),
        mostResponsive,
        activeMethods: activeMethods.map(m => ({ method: m.type, count: m._count })),
        leadsByCategory: leadCategories.map(c => ({ name: c.category, count: c._count })),
        leadsByLocation: leadLocations.map(l => ({ name: l.location, count: l._count })),
    });

  } catch (error) {
    console.error('Analytics aggregation failed:', error);
    return NextResponse.json({ error: 'Failed to aggregate analytics' }, { status: 500 });
  }
}
