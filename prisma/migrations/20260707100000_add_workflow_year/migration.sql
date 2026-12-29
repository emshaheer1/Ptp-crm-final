-- AlterTable
ALTER TABLE "AdditionalWorkLog" ADD COLUMN IF NOT EXISTS "year" INTEGER NOT NULL DEFAULT 2026;
ALTER TABLE "AdditionalWorkLog" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "TaxTrackerRecord" ADD COLUMN IF NOT EXISTS "year" INTEGER NOT NULL DEFAULT 2026;
ALTER TABLE "TaxTrackerRecord" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- DropIndex
DROP INDEX IF EXISTS "AdditionalWorkLog_sortOrder_idx";

-- DropIndex
DROP INDEX IF EXISTS "TaxTrackerRecord_sortOrder_idx";

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdditionalWorkLog_year_sortOrder_idx" ON "AdditionalWorkLog"("year", "sortOrder");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TaxTrackerRecord_year_sortOrder_idx" ON "TaxTrackerRecord"("year", "sortOrder");
