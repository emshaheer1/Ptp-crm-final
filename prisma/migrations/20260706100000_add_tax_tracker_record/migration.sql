-- CreateTable
CREATE TABLE "TaxTrackerRecord" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "efileDateUsama" TEXT NOT NULL DEFAULT '',
    "efileStatus" TEXT NOT NULL DEFAULT '',
    "recordDate" TEXT NOT NULL DEFAULT '',
    "clientName" TEXT NOT NULL DEFAULT '',
    "clientId" TEXT,
    "taxForm" TEXT NOT NULL DEFAULT '',
    "extension" TEXT NOT NULL DEFAULT '',
    "locationLink" TEXT NOT NULL DEFAULT '',
    "dataEnteredInSoftware" TEXT NOT NULL DEFAULT '',
    "enteredBy" TEXT NOT NULL DEFAULT '',
    "tr2025Status" TEXT NOT NULL DEFAULT '',
    "notesByPreparer" TEXT NOT NULL DEFAULT '',
    "invoiceAmount" TEXT NOT NULL DEFAULT '',
    "readyForReview" TEXT NOT NULL DEFAULT '',
    "notesByReviewer" TEXT NOT NULL DEFAULT '',
    "dateOfReview" TEXT NOT NULL DEFAULT '',
    "paymentReceived" TEXT NOT NULL DEFAULT '',
    "returnCompleted" TEXT NOT NULL DEFAULT '',
    "form8879Signed" TEXT NOT NULL DEFAULT '',
    "efilled" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxTrackerRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaxTrackerRecord_sortOrder_idx" ON "TaxTrackerRecord"("sortOrder");

-- AddForeignKey
ALTER TABLE "TaxTrackerRecord" ADD CONSTRAINT "TaxTrackerRecord_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
