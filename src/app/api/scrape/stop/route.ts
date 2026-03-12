import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
    try {
        const { jobId } = await req.json();

        if (!jobId) {
            return NextResponse.json({ error: 'Job ID is required' }, { status: 400 });
        }

        const job = await (prisma as any).scrapeJob.findUnique({
            where: { id: jobId }
        });

        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 });
        }

        if (job.status === 'done' || job.status === 'error' || job.status === 'cancelled') {
            return NextResponse.json({ message: 'Job already finished', status: job.status });
        }

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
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
