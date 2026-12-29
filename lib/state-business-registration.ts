import { US_STATES } from "@/lib/us-address";

export const STATE_BUSINESS_REGISTRATION_CACHE_KEY =
  "business-essentials:state-business-registration:v2";

export const STATE_BUSINESS_REGISTRATION_FIELD_KEYS = [
  "state",
  "agencyDepartment",
  "formLink",
  "formPurpose",
  "descriptionWhenUsed",
  "filingMethod",
  "filingFee",
  "mailingAddress",
  "processingTime",
  "requiredDocuments",
  "notes",
] as const;

export type StateBusinessRegistrationFieldKey =
  (typeof STATE_BUSINESS_REGISTRATION_FIELD_KEYS)[number];

export type StateBusinessRegistrationRecord = {
  id: string;
  sortOrder: number;
} & Record<StateBusinessRegistrationFieldKey, string>;

type StateRegistrationColumn = {
  key: StateBusinessRegistrationFieldKey;
  label: string;
  minWidth: number;
  sticky?: boolean;
  wrap?: boolean;
};

export const STATE_BUSINESS_REGISTRATION_COLUMNS: StateRegistrationColumn[] = [
  { key: "state", label: "State", minWidth: 88, sticky: true },
  { key: "agencyDepartment", label: "Agency / Department", minWidth: 200, wrap: true },
  { key: "formLink", label: "Form / Link", minWidth: 180, wrap: true },
  { key: "formPurpose", label: "Form Purpose", minWidth: 180, wrap: true },
  { key: "descriptionWhenUsed", label: "Description / When Used", minWidth: 240, wrap: true },
  { key: "filingMethod", label: "Filing Method", minWidth: 140 },
  { key: "filingFee", label: "Filing Fee", minWidth: 120 },
  { key: "mailingAddress", label: "Mailing Address", minWidth: 220, wrap: true },
  { key: "processingTime", label: "Processing Time", minWidth: 140 },
  { key: "requiredDocuments", label: "Required Documents", minWidth: 220, wrap: true },
  { key: "notes", label: "Notes", minWidth: 220, wrap: true },
];

export const STATE_BUSINESS_REGISTRATION_EMPTY_FORM: Record<
  StateBusinessRegistrationFieldKey,
  string
> = {
  state: "",
  agencyDepartment: "",
  formLink: "",
  formPurpose: "",
  descriptionWhenUsed: "",
  filingMethod: "",
  filingFee: "",
  mailingAddress: "",
  processingTime: "",
  requiredDocuments: "",
  notes: "",
};

export const STATE_REGISTRATION_FILING_METHODS = [
  "Online",
  "Mail",
  "In-Person",
  "Online or Mail",
] as const;

export const STATE_REGISTRATION_LONG_FIELDS = new Set<StateBusinessRegistrationFieldKey>([
  "agencyDepartment",
  "formLink",
  "formPurpose",
  "descriptionWhenUsed",
  "mailingAddress",
  "requiredDocuments",
  "notes",
]);

export function usStateLabel(code: string) {
  return US_STATES.find((state) => state.value === code)?.label ?? code;
}

export function formatStateRegistrationState(code: string) {
  const label = usStateLabel(code);
  return label === code ? code : `${code} — ${label}`;
}

export function isHttpUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}

export function recordToForm(record: StateBusinessRegistrationRecord) {
  const form = { ...STATE_BUSINESS_REGISTRATION_EMPTY_FORM };
  for (const key of STATE_BUSINESS_REGISTRATION_FIELD_KEYS) {
    form[key] = record[key] ?? "";
  }
  return form;
}
