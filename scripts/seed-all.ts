import { seedAllDatabase } from '../src/lib/seed-service';
import { prisma } from '../src/lib/prisma';

async function main() {
    console.log('🌱 Starting database seed for local MySQL...');
    const result = await seedAllDatabase({
        cleanFirst: true,
        businessCount: 40,
    });

    console.log(`✓ User ready: ${result.adminUser.email} (ID: ${result.adminUser.id}) | Password: password123`);
    console.log(`✓ Created ${result.counts.scrapeJobs} Scrape Jobs.`);
    console.log(`✓ Created ${result.counts.businesses} Businesses, ${result.counts.timelines} Timeline interactions, and ${result.counts.reviews} Reviews.`);
    console.log(`✓ Created AutosenderConfig.`);
    console.log(`\n🎉 Local MySQL Seeding Complete in ${result.durationMs}ms!`);
    console.log(`👉 Login with: Email: ${result.adminUser.email} | Password: password123`);
}

main()
    .catch((e) => {
        console.error('Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
