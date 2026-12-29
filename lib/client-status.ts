export type ClientStatusName = "ACTIVE" | "INACTIVE" | "PROSPECT";

export const CLIENT_STATUS_OPTIONS: { value: ClientStatusName; label: string }[] = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "PROSPECT", label: "Prospect" },
];

export function clientStatusLabel(status: ClientStatusName | string) {
  return (
    CLIENT_STATUS_OPTIONS.find((option) => option.value === status)?.label ??
    String(status).replace(/_/g, " ")
  );
}

export function clientStatusTone(status: ClientStatusName | string) {
  const normalized = String(status).trim().toUpperCase().replace(/\s+/g, "_");
  if (normalized === "ACTIVE") {
    return {
      dot: "bg-[#15803d]",
      text: "bg-[#dcfce7] text-[#166534]",
    };
  }
  if (normalized === "PROSPECT") {
    return {
      dot: "bg-amber-500",
      text: "bg-[#fef3c7] text-[#92400e]",
    };
  }
  return {
    dot: "bg-slate-400",
    text: "bg-[#f2f4f7] text-[#475467]",
  };
}

/** Colored text for table status cells. */
export function clientStatusClassName(status: ClientStatusName | string) {
  return `font-medium ${clientStatusTone(status).text}`;
}
