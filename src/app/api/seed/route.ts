import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { faker } from '@faker-js/faker';

// Generate a date between Feb 1, 2026 and Aug 31, 2026
const generateRandomDate = () => {
    return faker.date.between({ from: '2026-02-01T00:00:00.000Z', to: '2026-08-31T23:59:59.999Z' });
};

import { seedAllDatabase } from '@/lib/seed-service';

export async function POST(request: NextRequest) {
    try {
        let body: any = {};
        try {
            body = await request.json();
        } catch {}

        if (body.all || body.migrate) {
            const seedResult = await seedAllDatabase({
                businessCount: body.businessCount || 40,
                cleanFirst: body.cleanFirst ?? true,
            });
            return NextResponse.json({
                success: true,
                message: 'Complete database seeded successfully.',
                data: seedResult,
            });
        }

        const session = await getSession();
        if (!session || !session.id) {
            // If table empty or bootstrap requested, run full seed
            const userCount = await prisma.user.count().catch(() => 0);
            if (userCount === 0 || body.bootstrap) {
                const seedResult = await seedAllDatabase();
                return NextResponse.json({
                    success: true,
                    message: 'Database bootstrapped with admin and seed data.',
                    data: seedResult,
                });
            }
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        // Clear existing user data
        await prisma.$transaction([
            prisma.timeline.deleteMany({ where: { userId } }),
            prisma.businessReview.deleteMany({ where: { business: { userId } } }),
            prisma.autosenderLog.deleteMany({ where: { userId } }),
            prisma.autosenderConfig.deleteMany({ where: { userId } }),
            prisma.business.deleteMany({ where: { userId } }),
            (prisma as any).scrapeJob.deleteMany({ where: { userId } }),
        ]);

        // Create Scrape Jobs
        const scrapeJobs = [];
        for (let i = 0; i < 5; i++) {
            const job = await (prisma as any).scrapeJob.create({
                data: {
                    id: faker.string.uuid(),
                    userId,
                    total: faker.number.int({ min: 10, max: 100 }),
                    saved: faker.number.int({ min: 5, max: 90 }),
                    duplicates: faker.number.int({ min: 0, max: 10 }),
                    status: 'COMPLETED',
                    createdAt: generateRandomDate(),
                    updatedAt: new Date(),
                }
            });
            scrapeJobs.push(job);
        }

        // Create Businesses
        const categories = ['Plumber', 'Electrician', 'HVAC', 'Roofing', 'Landscaping', 'Cleaning', 'Pest Control'];
        const locations = ['Camden, London', 'Greenwich, London', 'Hackney, London', 'Islington, London', 'Kensington, London', 'Westminster, London'];
        const sources = ['Google Maps', 'Yelp', 'Yellow Pages'];

        const businesses = [];
        for (let i = 0; i < 50; i++) {
            const isHotLead = faker.datatype.boolean({ probability: 0.2 });
            const status = faker.helpers.arrayElement(['POTENTIAL', 'LEAD', 'CUSTOMER', 'ARCHIVED']);
            const leadStatus = status === 'LEAD' ? faker.helpers.arrayElement(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION']) : (status === 'CUSTOMER' ? 'WON' : null);
            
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
                    status: status as any,
                    leadStatus: leadStatus as any,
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
                }
            });
            businesses.push(business);

            // Add Timelines
            const timelineCount = faker.number.int({ min: 0, max: 3 });
            for (let j = 0; j < timelineCount; j++) {
                await prisma.timeline.create({
                    data: {
                        businessId: business.id,
                        userId,
                        type: faker.helpers.arrayElement(['CALL', 'WHATSAPP', 'EMAIL', 'NOTE']),
                        content: faker.lorem.sentence(),
                        createdAt: generateRandomDate(),
                    }
                });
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
            }
        }

        // Add AutosenderConfig
        await prisma.autosenderConfig.create({
            data: {
                userId,
                messageTemplate: "Hi {{name}}, we noticed your business in {{city}} and would love to help you grow.",
                isActive: true,
                createdAt: new Date(),
                updatedAt: new Date()
            }
        });

        return NextResponse.json({ success: true, message: 'Data seeded successfully (Feb 2026 - Aug 2026)' });
    } catch (error: any) {
        console.error('[API] Error seeding database:', error);
        return NextResponse.json({ error: 'Failed to seed data', details: error.message || error.toString() }, { status: 500 });
    }
}
