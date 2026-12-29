-- CreateTable
CREATE TABLE "PayrollTaxRecord" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "taxOwed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3),
    "filingDate" TIMESTAMP(3),
    "status" "FilingStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollTaxRecord_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PayrollTaxRecord" ADD CONSTRAINT "PayrollTaxRecord_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
