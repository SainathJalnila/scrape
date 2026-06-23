-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "businessType" TEXT,
ADD COLUMN     "demoUrl" TEXT,
ADD COLUMN     "lastMessageAt" TIMESTAMP(3),
ADD COLUMN     "messageSent" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AutosenderConfig" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "channelId" TEXT NOT NULL DEFAULT '48303',
    "apiToken" TEXT NOT NULL DEFAULT '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e',
    "messageTemplate" TEXT,
    "businessType" TEXT,
    "demoUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutosenderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutosenderLog" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "phone" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutosenderLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AutosenderConfig_userId_key" ON "AutosenderConfig"("userId");

-- CreateIndex
CREATE INDEX "AutosenderLog_businessId_idx" ON "AutosenderLog"("businessId");

-- CreateIndex
CREATE INDEX "AutosenderLog_userId_idx" ON "AutosenderLog"("userId");

-- CreateIndex
CREATE INDEX "AutosenderLog_status_idx" ON "AutosenderLog"("status");

-- CreateIndex
CREATE INDEX "AutosenderLog_createdAt_idx" ON "AutosenderLog"("createdAt");

-- AddForeignKey
ALTER TABLE "AutosenderConfig" ADD CONSTRAINT "AutosenderConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutosenderLog" ADD CONSTRAINT "AutosenderLog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutosenderLog" ADD CONSTRAINT "AutosenderLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
