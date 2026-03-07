const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Database Diagnostics ---');

    try {
        // 1. Check existing indices
        console.log('\nChecking existing indices on "Business" table...');
        const indices = await prisma.$queryRawUnsafe(`
      SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'Business' AND schemaname = 'public';
    `);
        console.log('Indices:', JSON.stringify(indices, null, 2));

        // 2. Check for duplicates again
        console.log('\nChecking for duplicates on "sourceUrl"...');
        const duplicates = await prisma.$queryRawUnsafe(`
      SELECT "sourceUrl", COUNT(*) FROM "public"."Business" 
      WHERE "sourceUrl" IS NOT NULL 
      GROUP BY "sourceUrl" HAVING COUNT(*) > 1;
    `);
        console.log('Duplicate counts:', JSON.stringify(duplicates, null, 2));

        // 3. If duplicates exist, delete them keeping only the FIRST one (min id)
        if (duplicates.length > 0) {
            console.log('Deleting duplicates (keeping min ID)...');
            await prisma.$executeRawUnsafe(`
        DELETE FROM "public"."Business" a USING "public"."Business" b
        WHERE a.id > b.id AND a."sourceUrl" = b."sourceUrl";
      `);
            console.log('Duplicates deleted.');
        }

        // 4. Try to add the unique index again
        console.log('\nAttempting to create unique index...');
        await prisma.$executeRawUnsafe(`
      CREATE UNIQUE INDEX "Business_sourceUrl_key_new" ON "public"."Business"("sourceUrl");
    `);
        console.log('Unique index "Business_sourceUrl_key_new" created successfully!');

    } catch (err) {
        console.error('Error during diagnostics/fix:', err.message);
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
