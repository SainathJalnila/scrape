import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);

        const category = searchParams.get('category') || '';
        const location = searchParams.get('location') || '';
        const source = searchParams.get('source') || '';
        const city = searchParams.get('city') || '';
        const state = searchParams.get('state') || '';
        const search = searchParams.get('search') || '';
        const page = parseInt(searchParams.get('page') || '1');
        const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200);
        const skip = (page - 1) * limit;

        // Build dynamic WHERE clause
        const where: any = {};

        if (category) {
            where.category = { contains: category, mode: 'insensitive' };
        }
        if (location) {
            where.location = { contains: location, mode: 'insensitive' };
        }
        if (source) {
            where.source = source;
        }
        if (city) {
            where.city = { contains: city, mode: 'insensitive' };
        }
        if (state) {
            where.state = { contains: state, mode: 'insensitive' };
        }
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { address: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [businesses, total] = await Promise.all([
            prisma.business.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.business.count({ where }),
        ]);

        // Get unique filter values for frontend dropdowns
        const [categories, locations, sources] = await Promise.all([
            prisma.business.findMany({ select: { category: true }, distinct: ['category'], where: { category: { not: null } } }),
            prisma.business.findMany({ select: { location: true }, distinct: ['location'], where: { location: { not: null } } }),
            prisma.business.findMany({ select: { source: true }, distinct: ['source'], where: { source: { not: null } } }),
        ]);

        return NextResponse.json({
            businesses,
            meta: {
                total,
                merged: 0, // Placeholder: Historical merged count is not tracked in the current DB schema per-job only.
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                filters: {
                    categories: categories.map((c) => c.category).filter(Boolean),
                    locations: locations.map((l) => l.location).filter(Boolean),
                    sources: sources.map((s) => s.source).filter(Boolean),
                },
            },
        });
    } catch (error: any) {
        console.error('[GET /api/businesses] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
