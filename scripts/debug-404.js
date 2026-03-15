const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const spaceSlugs = await prisma.business.findMany({
      where: {
        slug: {
          contains: ' '
        }
      },
      select: {
        name: true,
        slug: true,
        id: true
      },
      take: 20
    });
    console.log('Slugs with spaces:', JSON.stringify(spaceSlugs, null, 2));

    const allSlugs = await prisma.business.findMany({
      where: {
        name: {
          contains: 'S. S. Plastic',
          mode: 'insensitive'
        }
      },
      select: {
        name: true,
        slug: true,
        id: true
      }
    });
    console.log('Slugs for S. S. Plastic businesses:', JSON.stringify(allSlugs, null, 2));
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
