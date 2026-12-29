-- CreateTable
CREATE TABLE "AdditionalWorkLog" (
    "id" TEXT NOT NULL,
    "workDate" TIMESTAMP(3) NOT NULL,
    "personnel" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "clientId" TEXT,
    "descriptionOfWork" TEXT NOT NULL,
    "amountPaidByPta" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "billingStatus" TEXT NOT NULL DEFAULT 'Not Billed',
    "invoiceStatus" TEXT NOT NULL DEFAULT 'Not Sent',
    "invoiceAmountPta" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdditionalWorkLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "AdditionalWorkLog" ADD CONSTRAINT "AdditionalWorkLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
