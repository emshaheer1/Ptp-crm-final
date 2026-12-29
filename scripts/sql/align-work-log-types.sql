-- Convert AdditionalWorkLog columns that were created as timestamp/float.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'AdditionalWorkLog'
      AND column_name = 'workDate'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "workDate" DROP DEFAULT;
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "workDate" TYPE TEXT USING COALESCE("workDate"::text, '');
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "workDate" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'AdditionalWorkLog'
      AND column_name = 'amountPaidByPta'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "amountPaidByPta" DROP DEFAULT;
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "amountPaidByPta" TYPE TEXT USING COALESCE("amountPaidByPta"::text, '');
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "amountPaidByPta" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'AdditionalWorkLog'
      AND column_name = 'invoiceAmountPta'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "invoiceAmountPta" DROP DEFAULT;
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "invoiceAmountPta" TYPE TEXT USING COALESCE("invoiceAmountPta"::text, '');
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "invoiceAmountPta" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'AdditionalWorkLog' AND column_name = 'personnel'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "personnel" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'AdditionalWorkLog' AND column_name = 'clientName'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "clientName" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'AdditionalWorkLog' AND column_name = 'descriptionOfWork'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "descriptionOfWork" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'AdditionalWorkLog' AND column_name = 'billingStatus'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "billingStatus" SET DEFAULT '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'AdditionalWorkLog' AND column_name = 'invoiceStatus'
  ) THEN
    ALTER TABLE "AdditionalWorkLog" ALTER COLUMN "invoiceStatus" SET DEFAULT '';
  END IF;
END $$;
