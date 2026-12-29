export type ClientCategoryName = "BUSINESS" | "INDIVIDUAL" | "DIZA";

export {
  CLIENT_SERVICES,
  getClientServiceHref,
  type ClientService,
} from "@/lib/client-services";

export const CLIENT_CATEGORY_LABELS: Record<ClientCategoryName, string> = {
  BUSINESS: "Business Client",
  INDIVIDUAL: "Individual Client",
  DIZA: "Diza Client",
};

export const CLIENT_CATEGORY_PLURAL: Record<ClientCategoryName, string> = {
  BUSINESS: "Business Clients",
  INDIVIDUAL: "Individual Clients",
  DIZA: "Diza Clients",
};

export const CLIENT_CATEGORY_PATH: Record<ClientCategoryName, string> = {
  BUSINESS: "/clients/business",
  INDIVIDUAL: "/clients/individual",
  DIZA: "/clients/diza",
};

export const ALL_CATEGORIES: ClientCategoryName[] = [
  "BUSINESS",
  "INDIVIDUAL",
  "DIZA",
];

export function categoryBadgeVariant(
  category: ClientCategoryName | string,
): "default" | "secondary" | "success" | "warning" {
  switch (category) {
    case "BUSINESS":
      return "default";
    case "INDIVIDUAL":
      return "success";
    case "DIZA":
      return "warning";
    default:
      return "secondary";
  }
}

/** Distinct type colors. Same size as the rest of the table text. */
export function clientCategoryClassName(category: ClientCategoryName | string) {
  switch (category) {
    case "BUSINESS":
      return "inline-flex items-center rounded-full bg-[#dbeafe] px-2 py-0.5 font-medium text-[#1d4ed8]";
    case "INDIVIDUAL":
      return "inline-flex items-center rounded-full bg-[#ede9fe] px-2 py-0.5 font-medium text-[#6d28d9]";
    case "DIZA":
      return "inline-flex items-center rounded-full bg-[#ffedd5] px-2 py-0.5 font-medium text-[#c2410c]";
    default:
      return "inline-flex items-center rounded-full bg-[#f2f4f7] px-2 py-0.5 font-medium text-[#344054]";
  }
}
