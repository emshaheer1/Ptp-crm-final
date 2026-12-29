-- CreateTable
CREATE TABLE "CalendarDeadline" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarDeadline_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CalendarDeadline_year_date_name_key" ON "CalendarDeadline"("year", "date", "name");

-- CreateIndex
CREATE INDEX "CalendarDeadline_year_date_idx" ON "CalendarDeadline"("year", "date");
