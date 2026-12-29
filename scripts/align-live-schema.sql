-- Same as prisma/migrations/20260911183000_align_dump_schema/migration.sql
-- Run against Supabase 5432 before restoring the local dump.

ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "confidentialDataEncrypted" TEXT;

ALTER TABLE "ActivityLog" ADD COLUMN IF NOT EXISTS "entityPath" TEXT;

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PTO_DENIED';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "workDate" DROP DEFAULT;
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "workDate" TYPE TEXT USING COALESCE("workDate"::text, '');
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "workDate" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "personnel" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "clientName" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "descriptionOfWork" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "amountPaidByPta" DROP DEFAULT;
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "amountPaidByPta" TYPE TEXT USING COALESCE("amountPaidByPta"::text, '');
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "amountPaidByPta" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "billingStatus" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "invoiceStatus" SET DEFAULT '';

ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "invoiceAmountPta" DROP DEFAULT;
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "invoiceAmountPta" TYPE TEXT USING COALESCE("invoiceAmountPta"::text, '');
ALTER TABLE "AdditionalWorkLog"
  ALTER COLUMN "invoiceAmountPta" SET DEFAULT '';
