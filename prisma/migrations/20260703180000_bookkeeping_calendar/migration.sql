-- CreateTable
CREATE TABLE "BookkeepingCalendarMark" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookkeepingCalendarMark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BookkeepingCalendarMark_clientId_year_month_key" ON "BookkeepingCalendarMark"("clientId", "year", "month");

-- AddForeignKey
ALTER TABLE "BookkeepingCalendarMark" ADD CONSTRAINT "BookkeepingCalendarMark_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
