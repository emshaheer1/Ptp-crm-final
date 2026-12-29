-- CreateEnum
CREATE TYPE "BookkeepingSchedule" AS ENUM ('MONTHLY', 'QUARTERLY', 'ANNUALLY');

-- CreateEnum
CREATE TYPE "BookkeepingRecordStatus" AS ENUM ('PENDING', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "BookkeepingRecord" (
    "id" TEXT NOT NULL,
    "schedule" "BookkeepingSchedule" NOT NULL DEFAULT 'MONTHLY',
    "dueDate" TIMESTAMP(3),
    "status" "BookkeepingRecordStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookkeepingRecord_pkey" PRIMARY KEY ("id")
);
