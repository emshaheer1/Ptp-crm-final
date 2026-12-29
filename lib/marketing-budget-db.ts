import { prisma } from "@/lib/prisma";
import type {
  BudgetBillingFrequency,
  BudgetSubscriptionStatus,
} from "@prisma/client";

export type MarketingBudgetRecord = {
  id: string;
  category: string;
  softwareName: string;
  billingFrequency: BudgetBillingFrequency;
  monthlyCost: number;
  renewalDate: Date | null;
  status: BudgetSubscriptionStatus;
  createdAt: Date;
  updatedAt: Date;
};

type MarketingBudgetRow = {
  id: string;
  category: string;
  softwareName: string;
  billingFrequency: string;
  monthlyCost: number | string;
  renewalDate: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

function mapRow(row: MarketingBudgetRow): MarketingBudgetRecord {
  return {
    id: row.id,
    category: row.category,
    softwareName: row.softwareName,
    billingFrequency: row.billingFrequency as BudgetBillingFrequency,
    monthlyCost: Number(row.monthlyCost),
    renewalDate: row.renewalDate,
    status: row.status as BudgetSubscriptionStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listMarketingBudgets() {
  const rows = await prisma.$queryRaw<MarketingBudgetRow[]>`
    SELECT
      id,
      category,
      "softwareName",
      "billingFrequency"::text AS "billingFrequency",
      "monthlyCost",
      "renewalDate",
      status::text AS status,
      "createdAt",
      "updatedAt"
    FROM "MarketingBudget"
    ORDER BY "renewalDate" ASC NULLS LAST, "createdAt" DESC
  `;
  return rows.map(mapRow);
}

export async function findMarketingBudget(id: string) {
  const rows = await prisma.$queryRaw<MarketingBudgetRow[]>`
    SELECT
      id,
      category,
      "softwareName",
      "billingFrequency"::text AS "billingFrequency",
      "monthlyCost",
      "renewalDate",
      status::text AS status,
      "createdAt",
      "updatedAt"
    FROM "MarketingBudget"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function createMarketingBudget(input: {
  category: string;
  softwareName: string;
  billingFrequency: BudgetBillingFrequency;
  monthlyCost: number;
  renewalDate: Date | null;
  status: BudgetSubscriptionStatus;
}) {
  const id = crypto.randomUUID();
  const rows = await prisma.$queryRaw<MarketingBudgetRow[]>`
    INSERT INTO "MarketingBudget" (
      id, category, "softwareName", "billingFrequency", "monthlyCost",
      "renewalDate", status, "createdAt", "updatedAt"
    )
    VALUES (
      ${id},
      ${input.category},
      ${input.softwareName},
      CAST(${input.billingFrequency} AS "BudgetBillingFrequency"),
      ${input.monthlyCost},
      ${input.renewalDate},
      CAST(${input.status} AS "BudgetSubscriptionStatus"),
      NOW(),
      NOW()
    )
    RETURNING
      id,
      category,
      "softwareName",
      "billingFrequency"::text AS "billingFrequency",
      "monthlyCost",
      "renewalDate",
      status::text AS status,
      "createdAt",
      "updatedAt"
  `;
  return mapRow(rows[0]);
}

export async function updateMarketingBudget(
  id: string,
  fields: Partial<{
    category: string;
    softwareName: string;
    billingFrequency: BudgetBillingFrequency;
    monthlyCost: number;
    renewalDate: Date | null;
    status: BudgetSubscriptionStatus;
  }>
) {
  const sets: string[] = [`"updatedAt" = NOW()`];
  const values: unknown[] = [];
  let i = 1;

  if (fields.category !== undefined) {
    sets.push(`category = $${i++}`);
    values.push(fields.category);
  }
  if (fields.softwareName !== undefined) {
    sets.push(`"softwareName" = $${i++}`);
    values.push(fields.softwareName);
  }
  if (fields.billingFrequency !== undefined) {
    sets.push(`"billingFrequency" = CAST($${i++} AS "BudgetBillingFrequency")`);
    values.push(fields.billingFrequency);
  }
  if (fields.monthlyCost !== undefined) {
    sets.push(`"monthlyCost" = $${i++}`);
    values.push(fields.monthlyCost);
  }
  if (fields.renewalDate !== undefined) {
    sets.push(`"renewalDate" = $${i++}`);
    values.push(fields.renewalDate);
  }
  if (fields.status !== undefined) {
    sets.push(`status = CAST($${i++} AS "BudgetSubscriptionStatus")`);
    values.push(fields.status);
  }

  values.push(id);
  const rows = await prisma.$queryRawUnsafe<MarketingBudgetRow[]>(
    `UPDATE "MarketingBudget"
     SET ${sets.join(", ")}
     WHERE id = $${i}
     RETURNING
       id,
       category,
       "softwareName",
       "billingFrequency"::text AS "billingFrequency",
       "monthlyCost",
       "renewalDate",
       status::text AS status,
       "createdAt",
       "updatedAt"`,
    ...values
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deleteMarketingBudget(id: string) {
  await prisma.$executeRaw`
    DELETE FROM "MarketingBudget" WHERE id = ${id}
  `;
}
