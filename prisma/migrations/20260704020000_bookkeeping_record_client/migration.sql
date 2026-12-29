-- AlterTable
ALTER TABLE "BookkeepingRecord" ADD COLUMN "clientName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BookkeepingRecord" ADD COLUMN "clientId" TEXT;

-- AddForeignKey
ALTER TABLE "BookkeepingRecord" ADD CONSTRAINT "BookkeepingRecord_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
