import type { DizaBrand } from "@/lib/diza-brand";

/** Service rows are shared inside one Diza brand, not across Taco Bell and Little Caesars. */
export function dizaSharedCacheKey(
  module: "payroll" | "payroll-tax" | "sales-tax" | "tax-returns",
  brand: DizaBrand,
  year?: number,
) {
  if (module === "tax-returns") return `diza:${brand}:tax-returns:${year ?? ""}`;
  return `diza:${brand}:${module}`;
}
