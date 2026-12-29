import { fromDateInputValue, toDateInputValue } from "@/lib/date-input";

const TAX_TRACKER_FIELD_KEYS = [
  "efileDateUsama",
  "efileStatus",
  "recordDate",
  "clientName",
  "taxForm",
  "extension",
  "locationLink",
  "dataEnteredInSoftware",
  "enteredBy",
  "tr2025Status",
  "notesByPreparer",
  "invoiceAmount",
  "readyForReview",
  "notesByReviewer",
  "dateOfReview",
  "paymentReceived",
  "returnCompleted",
  "form8879Signed",
  "efilled",
] as const;

export type TaxTrackerFieldKey = (typeof TAX_TRACKER_FIELD_KEYS)[number];

type TaxTrackerColumn = {
  key: TaxTrackerFieldKey;
  label: string;
  minWidth: number;
  sticky?: boolean;
  wrap?: boolean;
};

export const TAX_TRACKER_COLUMNS: TaxTrackerColumn[] = [
  { key: "efileDateUsama", label: "E-file Date (Usama)", minWidth: 120 },
  { key: "efileStatus", label: "Efile Status", minWidth: 110 },
  { key: "recordDate", label: "Date", minWidth: 100 },
  { key: "clientName", label: "Client / Business", minWidth: 200, sticky: true },
  { key: "taxForm", label: "Form", minWidth: 100 },
  { key: "extension", label: "Extension", minWidth: 180 },
  { key: "locationLink", label: "Location / Link of File", minWidth: 160, wrap: true },
  { key: "dataEnteredInSoftware", label: "Data Entered in Tax Software", minWidth: 170 },
  { key: "enteredBy", label: "Entered By / CM", minWidth: 130 },
  { key: "tr2025Status", label: "TR 2025 Status", minWidth: 130 },
  { key: "notesByPreparer", label: "Notes by Preparer", minWidth: 260, wrap: true },
  { key: "invoiceAmount", label: "Invoice Amount", minWidth: 120 },
  { key: "readyForReview", label: "Ready for Review", minWidth: 130 },
  { key: "notesByReviewer", label: "Notes by Reviewer", minWidth: 220, wrap: true },
  { key: "dateOfReview", label: "Date of Review", minWidth: 120 },
  { key: "paymentReceived", label: "Payment Received", minWidth: 130 },
  { key: "returnCompleted", label: "Return Completed", minWidth: 130 },
  { key: "form8879Signed", label: "8879 / Engagement Signed", minWidth: 180 },
  { key: "efilled", label: "E-FILED", minWidth: 110 },
];

export const TAX_TRACKER_EFILE_STATUSES = ["Accepted", "Rejected"] as const;

export const TAX_TRACKER_FORMS = ["1040", "1120", "1065", "1120S"] as const;

export const TAX_TRACKER_YES_NO = ["Yes", "No"] as const;

export type TaxTrackerEfileStatus = (typeof TAX_TRACKER_EFILE_STATUSES)[number];
export type TaxTrackerYesNo = (typeof TAX_TRACKER_YES_NO)[number];

export const TAX_TRACKER_DATE_FIELDS = [
  "efileDateUsama",
  "recordDate",
  "dateOfReview",
  "efilled",
] as const satisfies readonly TaxTrackerFieldKey[];

export const TAX_TRACKER_YES_NO_FIELDS = [
  "dataEnteredInSoftware",
  "readyForReview",
  "paymentReceived",
  "returnCompleted",
] as const satisfies readonly TaxTrackerFieldKey[];

export function taxTrackerToDateInputValue(date: string) {
  return toDateInputValue(date);
}

export function taxTrackerFromDateInputValue(date: string) {
  return fromDateInputValue(date);
}

export function normalizeTaxTrackerYesNo(value: string): TaxTrackerYesNo | "" {
  if (!value.trim()) return "";
  return value.trim().toLowerCase() === "no" ? "No" : "Yes";
}

export function normalizeTaxTrackerEfileStatus(
  value: string,
): TaxTrackerEfileStatus | "" {
  if (!value.trim()) return "";
  return value.trim().toLowerCase() === "rejected" ? "Rejected" : "Accepted";
}

export const TAX_TRACKER_EMPTY_FORM: Record<TaxTrackerFieldKey, string> = {
  efileDateUsama: "",
  efileStatus: "",
  recordDate: "",
  clientName: "",
  taxForm: "",
  extension: "",
  locationLink: "",
  dataEnteredInSoftware: "",
  enteredBy: "",
  tr2025Status: "",
  notesByPreparer: "",
  invoiceAmount: "",
  readyForReview: "",
  notesByReviewer: "",
  dateOfReview: "",
  paymentReceived: "",
  returnCompleted: "",
  form8879Signed: "",
  efilled: "",
};
