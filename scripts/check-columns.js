const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const columns = await prisma.$queryRaw`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'Business'
    `;
    console.log('Columns in Business table:', columns.map(c => c.column_name).join(', '));
  } catch (e) {
    console.error('Error querying columns:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
