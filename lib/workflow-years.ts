export const WORKFLOW_YEARS = [2026, 2027, 2028, 2029, 2030] as const;
export const WORK_LOG_YEARS = [
  2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030,
] as const;
export const TAX_TRACKER_YEARS = [2024, 2025, 2026] as const;
export const NEW_TAX_TRACKER_YEARS = [2027, 2028, 2029, 2030] as const;

export type WorkflowYear = (typeof WORKFLOW_YEARS)[number];
export type WorkLogYear = (typeof WORK_LOG_YEARS)[number];
export type TaxTrackerYear = (typeof TAX_TRACKER_YEARS)[number];
export type NewTaxTrackerYear = (typeof NEW_TAX_TRACKER_YEARS)[number];

export const DEADLINE_YEARS = [2024, 2025, 2026, 2027, 2028, 2029, 2030] as const;
export type DeadlineYear = (typeof DEADLINE_YEARS)[number];

export const DEFAULT_WORKFLOW_YEAR: WorkflowYear = 2026;
export const DEFAULT_DEADLINE_YEAR: DeadlineYear = 2026;
export const DEFAULT_TAX_TRACKER_YEAR: TaxTrackerYear = 2026;
export const DEFAULT_NEW_TAX_TRACKER_YEAR: NewTaxTrackerYear = 2027;

export function isWorkflowYear(value: number): value is WorkflowYear {
  return WORKFLOW_YEARS.includes(value as WorkflowYear);
}

export function isWorkLogYear(value: number): value is WorkLogYear {
  return WORK_LOG_YEARS.includes(value as WorkLogYear);
}

export function isTaxTrackerYear(value: number): value is TaxTrackerYear {
  return (TAX_TRACKER_YEARS as readonly number[]).includes(value);
}

export function isNewTaxTrackerYear(value: number): value is NewTaxTrackerYear {
  return NEW_TAX_TRACKER_YEARS.includes(value as NewTaxTrackerYear);
}

export function isAllowedTaxTrackerYear(
  value: number,
  kind: "OLD" | "NEW" = "OLD",
): boolean {
  return kind === "NEW" ? isNewTaxTrackerYear(value) : isTaxTrackerYear(value);
}

export function workLogYearFromDate(
  value: string | null | undefined,
): WorkLogYear | null {
  const match = value?.trim().match(/(?:^|\D)(\d{4})\s*$/);
  if (!match) return null;
  const year = Number(match[1]);
  return isWorkLogYear(year) ? year : null;
}

export function taxTrackerYearFromDate(
  value: string | null | undefined,
  kind: "OLD" | "NEW" = "OLD",
): number | null {
  const match = value?.trim().match(/(?:^|\D)(\d{2}|\d{4})\s*$/);
  if (!match) return null;
  const year = match[1].length === 2 ? 2000 + Number(match[1]) : Number(match[1]);
  return isAllowedTaxTrackerYear(year, kind) ? year : null;
}

export function workLogCacheKey(year: number) {
  return `workflow:work-log:${year}`;
}

export function taxTrackerCacheKey(year: number, kind: "OLD" | "NEW" = "OLD") {
  return `workflow:tax-tracker:${kind}:${year}`;
}

export function taxTrackerClientCacheKey(clientId: string, year: number) {
  return `clients:${clientId}:tax-returns:${year}`;
}

export function franchiseTaxTrackerCacheKey(year: number) {
  return `workflow:franchise-tax-tracker:${year}`;
}

export function annualReportTrackerCacheKey(year: number) {
  return `workflow:annual-report-tracker:v3:${year}`;
}

export function isDeadlineYear(value: number): value is DeadlineYear {
  return (DEADLINE_YEARS as readonly number[]).includes(value);
}

export function deadlineCacheKey(year: number) {
  return `workflow:deadlines:v3:${year}`;
}

export function parseDeadlineYear(
  value: string | null | undefined,
  fallback: DeadlineYear = DEFAULT_DEADLINE_YEAR,
): DeadlineYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isDeadlineYear(year) ? year : null;
}

export function parseWorkflowYear(
  value: string | null | undefined,
  fallback: WorkflowYear = DEFAULT_WORKFLOW_YEAR,
): WorkflowYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isWorkflowYear(year) ? year : null;
}

export function parseWorkLogYear(
  value: string | null | undefined,
  fallback: WorkLogYear = DEFAULT_WORKFLOW_YEAR,
): WorkLogYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isWorkLogYear(year) ? year : null;
}

export function parseTaxTrackerYear(
  value: string | null | undefined,
  fallback: TaxTrackerYear = DEFAULT_TAX_TRACKER_YEAR,
): TaxTrackerYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isTaxTrackerYear(year) ? year : null;
}

export function parseNewTaxTrackerYear(
  value: string | null | undefined,
  fallback: NewTaxTrackerYear = DEFAULT_NEW_TAX_TRACKER_YEAR,
): NewTaxTrackerYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isNewTaxTrackerYear(year) ? year : null;
}

export function parseTaxTrackerYearForKind(
  value: string | null | undefined,
  kind: "OLD" | "NEW",
): number | null {
  return kind === "NEW" ? parseNewTaxTrackerYear(value) : parseTaxTrackerYear(value);
}
