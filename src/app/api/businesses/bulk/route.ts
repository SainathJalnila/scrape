import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        const { ids } = body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json({ error: 'IDs array is required' }, { status: 400 });
        }

        const deleteResult = await prisma.business.deleteMany({
            where: {
                id: { in: ids.map(id => parseInt(String(id))) }
            }
        });

        return NextResponse.json({
            message: `Successfully deleted ${deleteResult.count} records`,
            count: deleteResult.count
        });
    } catch (error: any) {
        console.error('[DELETE /api/businesses/bulk] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
