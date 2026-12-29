/**
 * Imports Individual Clients List.xlsx into local CRM as INDIVIDUAL clients.
 * Usage: npx tsx --env-file=.env scripts/import-individual-clients.ts
 */
import { ClientCategory, ClientStatus, PrismaClient } from "@prisma/client";
import XLSX from "xlsx";
import { isUsStateCode, isUsZipCode } from "../lib/us-address";

const EXCEL_PATH = "d:/Crm data/Individual Clients List.xlsx";

type Draft = {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  zip: string;
};

function text(value: unknown) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(value: unknown) {
  return text(value).toUpperCase();
}

function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function firstEmail(value: unknown) {
  const raw = text(value);
  if (!raw) return "";
  for (const part of raw.split(/[;,/]/)) {
    const candidate = part.trim();
    if (looksLikeEmail(candidate)) return candidate;
  }
  return looksLikeEmail(raw) ? raw : "";
}

function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

function prefer(a: string, b: string) {
  return a || b;
}

function preferEmail(a: string, b: string) {
  if (looksLikeEmail(a)) return a;
  if (looksLikeEmail(b)) return b;
  return a || b;
}

function preferPhone(a: string, b: string) {
  if (phoneDigits(b).length > phoneDigits(a).length) return b;
  return a || b;
}

function normalizeZip(value: unknown) {
  const raw = text(value).replace(/\.0$/, "");
  if (!raw) return "";
  if (/^\d{5}(?:-\d{4})?$/.test(raw)) return raw;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 4) return `0${digits}`;
  if (digits.length === 5) return digits;
  if (digits.length === 9) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return raw;
}

function normalizeState(value: unknown) {
  const raw = text(value).toUpperCase();
  if (isUsStateCode(raw)) return raw;
  return raw.slice(0, 2);
}

function cleanCity(city: string, state: string) {
  const raw = text(city);
  if (!raw || !state) return raw;
  const suffix = new RegExp(`\\s+${state}$`, "i");
  return raw.replace(suffix, "").trim();
}

function mergeDraft(target: Draft, incoming: Draft): Draft {
  return {
    name: prefer(target.name, incoming.name),
    email: preferEmail(target.email, incoming.email),
    phone: preferPhone(target.phone, incoming.phone),
    city: prefer(target.city, incoming.city),
    state: prefer(target.state, incoming.state),
    zip: prefer(target.zip, incoming.zip),
  };
}

async function main() {
  const workbook = XLSX.readFile(EXCEL_PATH, { cellDates: true });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets.Sheet1, {
    defval: "",
    raw: false,
  });

  const drafts = new Map<string, Draft>();
  for (const row of rows) {
    const name = text(row.CLIENTNAME);
    if (!name) continue;
    const state = normalizeState(row.STATE);
    const incoming: Draft = {
      name,
      email: firstEmail(row.EMAIL),
      phone: text(row.TELEPHONE),
      city: cleanCity(text(row.CITY), state),
      state,
      zip: normalizeZip(row.ZIPCODE),
    };
    const key = norm(name);
    const existing = drafts.get(key);
    drafts.set(key, existing ? mergeDraft(existing, incoming) : incoming);
  }

  const prisma = new PrismaClient();
  let created = 0;
  let updated = 0;

  try {
    const existing = await prisma.client.findMany({
      where: { category: ClientCategory.INDIVIDUAL },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        extraFields: true,
        addressCity: true,
        addressState: true,
        addressZip: true,
        enabledServices: true,
      },
    });
    const existingByName = new Map(existing.map((client) => [norm(client.name), client]));

    for (const draft of drafts.values()) {
      const zip = draft.zip;
      const state = draft.state;
      const city = draft.city;
      const hasAddress = Boolean(city || (isUsStateCode(state) && zip));
      const extras = hasAddress ? ["address"] : [];
      const email = looksLikeEmail(draft.email) ? draft.email : null;
      const phone = draft.phone || null;

      const data = {
        name: draft.name,
        companyName: "",
        email,
        phone,
        status: ClientStatus.ACTIVE,
        category: ClientCategory.INDIVIDUAL,
        extraFields: extras,
        addressStreet: "",
        addressUnit: "",
        addressCity: city,
        addressState: isUsStateCode(state) ? state : "",
        addressZip: isUsZipCode(zip) || zip.length > 0 ? zip : "",
        feinNumber: "",
        fileNumber: "",
      };

      const match = existingByName.get(norm(draft.name));
      if (match) {
        await prisma.client.update({
          where: { id: match.id },
          data: {
            ...data,
            email: data.email ?? match.email,
            phone: data.phone ?? match.phone,
            extraFields: [...new Set([...(match.extraFields ?? []), ...extras])],
            addressCity: data.addressCity || match.addressCity,
            addressState: data.addressState || match.addressState,
            addressZip: data.addressZip || match.addressZip,
            enabledServices: match.enabledServices,
          },
        });
        updated += 1;
      } else {
        await prisma.client.create({
          data: {
            ...data,
            enabledServices: ["tax-returns"],
          },
        });
        created += 1;
      }
    }

    const counts = await prisma.client.groupBy({
      by: ["category"],
      _count: true,
    });

    console.log(
      JSON.stringify(
        {
          excelRows: rows.length,
          uniqueNames: drafts.size,
          created,
          updated,
          counts,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
