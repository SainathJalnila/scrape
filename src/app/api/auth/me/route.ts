import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
    try {
        console.log('[Diagnostic] GetSession starting...');
        const session = await getSession();
        console.log('[Diagnostic] Session result:', !!session);

        if (!session || !session.id) {
            console.warn('[Diagnostic] Unauthorized access attempted');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        console.log('[Diagnostic] Querying User ID:', session.id);
        const user = await (prisma as any).user.findUnique({
            where: { id: Number(session.id) },
            select: {
                id: true,
                email: true,
                role: true,
                createdAt: true,
            }
        });
        console.log('[Diagnostic] User found in DB:', !!user);

        if (!user) {
            console.warn('[Diagnostic] User missing from DB for ID:', session.id);
            return NextResponse.json({ error: 'User not found' }, { status: 401 });
        }

        // Generate a display name from email if name doesn't exist
        const displayName = user.email.split('@')[0];
        const initials = displayName.substring(0, 2).toUpperCase();

        console.log('[Diagnostic] Auth Me Success for:', user.email);
        return NextResponse.json({
            ...user,
            displayName,
            initials
        });
    } catch (error: any) {
        console.error('[Diagnostic] FATAL ERROR IN ME/ROUTE.TS:', error.message || error);
        console.error('[Diagnostic] Error details:', { 
            name: error.name, 
            code: error.code, 
            meta: error.meta 
        });
        return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
    }
}
