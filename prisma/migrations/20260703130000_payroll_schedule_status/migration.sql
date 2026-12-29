-- CreateEnum
CREATE TYPE "PaySchedule" AS ENUM ('WEEKLY', 'BI_WEEKLY', 'MONTHLY', 'SEMI_MONTHLY', 'QUARTERLY', 'YEARLY');
CREATE TYPE "PayrollStatus" AS ENUM ('NOT_STARTED', 'OVERDUE', 'FILED');

-- AlterTable
ALTER TABLE "PayrollRecord" ADD COLUMN "paySchedule" "PaySchedule" NOT NULL DEFAULT 'MONTHLY';
ALTER TABLE "PayrollRecord" ADD COLUMN "dueDate" TIMESTAMP(3);
ALTER TABLE "PayrollRecord" ADD COLUMN "status" "PayrollStatus" NOT NULL DEFAULT 'NOT_STARTED';

-- Migrate existing data
UPDATE "PayrollRecord"
SET "status" = CASE
  WHEN "complianceStatus" = 'FILED' THEN 'FILED'::"PayrollStatus"
  WHEN "complianceStatus" = 'OVERDUE' THEN 'OVERDUE'::"PayrollStatus"
  ELSE 'NOT_STARTED'::"PayrollStatus"
END;

-- Drop old columns
ALTER TABLE "PayrollRecord" DROP COLUMN "payPeriod";
ALTER TABLE "PayrollRecord" DROP COLUMN "employeeCount";
ALTER TABLE "PayrollRecord" DROP COLUMN "complianceStatus";
ALTER TABLE "PayrollRecord" DROP COLUMN "notes";
