const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Cleaning up duplicate sourceUrls...');

    const allBusinesses = await prisma.business.findMany({
        select: { id: true, sourceUrl: true },
    });

    const seen = new Set();
    const duplicates = [];

    for (const b of allBusinesses) {
        if (b.sourceUrl) {
            if (seen.has(b.sourceUrl)) {
                duplicates.push(b.id);
            } else {
                seen.add(b.sourceUrl);
            }
        }
    }

    console.log(`Found ${duplicates.length} duplicates.`);

    if (duplicates.length > 0) {
        await prisma.business.deleteMany({
            where: {
                id: { in: duplicates },
            },
        });
        console.log('Duplicates deleted.');
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
