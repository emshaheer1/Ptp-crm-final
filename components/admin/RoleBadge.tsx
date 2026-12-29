import { Role } from "@prisma/client";
import { cn } from "@/lib/utils";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

const ROLE_TEXT_STYLES: Record<Role, string> = {
  ADMIN: "font-medium text-violet-700",
  MANAGER: "font-medium text-blue-700",
  EMPLOYEE: "font-medium text-emerald-700",
};

const ROLE_CHIP_STYLES: Record<Role, string> = {
  ADMIN: "bg-violet-50 text-violet-700 ring-violet-600/20",
  MANAGER: "bg-blue-50 text-blue-700 ring-blue-600/20",
  EMPLOYEE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
};

export function RoleText({ role, className }: { role: Role; className?: string }) {
  return (
    <span className={cn(ROLE_TEXT_STYLES[role], className)}>{ROLE_LABELS[role]}</span>
  );
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ring-inset",
        ROLE_CHIP_STYLES[role],
        className,
      )}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}
