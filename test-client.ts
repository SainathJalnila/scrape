import { PrismaClient } from './src/generated/client/index.js';
const p = new PrismaClient();
async function run() {
  try {
    const biz = await p.business.findFirst({
      select: { id: true, websiteScreenshot: true }
    });
    console.log('Fields found in client:', biz ? Object.keys(biz) : 'No business found');
    process.exit(0);
  } catch (err) {
    console.error('Error:', (err as any).message);
    process.exit(1);
  }
}
run();
