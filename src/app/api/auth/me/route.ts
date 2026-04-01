import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const user = await (prisma as any).user.findUnique({
            where: { id: session.id },
            select: {
                id: true,
                email: true,
                role: true,
                createdAt: true,
            }
        });

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 });
        }

        // Generate a display name from email if name doesn't exist
        const displayName = user.email.split('@')[0];
        const initials = displayName.substring(0, 2).toUpperCase();

        return NextResponse.json({
            ...user,
            displayName,
            initials
        });
    } catch (error: any) {
        console.error('[API] Auth Me Error:', error);
        return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
    }
}
