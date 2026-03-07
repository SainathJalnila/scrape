const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('Forcefully creating unique index on sourceUrl...');

    try {
        // Try to create the index manually
        await prisma.$executeRawUnsafe(`
      CREATE UNIQUE INDEX IF NOT EXISTS "Business_sourceUrl_key" ON "public"."Business"("sourceUrl");
    `);
        console.log('Unique index created successfully.');
    } catch (err) {
        if (err.message.includes('already exists')) {
            console.log('Index already exists according to DB.');
        } else {
            console.error('Failed to create index manually:', err.message);

            // If it fails because of duplicates, let's find them with SQL
            const duplicates = await prisma.$queryRawUnsafe(`
        SELECT "sourceUrl", COUNT(*) FROM "public"."Business" 
        WHERE "sourceUrl" IS NOT NULL 
        GROUP BY "sourceUrl" HAVING COUNT(*) > 1;
      `);
            console.log('Duplicates found via raw SQL:', JSON.stringify(duplicates, null, 2));
        }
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
