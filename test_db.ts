import { prisma } from './src/lib/prisma';

async function main() {
    try {
        const jobs = await (prisma as any).scrapeJob.findMany({
            select: { id: true, createdAt: true },
            orderBy: { createdAt: 'desc' }
        });
        console.log("Jobs fetched successfully:", jobs.length);
        
        const timelines = await (prisma as any).timeline.findMany({
            orderBy: { createdAt: 'desc' },
        });
        console.log("Timelines fetched successfully:", timelines.length);
        
        const businesses = await prisma.business.findMany({
            take: 1
        });
        console.log("Businesses fetched successfully:", businesses.length);
    } catch (e) {
        console.error("Prisma error:", e);
    }
}
main();
