-- Columns/types that existed locally via db push but were missing from earlier migrations.
-- Without these, pg_restore of Client / work log / activity / some notifications fails.

ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "confidentialDataEncrypted" TEXT;

ALTER TABLE "ActivityLog" ADD COLUMN IF NOT EXISTS "entityPath" TEXT;

-- AdditionalWorkLog was created as timestamp/float, then changed locally to text.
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
