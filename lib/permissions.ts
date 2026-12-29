export type AccessUser = {
  role: string;
  username?: string | null;
};

type AccessIdentity = AccessUser | string | null | undefined;

export type BusinessEssentialsPage =
  | "client-charge-sheet"
  | "budget-subscription"
  | "state-business-registration";

type PageGrant = {
  workflow?: boolean;
  businessEssentials?: BusinessEssentialsPage[];
};

/** Extra page access for specific employees, on top of their CRM role. */
const SAMIYA_GRANT: PageGrant = {
  workflow: true,
  businessEssentials: ["state-business-registration"],
};

const PAGE_GRANTS: Record<string, PageGrant> = {
  samiya: SAMIYA_GRANT,
};

function asUser(identity: AccessIdentity): AccessUser | null {
  if (!identity) return null;
  if (typeof identity === "string") {
    return { role: identity };
  }
  return identity;
}

function roleOf(identity: AccessIdentity) {
  return String(asUser(identity)?.role ?? "");
}

function usernameOf(identity: AccessIdentity) {
  return asUser(identity)?.username?.trim().toLowerCase() ?? "";
}

function grantFor(identity: AccessIdentity): PageGrant {
  return PAGE_GRANTS[usernameOf(identity)] ?? {};
}

function isCrmRole(role: string) {
  return role === "ADMIN" || role === "MANAGER" || role === "EMPLOYEE";
}

function isAdminOrManager(identity: AccessIdentity) {
  const role = roleOf(identity);
  return role === "ADMIN" || role === "MANAGER";
}

/** Any signed-in CRM role can manage most table records. */
function isCrmUser(identity: AccessIdentity) {
  return isCrmRole(roleOf(identity));
}

export function canAssignTasks(identity: AccessIdentity) {
  return isCrmUser(identity);
}

export function canViewLoginHistory(identity: AccessIdentity) {
  return roleOf(identity) === "ADMIN";
}

export function canManageUsers(identity: AccessIdentity) {
  return roleOf(identity) === "ADMIN";
}

/** Work Flow tracker pages — Admin, Manager, and granted employees. */
export function canManageWorkflow(identity: AccessIdentity) {
  return isAdminOrManager(identity) || grantFor(identity).workflow === true;
}

/** Firm deadlines and deadline calendar — all CRM roles including Employee. */
export function canViewDeadlines(identity: AccessIdentity) {
  return isCrmUser(identity);
}

/** PTO request queue — Admin & Manager only. */
export function canManagePtoRequests(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

function businessEssentialsPageFromPath(path: string): BusinessEssentialsPage | null {
  const normalized = path.split("?")[0] ?? path;
  if (normalized.includes("state-business-registration")) {
    return "state-business-registration";
  }
  if (normalized.includes("client-charge-sheet")) {
    return "client-charge-sheet";
  }
  if (
    normalized.includes("budget-subscription") ||
    normalized.includes("marketing-budget")
  ) {
    return "budget-subscription";
  }
  return null;
}

/** Any Business Essentials page — Admin, Manager, or a granted employee. */
export function canAccessBusinessEssentials(identity: AccessIdentity) {
  if (isAdminOrManager(identity)) return true;
  return (grantFor(identity).businessEssentials?.length ?? 0) > 0;
}

export function canAccessBusinessEssentialsPage(identity: AccessIdentity, path: string) {
  if (isAdminOrManager(identity)) return true;
  const page = businessEssentialsPageFromPath(path);
  if (!page) return false;
  return grantFor(identity).businessEssentials?.includes(page) === true;
}

export function canEditClientData(identity: AccessIdentity) {
  return isCrmUser(identity);
}

/** PTO sheet edit (entries / staff blocks) — Admin & Manager only. */
export function canEditPtoSheet(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

/** Holiday calendar edit — Admin & Manager only. Employees can view. */
export function canEditHolidayCalendar(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

/** Create/manage chat groups — Admin & Manager only. */
export function canManageChatGroups(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

/** Clear-all on logs/notifications — Admin & Manager only. */
export function canClearLists(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

/** Activity Log page and feed — Admin & Manager only. */
export function canViewActivityLog(identity: AccessIdentity) {
  return isAdminOrManager(identity);
}

export function canAccessProtectedPath(identity: AccessIdentity, pathname: string) {
  const path = pathname.split("?")[0] ?? pathname;

  if (path.startsWith("/admin")) {
    return roleOf(identity) === "ADMIN";
  }

  if (path.startsWith("/activity-log")) {
    return canViewActivityLog(identity);
  }

  if (path.startsWith("/pto-request")) {
    return canManagePtoRequests(identity);
  }

  if (path.startsWith("/business-essentials")) {
    return canAccessBusinessEssentialsPage(identity, path);
  }

  if (path.startsWith("/workflow")) {
    const isStaffWorkflowRoute =
      path === "/workflow/deadlines" ||
      path.startsWith("/workflow/deadlines/") ||
      path === "/workflow/deadline-calendar" ||
      path.startsWith("/workflow/deadline-calendar/");
    if (isStaffWorkflowRoute) return canViewDeadlines(identity);
    return canManageWorkflow(identity);
  }

  return true;
}
