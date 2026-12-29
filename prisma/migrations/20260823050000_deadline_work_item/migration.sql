-- CreateEnum
CREATE TYPE "DeadlineWorkStatus" AS ENUM ('PENDING', 'COMPLETED');

-- CreateTable
CREATE TABLE "DeadlineWorkItem" (
    "id" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "status" "DeadlineWorkStatus" NOT NULL DEFAULT 'PENDING',
    "completedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeadlineWorkItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeadlineWorkItem_sourceKey_key" ON "DeadlineWorkItem"("sourceKey");

-- CreateIndex
CREATE INDEX "DeadlineWorkItem_status_idx" ON "DeadlineWorkItem"("status");

-- AddForeignKey
ALTER TABLE "DeadlineWorkItem" ADD CONSTRAINT "DeadlineWorkItem_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
