import {
  DEFAULT_WORKFLOW_YEAR,
  WORKFLOW_YEARS,
  isWorkflowYear,
  type WorkflowYear,
} from "@/lib/workflow-years";

export {
  DEFAULT_WORKFLOW_YEAR,
  WORKFLOW_YEARS,
  isWorkflowYear,
  type WorkflowYear,
};

export function defaultServiceYear(): WorkflowYear {
  const year = new Date().getFullYear();
  return isWorkflowYear(year) ? year : DEFAULT_WORKFLOW_YEAR;
}

function yearFromValue(value: string): number | null {
  if (/^\d{4}-/.test(value)) {
    const year = Number(value.slice(0, 4));
    return Number.isFinite(year) ? year : null;
  }
  const match = value.match(/(?:^|\D)(20\d{2})(?:\D|$)/);
  return match ? Number(match[1]) : null;
}

export function dateBelongsToYear(
  value: string | Date | null | undefined,
  year: number,
): boolean {
  if (value == null || value === "") return false;
  const text = typeof value === "string" ? value : value.toISOString();
  return yearFromValue(text) === year;
}

export function recordBelongsToServiceYear(
  year: number,
  record: {
    dueDate?: string | Date | null;
    createdAt?: string | Date | null;
    taxYear?: string | number | null;
    taxWithdrawalDate?: string | Date | null;
  },
  mode: "dueDate" | "taxYear" = "dueDate",
): boolean {
  if (mode === "taxYear") {
    if (record.taxYear != null && String(record.taxYear).trim() !== "") {
      return String(record.taxYear).includes(String(year));
    }
    return dateBelongsToYear(record.createdAt, year);
  }

  if (record.dueDate || record.taxWithdrawalDate) {
    return (
      dateBelongsToYear(record.dueDate, year) ||
      dateBelongsToYear(record.taxWithdrawalDate, year)
    );
  }

  return dateBelongsToYear(record.createdAt, year);
}
