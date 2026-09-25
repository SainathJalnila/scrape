import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';

const generateRandomDate = () => {
    return faker.date.between({ from: '2026-02-01T00:00:00.000Z', to: '2026-08-31T23:59:59.999Z' });
};

async function main() {
    console.log('🌱 Starting database seed for local MySQL...');

    // 1. Create or update default user
    const email = 'admin@gmail.com';
    const password = 'password123';
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.upsert({
        where: { email },
        update: { password: hashedPassword },
        create: {
            email,
            password: hashedPassword,
            role: 'SUPERADMIN',
        },
    });

    console.log(`✓ User ready: ${user.email} (ID: ${user.id}) | Password: ${password}`);
    const userId = user.id;

    // 2. Clear previous test data for this user
    await prisma.$transaction([
        prisma.timeline.deleteMany({ where: { userId } }),
        prisma.businessReview.deleteMany({ where: { business: { userId } } }),
        prisma.autosenderLog.deleteMany({ where: { userId } }),
        prisma.autosenderConfig.deleteMany({ where: { userId } }),
        prisma.business.deleteMany({ where: { userId } }),
        prisma.scrapeJob.deleteMany({ where: { userId } }),
    ]);

    console.log('✓ Cleaned old records for user.');

    // 3. Create Scrape Jobs
    const scrapeJobs = [];
    for (let i = 0; i < 5; i++) {
        const job = await prisma.scrapeJob.create({
            data: {
                id: faker.string.uuid(),
                userId,
                total: faker.number.int({ min: 15, max: 100 }),
                saved: faker.number.int({ min: 10, max: 90 }),
                duplicates: faker.number.int({ min: 0, max: 10 }),
                status: 'COMPLETED',
                createdAt: generateRandomDate(),
                updatedAt: new Date(),
            }
        });
        scrapeJobs.push(job);
    }
    console.log(`✓ Created ${scrapeJobs.length} Scrape Jobs.`);

    // 4. Create Businesses
    const categories = ['Plumber', 'Electrician', 'HVAC', 'Roofing', 'Landscaping', 'Cleaning', 'Pest Control', 'Dentist', 'Restaurant'];
    const locations = ['Camden, London', 'Greenwich, London', 'Hackney, London', 'Islington, London', 'Kensington, London', 'Westminster, London'];
    const sources = ['Google Maps', 'Yelp', 'Yellow Pages'];

    let totalTimelines = 0;
    let totalReviews = 0;

    for (let i = 0; i < 40; i++) {
        const isHotLead = faker.datatype.boolean({ probability: 0.25 });
        const status = faker.helpers.arrayElement(['POTENTIAL', 'LEAD', 'CUSTOMER', 'ARCHIVED'] as const);
        const leadStatus = status === 'LEAD' 
            ? faker.helpers.arrayElement(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION'] as const)
            : (status === 'CUSTOMER' ? 'WON' as const : null);

        const business = await prisma.business.create({
            data: {
                userId,
                jobId: faker.helpers.arrayElement(scrapeJobs).id,
                name: faker.company.name(),
                slug: faker.helpers.slugify(faker.company.name()).toLowerCase() + '-' + faker.string.numeric(4),
                phone: '+44 20 ' + faker.string.numeric(4) + ' ' + faker.string.numeric(4),
                address: faker.location.streetAddress(),
                city: faker.helpers.arrayElement(locations).split(',')[0],
                state: 'Greater London',
                zip: faker.location.zipCode('??# #??').toUpperCase(),
                website: faker.internet.url(),
                email: faker.internet.email(),
                rating: faker.number.float({ min: 1, max: 5, fractionDigits: 1 }),
                reviewCount: faker.number.int({ min: 0, max: 500 }),
                category: faker.helpers.arrayElement(categories),
                location: faker.helpers.arrayElement(locations),
                source: faker.helpers.arrayElement(sources),
                sourceUrl: faker.internet.url(),
                createdAt: generateRandomDate(),
                fingerprint: faker.string.uuid(),
                status: status,
                leadStatus: leadStatus,
                leadValue: leadStatus ? faker.number.float({ min: 500, max: 10000, fractionDigits: 2 }) : null,
                priority: faker.helpers.arrayElement(['LOW', 'MEDIUM', 'HIGH']),
                sentimentScore: faker.number.float({ min: 0, max: 100 }),
                positiveReviews: faker.number.int({ min: 0, max: 300 }),
                negativeReviews: faker.number.int({ min: 0, max: 50 }),
                hasSSL: faker.datatype.boolean(),
                seoScore: faker.number.int({ min: 20, max: 100 }),
                businessScore: faker.number.int({ min: 40, max: 100 }),
                isHotLead,
                messageSent: faker.datatype.boolean(),
                images: [
                    'https://images.unsplash.com/photo-1581578731548-c64695cc6952',
                    'https://images.unsplash.com/photo-1504384308090-c894fdcc538d'
                ],
            }
        });

        // Add Timelines for business
        const timelineCount = faker.number.int({ min: 1, max: 4 });
        for (let j = 0; j < timelineCount; j++) {
            await prisma.timeline.create({
                data: {
                    businessId: business.id,
                    userId,
                    type: faker.helpers.arrayElement(['CALL', 'WHATSAPP', 'EMAIL', 'NOTE'] as const),
                    content: faker.lorem.sentence(),
                    createdAt: generateRandomDate(),
                }
            });
            totalTimelines++;
        }

        // Add Reviews
        const reviewCount = faker.number.int({ min: 0, max: 2 });
        for (let j = 0; j < reviewCount; j++) {
            await prisma.businessReview.create({
                data: {
                    businessId: business.id,
                    reviewerName: faker.person.fullName(),
                    rating: faker.number.float({ min: 1, max: 5 }),
                    reviewText: faker.lorem.paragraph(),
                    createdAt: generateRandomDate(),
                    userId: null
                }
            });
            totalReviews++;
        }
    }
    console.log(`✓ Created 40 Businesses, ${totalTimelines} Timeline interactions, and ${totalReviews} Reviews.`);

    // 5. Create Autosender Config
    await prisma.autosenderConfig.create({
        data: {
            userId,
            channelId: '48303',
            apiToken: '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e',
            messageTemplate: 'Hi {{name}}, we noticed your business in {{city}} and would love to help you grow with AI automated outreach.',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        }
    });
    console.log('✓ Created AutosenderConfig.');

    console.log('\n🎉 Local MySQL Seeding Complete!');
    console.log(`👉 Login with: Email: ${email} | Password: ${password}`);
}

main()
    .catch((e) => {
        console.error('Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
