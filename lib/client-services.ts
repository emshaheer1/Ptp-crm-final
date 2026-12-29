export const CLIENT_SERVICES = [
  {
    label: "Bookkeeping",
    href: "bookkeeping",
    icon: "book",
    description: "Calendar and monthly records",
  },
  {
    label: "Sales Tax",
    href: "sales-tax",
    icon: "receipt",
    description: "Schedules and tax amounts",
  },
  {
    label: "Payroll",
    href: "payroll",
    icon: "briefcase",
    description: "Pay schedules and status",
  },
  {
    label: "Payroll Tax",
    href: "payroll-tax",
    icon: "landmark",
    description: "Withholding and filings",
  },
  {
    label: "Tax Returns",
    href: "tax-returns",
    icon: "file",
    description: "Annual return tracking",
  },
] as const;

export type ClientService = (typeof CLIENT_SERVICES)[number];
export type ClientServiceHref = ClientService["href"];

export const CLIENT_SERVICE_HREFS: [ClientServiceHref, ...ClientServiceHref[]] = [
  "bookkeeping",
  "sales-tax",
  "payroll",
  "payroll-tax",
  "tax-returns",
];

export function isClientServiceHref(value: string): value is ClientServiceHref {
  return CLIENT_SERVICES.some((service) => service.href === value);
}

/** Empty list means every service (legacy clients). */
export function getEnabledClientServices(
  enabled: string[] | null | undefined,
): ClientService[] {
  if (!enabled || enabled.length === 0) {
    return [...CLIENT_SERVICES];
  }
  const selected = new Set(enabled);
  return CLIENT_SERVICES.filter((service) => selected.has(service.href));
}

export function clientHasService(
  enabled: string[] | null | undefined,
  href: string,
) {
  if (!enabled || enabled.length === 0) return true;
  return enabled.includes(href);
}

export function clientServicesGridClass(count: number) {
  if (count <= 1) return "grid";
  if (count === 2) return "grid sm:grid-cols-2";
  if (count === 3) return "grid sm:grid-cols-3";
  if (count === 4) return "grid sm:grid-cols-2 lg:grid-cols-4";
  return "grid sm:grid-cols-2 lg:grid-cols-5";
}

export function clientServiceDescription(
  service: ClientService,
  category?: string,
) {
  if (category === "DIZA" && service.href === "bookkeeping") {
    return "Diza monthly bookkeeping tasks";
  }
  if (category === "INDIVIDUAL" && service.href === "tax-returns") {
    return "1040 filings and e-file status";
  }
  return service.description;
}

export function getClientServiceHref(
  clientId: string,
  service: ClientService,
  category?: string,
) {
  if (category === "DIZA" && service.href === "bookkeeping") {
    return "/clients/diza/bookkeeping";
  }
  return `/clients/${clientId}/${service.href}`;
}
