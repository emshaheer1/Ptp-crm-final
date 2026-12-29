-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_DEADLINE';
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_TAX_DEADLINE';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "payrollRecordId" TEXT;
ALTER TABLE "Notification" ADD COLUMN "payrollTaxRecordId" TEXT;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_payrollRecordId_fkey" FOREIGN KEY ("payrollRecordId") REFERENCES "PayrollRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_payrollTaxRecordId_fkey" FOREIGN KEY ("payrollTaxRecordId") REFERENCES "PayrollTaxRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;
