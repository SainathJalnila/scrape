const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    console.log('--- Final Index Verification & Fix ---');

    try {
        // 1. Drop any non-unique or conflicting index
        console.log('Dropping any conflicting indices...');
        await prisma.$executeRawUnsafe(`
      DROP INDEX IF EXISTS "Business_sourceUrl_key";
    `);

        // 2. Rename the new unique index to the standard name
        console.log('Renaming "Business_sourceUrl_key_new" to "Business_sourceUrl_key"...');
        await prisma.$executeRawUnsafe(`
      ALTER INDEX IF EXISTS "Business_sourceUrl_key_new" RENAME TO "Business_sourceUrl_key";
    `);

        // 3. Double check all indices on the table
        const finalIndices = await prisma.$queryRawUnsafe(`
      SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'Business' AND schemaname = 'public';
    `);
        console.log('Final Indices:', JSON.stringify(finalIndices, null, 2));

        const uniqueCheck = finalIndices.find(idx => idx.indexname === 'Business_sourceUrl_key');
        if (uniqueCheck && uniqueCheck.indexdef.includes('UNIQUE')) {
            console.log('SUCCESS: Unique index "Business_sourceUrl_key" is ACTIVE.');
        } else {
            console.error('FAILURE: Unique index is missing or not unique.');

            // Last attempt: Create it if it still doesn't exist
            if (!uniqueCheck) {
                await prisma.$executeRawUnsafe(`
           CREATE UNIQUE INDEX "Business_sourceUrl_key" ON "public"."Business"("sourceUrl");
         `);
                console.log('Created "Business_sourceUrl_key" as a last resort.');
            }
        }

    } catch (err) {
        console.error('Final Fix Error:', err.message);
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
