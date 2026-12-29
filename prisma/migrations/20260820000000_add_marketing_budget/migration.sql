-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "BudgetBillingFrequency" AS ENUM ('MONTHLY', 'ANNUAL');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "BudgetSubscriptionStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'CANCELLED', 'PENDING');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "BudgetSubscription" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "softwareName" TEXT NOT NULL,
    "billingFrequency" "BudgetBillingFrequency" NOT NULL DEFAULT 'MONTHLY',
    "monthlyCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "renewalDate" TIMESTAMP(3),
    "status" "BudgetSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "MarketingBudget" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "softwareName" TEXT NOT NULL,
    "billingFrequency" "BudgetBillingFrequency" NOT NULL DEFAULT 'MONTHLY',
    "monthlyCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "renewalDate" TIMESTAMP(3),
    "status" "BudgetSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingBudget_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "BudgetSubscription_renewalDate_idx" ON "BudgetSubscription"("renewalDate");
CREATE INDEX IF NOT EXISTS "BudgetSubscription_category_idx" ON "BudgetSubscription"("category");
CREATE INDEX IF NOT EXISTS "BudgetSubscription_softwareName_idx" ON "BudgetSubscription"("softwareName");

CREATE INDEX IF NOT EXISTS "MarketingBudget_renewalDate_idx" ON "MarketingBudget"("renewalDate");
CREATE INDEX IF NOT EXISTS "MarketingBudget_category_idx" ON "MarketingBudget"("category");
CREATE INDEX IF NOT EXISTS "MarketingBudget_softwareName_idx" ON "MarketingBudget"("softwareName");
