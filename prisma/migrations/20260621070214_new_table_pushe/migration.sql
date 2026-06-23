-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'SUPERADMIN');

-- CreateEnum
CREATE TYPE "BusinessStatus" AS ENUM ('POTENTIAL', 'LEAD', 'CUSTOMER', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "TimelineType" AS ENUM ('CALL', 'WHATSAPP', 'EMAIL', 'SITE_VISIT', 'NOTE', 'CUSTOM', 'LEAD_CONVERSION');

-- CreateTable
CREATE TABLE "Business" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "jobId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "zip" TEXT,
    "country" TEXT,
    "website" TEXT,
    "email" TEXT,
    "rating" DOUBLE PRECISION,
    "reviewCount" INTEGER,
    "category" TEXT,
    "location" TEXT,
    "source" TEXT,
    "sourceUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fingerprint" TEXT NOT NULL,
    "status" "BusinessStatus" NOT NULL DEFAULT 'POTENTIAL',
    "leadStatus" "LeadStatus",
    "leadValue" DOUBLE PRECISION,
    "priority" TEXT DEFAULT 'MEDIUM',
    "leadConvertedAt" TIMESTAMP(3),
    "sentimentScore" DOUBLE PRECISION,
    "positiveReviews" INTEGER DEFAULT 0,
    "negativeReviews" INTEGER DEFAULT 0,
    "websiteStatus" TEXT,
    "language" TEXT,
    "techStack" TEXT,
    "hasSSL" BOOLEAN,
    "hasTitle" BOOLEAN,
    "hasMeta" BOOLEAN,
    "h1Count" INTEGER,
    "seoScore" INTEGER,
    "loadTime" DOUBLE PRECISION,
    "businessScore" INTEGER,
    "opportunity" TEXT,
    "message" TEXT,
    "isHotLead" BOOLEAN DEFAULT false,
    "leadReason" TEXT,
    "lastAnalyzedAt" TIMESTAMP(3),
    "websiteScreenshot" TEXT,
    "screenshotDesktop" TEXT,
    "screenshotTablet" TEXT,
    "screenshotMobile" TEXT,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessReview" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "businessId" INTEGER NOT NULL,
    "reviewerName" TEXT,
    "reviewerImage" TEXT,
    "rating" DOUBLE PRECISION,
    "reviewText" TEXT,
    "reviewDate" TEXT,
    "profileLink" TEXT,
    "source" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapeJob" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "saved" INTEGER NOT NULL DEFAULT 0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "current" TEXT,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScrapeJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Timeline" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "TimelineType" NOT NULL DEFAULT 'CUSTOM',
    "content" TEXT,
    "source" TEXT,
    "nextFollowUp" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Timeline_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Business_userId_idx" ON "Business"("userId");

-- CreateIndex
CREATE INDEX "Business_category_idx" ON "Business"("category");

-- CreateIndex
CREATE INDEX "Business_location_idx" ON "Business"("location");

-- CreateIndex
CREATE INDEX "Business_source_idx" ON "Business"("source");

-- CreateIndex
CREATE INDEX "Business_city_idx" ON "Business"("city");

-- CreateIndex
CREATE INDEX "Business_slug_idx" ON "Business"("slug");

-- CreateIndex
CREATE INDEX "Business_jobId_idx" ON "Business"("jobId");

-- CreateIndex
CREATE INDEX "Business_priority_idx" ON "Business"("priority");

-- CreateIndex
CREATE INDEX "Business_businessScore_idx" ON "Business"("businessScore");

-- CreateIndex
CREATE INDEX "Business_isHotLead_idx" ON "Business"("isHotLead");

-- CreateIndex
CREATE UNIQUE INDEX "Business_userId_slug_key" ON "Business"("userId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Business_userId_sourceUrl_key" ON "Business"("userId", "sourceUrl");

-- CreateIndex
CREATE UNIQUE INDEX "Business_userId_fingerprint_key" ON "Business"("userId", "fingerprint");

-- CreateIndex
CREATE INDEX "BusinessReview_businessId_idx" ON "BusinessReview"("businessId");

-- CreateIndex
CREATE INDEX "BusinessReview_userId_idx" ON "BusinessReview"("userId");

-- CreateIndex
CREATE INDEX "ScrapeJob_userId_idx" ON "ScrapeJob"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Timeline_businessId_idx" ON "Timeline"("businessId");

-- CreateIndex
CREATE INDEX "Timeline_userId_idx" ON "Timeline"("userId");

-- AddForeignKey
ALTER TABLE "Business" ADD CONSTRAINT "Business_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessReview" ADD CONSTRAINT "BusinessReview_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessReview" ADD CONSTRAINT "BusinessReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScrapeJob" ADD CONSTRAINT "ScrapeJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Timeline" ADD CONSTRAINT "Timeline_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Timeline" ADD CONSTRAINT "Timeline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
