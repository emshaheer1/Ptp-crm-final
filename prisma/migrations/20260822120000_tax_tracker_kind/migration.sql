-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "TaxTrackerKind" AS ENUM ('OLD', 'NEW');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "TaxTrackerRecord" ADD COLUMN IF NOT EXISTS "kind" "TaxTrackerKind" NOT NULL DEFAULT 'OLD';

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TaxTrackerRecord_kind_year_sortOrder_idx" ON "TaxTrackerRecord"("kind", "year", "sortOrder");
CREATE INDEX IF NOT EXISTS "TaxTrackerRecord_kind_clientId_year_idx" ON "TaxTrackerRecord"("kind", "clientId", "year");
