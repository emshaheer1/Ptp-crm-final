-- CreateTable
CREATE TABLE "StateBusinessRegistration" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL,
    "agencyDepartment" TEXT NOT NULL DEFAULT '',
    "formLink" TEXT NOT NULL DEFAULT '',
    "formPurpose" TEXT NOT NULL DEFAULT '',
    "descriptionWhenUsed" TEXT NOT NULL DEFAULT '',
    "filingMethod" TEXT NOT NULL DEFAULT '',
    "filingFee" TEXT NOT NULL DEFAULT '',
    "mailingAddress" TEXT NOT NULL DEFAULT '',
    "processingTime" TEXT NOT NULL DEFAULT '',
    "requiredDocuments" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StateBusinessRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StateBusinessRegistration_sortOrder_idx" ON "StateBusinessRegistration"("sortOrder");

-- CreateIndex
CREATE INDEX "StateBusinessRegistration_state_idx" ON "StateBusinessRegistration"("state");
