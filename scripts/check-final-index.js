const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const result = await prisma.$queryRawUnsafe(`
    SELECT indexname, indexdef FROM pg_indexes 
    WHERE tablename = 'Business' AND schemaname = 'public' 
    AND indexname = 'Business_sourceUrl_key';
  `);
    console.log(JSON.stringify(result, null, 2));
}

main().catch(err => console.error(err)).finally(() => prisma.$disconnect());
