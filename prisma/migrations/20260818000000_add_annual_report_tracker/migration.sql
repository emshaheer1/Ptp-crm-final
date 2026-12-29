-- CreateTable
CREATE TABLE "AnnualReportTrackerRecord" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL DEFAULT 2026,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "companyName" TEXT NOT NULL DEFAULT '',
    "owner" TEXT NOT NULL DEFAULT '',
    "fileNumber" TEXT NOT NULL DEFAULT '',
    "incorporationDate" TEXT NOT NULL DEFAULT '',
    "lastFiled" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "registerAgent" TEXT NOT NULL DEFAULT '',
    "dueDate" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "clientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnualReportTrackerRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnnualReportTrackerRecord_year_sortOrder_idx" ON "AnnualReportTrackerRecord"("year", "sortOrder");

-- AddForeignKey
ALTER TABLE "AnnualReportTrackerRecord" ADD CONSTRAINT "AnnualReportTrackerRecord_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
