export const CLIENT_EXTRA_FIELD_IDS = ["address", "fein", "fileNumber"] as const;

export type ClientExtraFieldId = (typeof CLIENT_EXTRA_FIELD_IDS)[number];

export const CLIENT_EXTRA_FIELDS: {
  id: ClientExtraFieldId;
  label: string;
}[] = [
  { id: "address", label: "Address" },
  { id: "fein", label: "SSN / EIN" },
  { id: "fileNumber", label: "File number" },
];

export function isClientExtraFieldId(value: string): value is ClientExtraFieldId {
  return CLIENT_EXTRA_FIELD_IDS.includes(value as ClientExtraFieldId);
}

export function clientHasExtraField(
  extraFields: string[] | null | undefined,
  id: ClientExtraFieldId,
) {
  return !!extraFields?.includes(id);
}
