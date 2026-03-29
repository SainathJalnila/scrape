import { prisma } from './src/lib/prisma';

async function test() {
  try {
    const biz = await prisma.business.findFirst({
      select: {
        id: true,
        websiteScreenshot: true,
      }
    });
    console.log('Success: websiteScreenshot is available in DB/Prisma');
    process.exit(0);
  } catch (err: any) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

test();
