import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function DELETE(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const body = await request.json();
        const { ids } = body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json({ error: 'IDs array is required' }, { status: 400 });
        }

        const deleteResult = await prisma.business.deleteMany({
            where: {
                id: { in: ids.map(id => parseInt(String(id))) },
                userId: userId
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
