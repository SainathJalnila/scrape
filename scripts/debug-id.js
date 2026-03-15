const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const biz = await prisma.business.findUnique({
      where: { id: 2438 }
    });
    console.log('Business 2438 Full Data:', JSON.stringify(biz, null, 2));

    const exactSlugSearch = await prisma.business.findMany({
      where: {
        slug: 's s plastic pimpri 9n3h'
      }
    });
    console.log('Search for exact slug with spaces:', JSON.stringify(exactSlugSearch, null, 2));

    const slashSlugSearch = await prisma.business.findMany({
      where: {
        slug: {
          contains: '/'
        }
      }
    });
    console.log('Search for slugs with slashes:', JSON.stringify(slashSlugSearch, null, 2));

  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
