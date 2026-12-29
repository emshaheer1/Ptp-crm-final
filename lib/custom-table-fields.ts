export const CUSTOM_FIELD_TYPES = ["TEXT", "DATE", "DROPDOWN"] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const CUSTOM_FIELD_TYPE_OPTIONS: { value: CustomFieldType; label: string }[] = [
  { value: "TEXT", label: "Text" },
  { value: "DATE", label: "Date" },
  { value: "DROPDOWN", label: "Dropdown" },
];

export function parseCustomFieldOptions(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function isCustomFieldType(value: string): value is CustomFieldType {
  return CUSTOM_FIELD_TYPES.includes(value as CustomFieldType);
}
