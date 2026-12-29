export const PTO_YEARS = [2025, 2026, 2027, 2028, 2029, 2030] as const;

export type PtoYear = (typeof PTO_YEARS)[number];

export const DEFAULT_PTO_YEAR: PtoYear = 2026;

export function isPtoYear(value: number): value is PtoYear {
  return PTO_YEARS.includes(value as PtoYear);
}

export function ptoSheetCacheKey(year: number) {
  return `pto-sheet:v2:${year}`;
}

export function ptoRequestsCacheKey(year: number, status = "PENDING") {
  return `pto-requests:${year}:${status}`;
}

/** Sum entry hours and derive remaining from totalHoursMax. */
export function computePtoBlockTotals(
  totalHoursMax: string,
  entryHours: Array<string | null | undefined>,
) {
  const totalApplied = entryHours.reduce((sum, hours) => {
    const n = Number(hours);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);

  const max = Number(totalHoursMax);
  const remaining = (Number.isFinite(max) ? max : 0) - totalApplied;

  return {
    totalApplied: String(totalApplied),
    remaining: String(remaining),
  };
}

export function parsePtoYear(
  value: string | null | undefined,
  fallback: PtoYear = DEFAULT_PTO_YEAR,
): PtoYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isPtoYear(year) ? year : null;
}

export type PtoEntry = {
  id: string;
  sortOrder: number;
  ptoDate: string;
  hours: string;
  approvedBy: string;
  reason: string;
};

export type PtoStaffBlock = {
  id: string;
  year: number;
  sortOrder: number;
  staffName: string;
  employeeEmail: string;
  effectiveDate: string;
  totalHoursMax: string;
  totalApplied: string;
  remaining: string;
  entries: PtoEntry[];
};

export const PTO_ENTRY_EMPTY = {
  ptoDate: "",
  hours: "",
  approvedBy: "UM",
  reason: "",
};

export const PTO_APPROVERS = ["Anjali", "Rafiq", "Usama"] as const;

export type PtoApprover = (typeof PTO_APPROVERS)[number];

/** Short register name → CRM username for the three PTO approvers. */
export const PTO_APPROVER_USERNAMES: Record<PtoApprover, string> = {
  Anjali: "anjali",
  Rafiq: "rafiq",
  Usama: "usama",
};

export function isPtoApproverName(value: string): value is PtoApprover {
  return (PTO_APPROVERS as readonly string[]).includes(value);
}

/** Which approver label the signed-in user corresponds to, if any. */
export function ptoApproverNameForUser(user: {
  username?: string | null;
  firstName?: string | null;
}): PtoApprover | null {
  const username = user.username?.trim().toLowerCase() ?? "";
  if (username) {
    for (const name of PTO_APPROVERS) {
      if (PTO_APPROVER_USERNAMES[name] === username) return name;
    }
  }
  const firstName = user.firstName?.trim() ?? "";
  if (!firstName) return null;
  for (const name of PTO_APPROVERS) {
    if (ptoStaffBelongsToUser(name, firstName)) return name;
  }
  return null;
}

/** True when this user is the selected approver for the request. */
export function isPtoApproverForRequest(
  user: { username?: string | null; firstName?: string | null },
  approverName: string,
) {
  if (!isPtoApproverName(approverName)) return false;
  return ptoApproverNameForUser(user) === approverName;
}

export const PTO_REGISTER_EMPTY = {
  staffName: "",
  employeeEmail: "",
  ptoDate: "",
  hours: "",
  reason: "",
  approverName: "",
};

/** Full day = 8 hours; half day = 4 hours. Leave is only in these increments. */
export const PTO_HOURS_PER_DAY = 8;
export const PTO_MIN_HOURS = 4;

export function parsePtoHours(value: string) {
  const n = Number(String(value).trim());
  if (!Number.isFinite(n)) return null;
  return n;
}

export function isValidPtoRegisterHours(value: string) {
  const n = parsePtoHours(value);
  if (n === null) return false;
  return n >= PTO_MIN_HOURS && n % PTO_MIN_HOURS === 0;
}

/** 4 hours → Half day, 8 hours → 1 day, 12 hours → 1.5 days, 16 hours → 2 days. */
export function ptoHoursToDaysLabel(value: string) {
  if (!isValidPtoRegisterHours(value)) return "";
  const hours = parsePtoHours(value);
  if (hours === null) return "";
  const days = hours / PTO_HOURS_PER_DAY;
  if (days === 0.5) return "Half day";
  if (days === 1) return "1 day";
  return `${days} days`;
}

export function isPtoRegisterComplete(form: {
  staffName: string;
  employeeEmail?: string;
  ptoDate: string;
  hours: string;
  reason: string;
  approverName: string;
}) {
  return (
    form.staffName.trim() !== "" &&
    form.ptoDate.trim() !== "" &&
    isValidPtoRegisterHours(form.hours) &&
    form.reason.trim() !== "" &&
    form.approverName.trim() !== ""
  );
}

export function displayStaffName(value: string | null | undefined) {
  if (!value?.trim()) return "";
  return value.replace(/Dawood\s*-\s*external/i, "Dawood").trim();
}

function normalizePtoName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Match a PTO staff block name to a CRM user's display name (e.g. "Neelam" ↔ "Neelam Shabir"). */
export function ptoStaffBelongsToUser(
  staffName: string | null | undefined,
  userFirstName: string | null | undefined,
) {
  const staff = normalizePtoName(displayStaffName(staffName));
  const user = normalizePtoName(userFirstName ?? "");
  if (!staff || !user) return false;
  if (staff === user) return true;
  if (user.includes(staff) || staff.includes(user)) return true;

  const staffTokens = staff.split(" ").filter(Boolean);
  const userTokens = user.split(" ").filter(Boolean);

  for (const staffToken of staffTokens) {
    for (const userToken of userTokens) {
      if (
        staffToken.length >= 4 &&
        userToken.length >= 4 &&
        (staffToken === userToken ||
          staffToken.includes(userToken) ||
          userToken.includes(staffToken))
      ) {
        return true;
      }
    }
  }

  return false;
}

export function employeePtoEmail(username: string) {
  return `${username.trim().toLowerCase()}@pta.local`;
}

export { fromDateInputValue, toDateInputValue } from "@/lib/date-input";

export function displayApprovedBy(value: string | null | undefined) {
  if (!value?.trim()) return "";
  return value.replace(/^UM\b/, "Usama Makda");
}

export function remainingHoursClassName(remaining: string) {
  const value = Number(remaining);
  if (Number.isNaN(value)) return "font-semibold text-slate-700";
  if (value < 0) return "font-semibold text-red-600";
  if (value === 0) return "font-semibold text-amber-600";
  return "font-semibold text-emerald-600";
}
