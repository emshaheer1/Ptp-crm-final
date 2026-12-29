const FRANCHISE_TAX_TRACKER_FIELD_KEYS = [
  "companyName",
  "status",
  "extension",
  "taxpayerNum",
  "webfileNumber",
  "accountStatus",
  "filingStatus",
  "payment",
  "comments",
  "additionalNotes",
] as const;

export type FranchiseTaxTrackerFieldKey = (typeof FRANCHISE_TAX_TRACKER_FIELD_KEYS)[number];

type FranchiseTaxTrackerColumn = {
  key: FranchiseTaxTrackerFieldKey;
  label: string;
  minWidth: number;
  sticky?: boolean;
  wrap?: boolean;
};

export const FRANCHISE_TAX_TRACKER_COLUMNS: FranchiseTaxTrackerColumn[] = [
  { key: "companyName", label: "Company Name", minWidth: 220, sticky: true },
  { key: "status", label: "Status", minWidth: 100 },
  { key: "extension", label: "Extension", minWidth: 100 },
  { key: "taxpayerNum", label: "TaxPayer Num", minWidth: 130 },
  { key: "webfileNumber", label: "Webfile Number", minWidth: 140 },
  { key: "accountStatus", label: "Account Status", minWidth: 160 },
  { key: "filingStatus", label: "Filing Status", minWidth: 130 },
  { key: "payment", label: "Payment", minWidth: 120 },
  { key: "comments", label: "Comments", minWidth: 280, wrap: true },
  { key: "additionalNotes", label: "Additional Notes", minWidth: 200, wrap: true },
];

export const FRANCHISE_TAX_TRACKER_EMPTY_FORM: Record<FranchiseTaxTrackerFieldKey, string> = {
  companyName: "",
  status: "",
  extension: "",
  taxpayerNum: "",
  webfileNumber: "",
  accountStatus: "",
  filingStatus: "",
  payment: "",
  comments: "",
  additionalNotes: "",
};

export const FRANCHISE_TAX_DEADLINES: Partial<Record<number, string>> = {
  2026: "05/15/2026",
  2027: "05/15/2027",
  2028: "05/15/2028",
  2029: "05/15/2029",
  2030: "05/15/2030",
};

export function franchiseTaxDeadline(year: number) {
  return FRANCHISE_TAX_DEADLINES[year] ?? `05/15/${year}`;
}
