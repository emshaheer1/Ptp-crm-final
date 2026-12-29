export type ClientChargeSheetRecord = {
  id: string;
  sortOrder: number;
  service: string;
  description: string;
  frequency: string;
  startingFee: string;
};

export const CLIENT_CHARGE_SHEET_EMPTY_FORM = {
  service: "",
  description: "",
  frequency: "",
  startingFee: "",
};

export const DEFAULT_CLIENT_CHARGE_SHEET_RECORDS = [
  {
    service: "Business Registration",
    description: "LLC, Corporation, PLLC, Partnership, Sole Proprietorship",
    frequency: "One-Time",
    startingFee: "$150 - $500 + State Fees",
  },
  {
    service: "EIN Registration",
    description: "Federal EIN application",
    frequency: "One-Time",
    startingFee: "$50 - $100",
  },
  {
    service: "Registered Agent Service",
    description: "Annual registered agent service",
    frequency: "Annual",
    startingFee: "$100 - $300",
  },
  {
    service: "Sales Tax Registration",
    description: "State sales tax permit registration",
    frequency: "One-Time",
    startingFee: "$100 - $250",
  },
  {
    service: "Reseller Certificate",
    description: "Registration and assistance",
    frequency: "One-Time",
    startingFee: "$75 - $150",
  },
  {
    service: "Payroll Setup",
    description: "Employee payroll system setup",
    frequency: "One-Time",
    startingFee: "$150 - $500",
  },
  {
    service: "Payroll Processing",
    description: "Payroll processing per payroll cycle",
    frequency: "Weekly/Biweekly/Semi-Monthly",
    startingFee: "$50 - $150 + $5-$10 per employee",
  },
  {
    service: "Payroll Tax Filing",
    description: "Federal & State payroll tax filings",
    frequency: "Quarterly",
    startingFee: "$100 - $300",
  },
  {
    service: "W-2 & 1099 Preparation",
    description: "Year-end forms preparation",
    frequency: "Annual",
    startingFee: "$25 - $50 per form",
  },
] as const;
