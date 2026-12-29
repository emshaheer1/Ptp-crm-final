export const MAIL_TRACKING_CACHE_KEY = "workflow:mail-tracking";

export type MailTrackingRecord = {
  id: string;
  sortOrder: number;
  mailingDate: string;
  clientName: string;
  companyName: string;
  documentType: string;
  description: string;
  trackingNumber: string;
  receivingDate: string;
  clientId: string | null;
};

export const MAIL_TRACKING_EMPTY_FORM = {
  mailingDate: "",
  clientId: "",
  clientName: "",
  companyName: "",
  documentType: "",
  description: "",
  trackingNumber: "",
  receivingDate: "",
};

const COLORED_TEXT_CLASSES = [
  "text-blue-600",
  "text-violet-600",
  "text-teal-600",
  "text-orange-600",
  "text-indigo-600",
  "text-rose-600",
  "text-emerald-600",
  "text-amber-600",
] as const;

export function mailTrackingColoredTextClass(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return "font-semibold whitespace-nowrap text-slate-500";

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash =
      (hash + normalized.charCodeAt(i) * (i + 1)) % COLORED_TEXT_CLASSES.length;
  }

  return `font-semibold whitespace-nowrap ${COLORED_TEXT_CLASSES[hash]}`;
}
