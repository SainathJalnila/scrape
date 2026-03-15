const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const businesses = await prisma.business.findMany({
      where: {
        name: {
          contains: 'Plastic',
          mode: 'insensitive'
        }
      },
      select: {
        name: true,
        slug: true,
        id: true
      },
      take: 10
    });
    console.log('Businesses found:', JSON.stringify(businesses, null, 2));
  } catch (e) {
    console.error('Error fetching businesses:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
