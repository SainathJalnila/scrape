import { prisma } from './prisma';
import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export const generateRandomDate = () => {
  return faker.date.between({ from: '2026-02-01T00:00:00.000Z', to: '2026-08-31T23:59:59.999Z' });
};

export interface SeedDatabaseOptions {
  cleanFirst?: boolean;
  businessCount?: number;
  adminEmail?: string;
  adminPassword?: string;
}

export interface SeedResult {
  success: boolean;
  adminUser: { id: number; email: string };
  counts: {
    scrapeJobs: number;
    businesses: number;
    timelines: number;
    reviews: number;
    autosenderConfig: boolean;
  };
  durationMs: number;
}

export async function runPrismaMigratePush(): Promise<{ success: boolean; output: string }> {
  try {
    const { stdout, stderr } = await execAsync('npx prisma db push --accept-data-loss', {
      cwd: process.cwd(),
      env: process.env,
    });
    return {
      success: true,
      output: (stdout + '\n' + (stderr || '')).trim(),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      output: msg,
    };
  }
}

export async function runPrismaGenerate(): Promise<{ success: boolean; output: string }> {
  try {
    const { stdout, stderr } = await execAsync('npx prisma generate', {
      cwd: process.cwd(),
      env: process.env,
    });
    return {
      success: true,
      output: (stdout + '\n' + (stderr || '')).trim(),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      output: msg,
    };
  }
}

export async function seedAllDatabase(options: SeedDatabaseOptions = {}): Promise<SeedResult> {
  const startTime = Date.now();
  const email = options.adminEmail || 'admin@gmail.com';
  const password = options.adminPassword || 'password123';
  const cleanFirst = options.cleanFirst ?? true;
  const count = options.businessCount ?? 40;

  const hashedPassword = await bcrypt.hash(password, 10);

  // 1. Create or update default admin user
  const user = await prisma.user.upsert({
    where: { email },
    update: { password: hashedPassword, role: 'SUPERADMIN' },
    create: {
      email,
      password: hashedPassword,
      role: 'SUPERADMIN',
    },
  });

  const userId = user.id;

  // 2. Clear previous data if requested
  if (cleanFirst) {
    await prisma.$transaction([
      prisma.timeline.deleteMany({ where: { userId } }),
      prisma.businessReview.deleteMany({ where: { business: { userId } } }),
      prisma.autosenderLog.deleteMany({ where: { userId } }),
      prisma.autosenderConfig.deleteMany({ where: { userId } }),
      prisma.dailyLeadSelection.deleteMany({ where: { business: { userId } } }),
      prisma.business.deleteMany({ where: { userId } }),
      prisma.scrapeJob.deleteMany({ where: { userId } }),
    ]);
  }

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
      },
    });
    scrapeJobs.push(job);
  }

  // 4. Create Businesses
  const categories = [
    'Dental Clinic',
    'Dentist',
    'Restaurant',
    'Plumber',
    'Electrician',
    'HVAC',
    'Roofing',
    'Landscaping',
    'Cleaning',
    'Pest Control',
  ];
  const locations = [
    'Pune, Maharashtra',
    'Kothrud, Pune',
    'Viman Nagar, Pune',
    'Baner, Pune',
    'Hinjawadi, Pune',
    'Camden, London',
    'Westminster, London',
  ];
  const sources = ['Google Maps', 'YellowPages India', 'Yelp'];

  let totalTimelines = 0;
  let totalReviews = 0;

  for (let i = 0; i < count; i++) {
    // Guarantee that at least 25 leads are high-scoring qualified leads for Pune Dental Clinics
    const isTargetQualified = i < 25;
    const isHotLead = isTargetQualified || faker.datatype.boolean({ probability: 0.3 });
    const status = isTargetQualified ? 'LEAD' : faker.helpers.arrayElement(['POTENTIAL', 'LEAD', 'CUSTOMER'] as const);
    const leadStatus = isTargetQualified 
      ? 'QUALIFIED' 
      : status === 'LEAD'
      ? faker.helpers.arrayElement(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL'] as const)
      : status === 'CUSTOMER'
      ? 'WON'
      : null;

    const pipelineStage = isTargetQualified ? 'QUALIFIED' : (leadStatus === 'QUALIFIED' ? 'QUALIFIED' : 'BUSINESS');
    const category = isTargetQualified ? 'Dental Clinic' : faker.helpers.arrayElement(categories);
    const location = isTargetQualified ? 'Pune' : faker.helpers.arrayElement(locations);
    const businessScore = isTargetQualified 
      ? faker.number.int({ min: 78, max: 98 }) 
      : faker.number.int({ min: 40, max: 95 });

    const business = await prisma.business.create({
      data: {
        userId,
        jobId: faker.helpers.arrayElement(scrapeJobs).id,
        name: isTargetQualified 
          ? `Dr. ${faker.person.lastName()}'s Dental Clinic & Care`
          : faker.company.name(),
        slug: faker.helpers.slugify(faker.company.name()).toLowerCase() + '-' + faker.string.numeric(4),
        phone: '+9198' + faker.string.numeric(8),
        address: faker.location.streetAddress(),
        city: 'Pune',
        state: 'Maharashtra',
        zip: '411001',
        website: faker.internet.url(),
        email: faker.internet.email(),
        rating: faker.number.float({ min: 4.0, max: 5.0, fractionDigits: 1 }),
        reviewCount: faker.number.int({ min: 15, max: 350 }),
        category,
        location,
        source: 'Google Maps',
        sourceUrl: `https://maps.google.com/?cid=${faker.string.numeric(18)}`,
        createdAt: generateRandomDate(),
        fingerprint: faker.string.uuid(),
        status,
        pipelineStage: pipelineStage as any,
        leadStatus,
        leadValue: faker.number.float({ min: 1500, max: 8000, fractionDigits: 2 }),
        priority: isTargetQualified ? 'HIGH' : 'MEDIUM',
        sentimentScore: faker.number.float({ min: 70, max: 99 }),
        positiveReviews: faker.number.int({ min: 15, max: 200 }),
        negativeReviews: faker.number.int({ min: 0, max: 5 }),
        hasSSL: true,
        seoScore: faker.number.int({ min: 70, max: 95 }),
        businessScore,
        opportunity: 'High reputation dental practice — ideal for automated WhatsApp patient reminders and appointment booking.',
        message: 'Hi Doctor, we noticed your high-rated clinic in Pune. We can help automate your patient appointments and recall reminders over WhatsApp!',
        isHotLead,
        messageSent: false,
        whatsappStatus: isTargetQualified ? 'AVAILABLE' : 'UNKNOWN',
      },
    });

    // Add Timelines
    const timelineCount = faker.number.int({ min: 1, max: 3 });
    for (let j = 0; j < timelineCount; j++) {
      await prisma.timeline.create({
        data: {
          businessId: business.id,
          userId,
          type: faker.helpers.arrayElement(['CALL', 'WHATSAPP', 'EMAIL', 'NOTE'] as const),
          content: faker.lorem.sentence(),
          createdAt: generateRandomDate(),
        },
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
          userId: null,
        },
      });
      totalReviews++;
    }
  }

  // 5. Create Autosender Config
  await prisma.autosenderConfig.create({
    data: {
      userId,
      channelId: '48303',
      apiToken: '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e',
      messageTemplate:
        'Hi {{name}}, we noticed your business in {{city}} and would love to help you grow with AI automated outreach.',
      isActive: true,
      dailySendLimit: 10,
      dailyQualifiedLeadTarget: 10,
      minimumQualificationScore: 40,
      businessType: 'Dental Clinic',
      location: 'Pune',
      configuredSources: ['google-maps', 'yellowpages.in'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  return {
    success: true,
    adminUser: { id: user.id, email: user.email },
    counts: {
      scrapeJobs: scrapeJobs.length,
      businesses: count,
      timelines: totalTimelines,
      reviews: totalReviews,
      autosenderConfig: true,
    },
    durationMs: Date.now() - startTime,
  };
}
