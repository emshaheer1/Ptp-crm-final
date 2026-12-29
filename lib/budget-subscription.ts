import {
  BudgetBillingFrequency,
  BudgetSubscriptionStatus,
} from "@prisma/client";

export const BUDGET_BILLING_FREQUENCY_OPTIONS: {
  value: BudgetBillingFrequency;
  label: string;
}[] = [
  { value: BudgetBillingFrequency.MONTHLY, label: "Monthly" },
  { value: BudgetBillingFrequency.ANNUAL, label: "Annual" },
];

export const BUDGET_SUBSCRIPTION_STATUS_OPTIONS: {
  value: BudgetSubscriptionStatus;
  label: string;
}[] = [
  { value: BudgetSubscriptionStatus.ACTIVE, label: "Active" },
  { value: BudgetSubscriptionStatus.INACTIVE, label: "Inactive" },
  { value: BudgetSubscriptionStatus.PENDING, label: "Pending" },
  { value: BudgetSubscriptionStatus.CANCELLED, label: "Cancelled" },
];

const BILLING_LABELS: Record<BudgetBillingFrequency, string> = {
  [BudgetBillingFrequency.MONTHLY]: "Monthly",
  [BudgetBillingFrequency.ANNUAL]: "Annual",
};

const STATUS_LABELS: Record<BudgetSubscriptionStatus, string> = {
  [BudgetSubscriptionStatus.ACTIVE]: "Active",
  [BudgetSubscriptionStatus.INACTIVE]: "Inactive",
  [BudgetSubscriptionStatus.PENDING]: "Pending",
  [BudgetSubscriptionStatus.CANCELLED]: "Cancelled",
};

export function budgetBillingFrequencyLabel(value: BudgetBillingFrequency) {
  return BILLING_LABELS[value] ?? value;
}

export function budgetSubscriptionStatusLabel(value: BudgetSubscriptionStatus) {
  return STATUS_LABELS[value] ?? value;
}
