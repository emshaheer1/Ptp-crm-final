DELETE FROM "Notification" WHERE "payrollTaxRecordId" IS NOT NULL;
DELETE FROM "PayrollTaxRecord";

CREATE TYPE "FederalPayrollTaxForm" AS ENUM ('FORM_941', 'FORM_944', 'FORM_943');

ALTER TABLE "PayrollTaxRecord" ADD COLUMN "paySchedule" "PaySchedule" NOT NULL DEFAULT 'MONTHLY';
ALTER TABLE "PayrollTaxRecord" ADD COLUMN "description" TEXT;
ALTER TABLE "PayrollTaxRecord" ADD COLUMN "taxWithdrawalDate" TIMESTAMP(3);
ALTER TABLE "PayrollTaxRecord" ADD COLUMN "ilWithholding" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollTaxRecord" ADD COLUMN "federal941944943" "FederalPayrollTaxForm";

ALTER TABLE "PayrollTaxRecord" DROP COLUMN "period";
ALTER TABLE "PayrollTaxRecord" DROP COLUMN "taxOwed";
ALTER TABLE "PayrollTaxRecord" DROP COLUMN "filingDate";
ALTER TABLE "PayrollTaxRecord" DROP COLUMN "notes";

ALTER TABLE "PayrollTaxRecord" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "PayrollTaxRecord" ALTER COLUMN "status" TYPE "PayrollStatus" USING (
  CASE "status"::text
    WHEN 'FILED' THEN 'FILED'::"PayrollStatus"
    WHEN 'OVERDUE' THEN 'OVERDUE'::"PayrollStatus"
    ELSE 'NOT_STARTED'::"PayrollStatus"
  END
);
ALTER TABLE "PayrollTaxRecord" ALTER COLUMN "status" SET DEFAULT 'NOT_STARTED';
