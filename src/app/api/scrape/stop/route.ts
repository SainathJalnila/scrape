import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const { jobId } = await req.json();

        if (!jobId) {
            return NextResponse.json({ error: 'Job ID is required' }, { status: 400 });
        }

        const job = await (prisma as any).scrapeJob.findFirst({
            where: { 
                id: jobId,
                userId: userId
            }
        });

        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 });
        }

        if (job.status === 'done' || job.status === 'error' || job.status === 'cancelled') {
            return NextResponse.json({ message: 'Job already finished', status: job.status });
        }

        await (prisma as any).scrapeJob.update({
            where: { 
                id: jobId,
                userId: userId
            },
            data: {
                status: 'cancelled',
                current: 'Stop requested by user. Finishing up...'
            }
        });

        return NextResponse.json({ message: 'Stop signal sent' });
    } catch (error: any) {
        console.error('[API Stop] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
