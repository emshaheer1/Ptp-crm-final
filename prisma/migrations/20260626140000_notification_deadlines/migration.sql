-- Add new notification types
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TASK_ASSIGNED_ALERT';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKKEEPING_DEADLINE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SALES_TAX_DEADLINE';

-- Add due dates to client service records
ALTER TABLE "BookkeepingEntry" ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3);
ALTER TABLE "SalesTaxRecord" ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3);

-- Link notifications to bookkeeping / sales tax records
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "bookkeepingEntryId" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "salesTaxRecordId" TEXT;

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_bookkeepingEntryId_fkey"
  FOREIGN KEY ("bookkeepingEntryId") REFERENCES "BookkeepingEntry"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_salesTaxRecordId_fkey"
  FOREIGN KEY ("salesTaxRecordId") REFERENCES "SalesTaxRecord"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
