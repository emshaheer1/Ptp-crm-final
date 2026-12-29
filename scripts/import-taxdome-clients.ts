/**
 * Imports Taxdome client lists (Ind / Business / Diza) into the local CRM database.
 * Usage: npx tsx --env-file=.env scripts/import-taxdome-clients.ts [path-to-xlsx]
 *
 * Classification: Ind → INDIVIDUAL, Business → BUSINESS,
 * Diza unique names not already on Ind/Business → DIZA.
 * Does not wipe existing related records; upserts by category + name/company.
 */
import fs from "node:fs";
import path from "node:path";
import { ClientCategory, ClientStatus, PrismaClient } from "@prisma/client";
import XLSX from "xlsx";
import { encryptClientConfidentialData } from "../lib/client-confidential";
import { isUsStateCode, isUsZipCode } from "../lib/us-address";

const DEFAULT_EXCEL_PATH = path.join(
  process.env.USERPROFILE ?? "",
  "AppData",
  "Local",
  "Packages",
  "5319275A.WhatsAppDesktop_cv1g1gvanyjgm",
  "LocalState",
  "sessions",
  "5331A47897D203EA1202A87798A59C336F72958A",
  "transfers",
  "2026-37",
  "Client List from Taxdome.xlsx",
);

const SEED_DEMO_NAMES = new Set([
  "ACME CORPORATION",
  "BRIGHT RETAIL LLC",
  "SUMMIT CONSULTING",
  "HARBOR FOODS INC",
]);

type Category = "INDIVIDUAL" | "BUSINESS" | "DIZA";

type Draft = {
  key: string;
  category: Category;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  ssnein: string;
  city: string;
  state: string;
  zip: string;
};

type ContactHint = {
  name: string;
  company: string;
  email: string;
  phone: string;
};

function loadEnvFile() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || process.env[key]) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function text(value: unknown) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(value: unknown) {
  return text(value).toUpperCase();
}

function companyKey(value: unknown) {
  return norm(value)
    .replace(/[.,'/]/g, " ")
    .replace(/\s+/g, " ")
    .replace(
      /\s+(LLC|L L C|INC|LTD|CO|CORP|CORPORATION|COMPANY|PC|PLLC|PA)\s*$/,
      "",
    )
    .trim();
}

function nameKeys(value: unknown) {
  const n = norm(value);
  const keys = new Set<string>();
  if (!n) return keys;
  keys.add(n);
  const compact = n.replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  if (compact) keys.add(compact);

  const head = n.split("&")[0]?.trim() ?? n;
  const comma = head.match(/^([^,]+),\s*(.+)$/);
  if (comma) {
    keys.add(norm(`${comma[2]} ${comma[1]}`));
  }
  return keys;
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

function sheetRows(workbook: XLSX.WorkBook, name: string) {
  const sheet = workbook.Sheets[name];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
}

function mergeDraft(target: Draft, incoming: Partial<Draft>): Draft {
  return {
    ...target,
    name: prefer(target.name, incoming.name ?? ""),
    companyName: prefer(target.companyName, incoming.companyName ?? ""),
    email: preferEmail(target.email, incoming.email ?? ""),
    phone: preferPhone(target.phone, incoming.phone ?? ""),
    ssnein: prefer(target.ssnein, incoming.ssnein ?? ""),
    city: prefer(target.city, incoming.city ?? ""),
    state: prefer(target.state, incoming.state ?? ""),
    zip: prefer(target.zip, incoming.zip ?? ""),
  };
}

function putDraft(map: Map<string, Draft>, draft: Draft) {
  const existing = map.get(draft.key);
  map.set(draft.key, existing ? mergeDraft(existing, draft) : draft);
}

function addHint(map: Map<string, ContactHint>, key: string, hint: ContactHint) {
  if (!key) return;
  const existing = map.get(key);
  if (!existing) {
    map.set(key, hint);
    return;
  }
  map.set(key, {
    name: prefer(existing.name, hint.name),
    company: prefer(existing.company, hint.company),
    email: preferEmail(existing.email, hint.email),
    phone: preferPhone(existing.phone, hint.phone),
  });
}

function findHint(map: Map<string, ContactHint>, keys: Iterable<string>) {
  for (const key of keys) {
    const hit = map.get(key);
    if (hit) return hit;
  }
  return undefined;
}

function applyHint(draft: Draft, hint: ContactHint | undefined): Draft {
  if (!hint) return draft;
  return mergeDraft(draft, {
    email: hint.email,
    phone: hint.phone,
    companyName:
      draft.category === "INDIVIDUAL" ? hint.company : draft.companyName,
    name: draft.name,
  });
}

async function main() {
  loadEnvFile();

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing. Use the local .env file.");
  }
  if (!process.env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is missing. Needed to encrypt SSN / EIN.");
  }
  if (/supabase\.co/i.test(process.env.DATABASE_URL)) {
    throw new Error(
      "Refusing to import into a remote/production database. Use local DATABASE_URL.",
    );
  }

  const excelPath = process.argv[2] ?? DEFAULT_EXCEL_PATH;
  if (!fs.existsSync(excelPath)) {
    throw new Error(`Excel file not found: ${excelPath}`);
  }

  const workbook = XLSX.readFile(excelPath, { cellDates: true });
  const indRows = sheetRows(workbook, "Ind");
  const businessRows = sheetRows(workbook, "Business");
  const dizaRows = sheetRows(workbook, "Diza");
  const taxdomeRows = sheetRows(workbook, "Client List from Taxdome");
  const sheet1Rows = sheetRows(workbook, "Sheet1");

  const individuals = new Map<string, Draft>();
  const businesses = new Map<string, Draft>();

  for (const row of indRows) {
    const name = text(row.CLIENTNAME);
    if (!name) continue;
    const key = norm(name);
    putDraft(individuals, {
      key,
      category: "INDIVIDUAL",
      name,
      companyName: "",
      email: firstEmail(row.EMAIL),
      phone: text(row.TELEPHONE),
      ssnein: text(row.SSNEIN),
      city: text(row.CITY),
      state: normalizeState(row.STATE),
      zip: normalizeZip(row.ZIPCODE),
    });
  }

  for (const row of businessRows) {
    const companyName = text(row["Company Name"]);
    const clientName = text(row["Client Name"]);
    if (!companyName && !clientName) continue;
    const key = companyKey(companyName) || norm(clientName);
    putDraft(businesses, {
      key,
      category: "BUSINESS",
      name: clientName || companyName,
      companyName: companyName || clientName,
      email: firstEmail(row.EMAIL),
      phone: text(row.TELEPHONE),
      ssnein: text(row.SSNEIN),
      city: text(row.CITY),
      state: normalizeState(row.STATE),
      zip: normalizeZip(row.ZIPCODE),
    });
  }

  const individualNameSet = new Set(individuals.keys());
  const businessesByLookup = new Map<string, Draft>();
  for (const draft of businesses.values()) {
    businessesByLookup.set(draft.key, draft);
    businessesByLookup.set(norm(draft.companyName), draft);
    businessesByLookup.set(companyKey(draft.companyName), draft);
  }
  const businessNameSet = new Set(businessesByLookup.keys());

  const dizaOnly = new Map<string, Draft>();

  for (const row of dizaRows) {
    const name = text(row.CLIENTNAME);
    if (!name) continue;
    const key = norm(name);
    const co = companyKey(name);
    const fragment = {
      name,
      companyName: "",
      email: firstEmail(row.EMAIL),
      phone: text(row.TELEPHONE),
      ssnein: text(row.SSNEIN),
      city: text(row.CITY),
      state: normalizeState(row.STATE),
      zip: normalizeZip(row.ZIPCODE),
    };

    const indHit = individuals.get(key);
    if (indHit) {
      individuals.set(key, mergeDraft(indHit, fragment));
    }

    const bizHit =
      businessesByLookup.get(co) ||
      businessesByLookup.get(key) ||
      businessesByLookup.get(companyKey(name));
    if (bizHit) {
      const merged = mergeDraft(bizHit, {
        ...fragment,
        companyName: bizHit.companyName,
      });
      businesses.set(bizHit.key, merged);
      businessesByLookup.set(bizHit.key, merged);
      businessesByLookup.set(norm(merged.companyName), merged);
      businessesByLookup.set(companyKey(merged.companyName), merged);
    }

    if (
      !indHit &&
      !bizHit &&
      !individualNameSet.has(key) &&
      !businessNameSet.has(key) &&
      !businessNameSet.has(co)
    ) {
      putDraft(dizaOnly, {
        key,
        category: "DIZA",
        name,
        companyName: name,
        email: fragment.email,
        phone: fragment.phone,
        ssnein: fragment.ssnein,
        city: fragment.city,
        state: fragment.state,
        zip: fragment.zip,
      });
    }
  }

  const personHints = new Map<string, ContactHint>();
  const companyHints = new Map<string, ContactHint>();

  for (const row of taxdomeRows) {
    const hint: ContactHint = {
      name: text(row["Contact Name"]) || `${text(row["First Name"])} ${text(row["Last Name"])}`.trim(),
      company: text(row["Company Name"]),
      email: firstEmail(row.Email),
      phone: text(row["Phone Numbers"]),
    };
    for (const key of nameKeys(hint.name)) addHint(personHints, key, hint);
    addHint(companyHints, companyKey(hint.company), hint);
    addHint(companyHints, norm(hint.company), hint);
  }

  for (const row of sheet1Rows) {
    const hint: ContactHint = {
      name: text(row["Client Name"]),
      company: text(row["Business Name"]),
      email: firstEmail(row.Email),
      phone: text(row["Ph #"]),
    };
    for (const key of nameKeys(hint.name)) addHint(personHints, key, hint);
    addHint(companyHints, companyKey(hint.company), hint);
    addHint(companyHints, norm(hint.company), hint);
  }

  let enriched = 0;
  function enrich(draft: Draft) {
    const before = `${draft.email}|${draft.phone}|${draft.companyName}`;
    const hinted = applyHint(
      applyHint(draft, findHint(personHints, nameKeys(draft.name))),
      findHint(companyHints, [
        companyKey(draft.companyName),
        norm(draft.companyName),
        companyKey(draft.name),
        norm(draft.name),
      ]),
    );
    const after = `${hinted.email}|${hinted.phone}|${hinted.companyName}`;
    if (after !== before) enriched += 1;
    return hinted;
  }

  const drafts = [
    ...[...individuals.values()].map(enrich),
    ...[...businesses.values()].map(enrich),
    ...[...dizaOnly.values()].map(enrich),
  ];

  const prisma = new PrismaClient();
  const created = { INDIVIDUAL: 0, BUSINESS: 0, DIZA: 0 };
  const updated = { INDIVIDUAL: 0, BUSINESS: 0, DIZA: 0 };
  const importedKeys = new Set<string>();

  try {
    const existing = await prisma.client.findMany({
      select: {
        id: true,
        name: true,
        companyName: true,
        category: true,
        email: true,
        phone: true,
        extraFields: true,
        addressCity: true,
        addressState: true,
        addressZip: true,
        feinNumber: true,
        confidentialDataEncrypted: true,
        enabledServices: true,
      },
    });

    const existingByKey = new Map<string, (typeof existing)[number]>();
    for (const client of existing) {
      existingByKey.set(`${client.category}:${norm(client.name)}`, client);
      if (client.companyName) {
        existingByKey.set(
          `${client.category}:co:${companyKey(client.companyName)}`,
          client,
        );
        existingByKey.set(
          `${client.category}:co:${norm(client.companyName)}`,
          client,
        );
      }
    }

    for (const draft of drafts) {
      const extras: string[] = [];
      const zip = normalizeZip(draft.zip);
      const state = normalizeState(draft.state);
      const city = draft.city;
      const hasAddress = Boolean(city || (isUsStateCode(state) && zip));
      if (hasAddress) extras.push("address");
      if (draft.ssnein) extras.push("fein");

      const email = looksLikeEmail(draft.email) ? draft.email : null;
      const phone = draft.phone || null;
      const companyName = draft.companyName;

      const data = {
        name: draft.name,
        companyName,
        email,
        phone,
        status: ClientStatus.ACTIVE,
        category: draft.category as ClientCategory,
        extraFields: extras,
        addressStreet: "",
        addressUnit: "",
        addressCity: city,
        addressState: isUsStateCode(state) ? state : "",
        addressZip: isUsZipCode(zip) || zip.length > 0 ? zip : "",
        feinNumber: draft.ssnein,
        confidentialDataEncrypted: draft.ssnein
          ? encryptClientConfidentialData(draft.ssnein)
          : null,
      };

      const match =
        existingByKey.get(`${draft.category}:${norm(draft.name)}`) ||
        existingByKey.get(`${draft.category}:co:${draft.key}`) ||
        existingByKey.get(`${draft.category}:co:${companyKey(draft.companyName)}`) ||
        existingByKey.get(`${draft.category}:co:${norm(draft.companyName)}`);

      if (match) {
        const extraFields = [
          ...new Set([...(match.extraFields ?? []), ...extras]),
        ];
        await prisma.client.update({
          where: { id: match.id },
          data: {
            ...data,
            email: data.email ?? match.email,
            phone: data.phone ?? match.phone,
            extraFields,
            addressCity: data.addressCity || match.addressCity,
            addressState: data.addressState || match.addressState,
            addressZip: data.addressZip || match.addressZip,
            feinNumber: data.feinNumber || match.feinNumber,
            confidentialDataEncrypted:
              data.confidentialDataEncrypted ??
              match.confidentialDataEncrypted,
            enabledServices: match.enabledServices,
          },
        });
        updated[draft.category] += 1;
        importedKeys.add(match.id);
      } else {
        const createdClient = await prisma.client.create({
          data: {
            ...data,
            enabledServices: [],
          },
        });
        created[draft.category] += 1;
        importedKeys.add(createdClient.id);
      }
    }

    const demoLeftovers = existing.filter(
      (client) =>
        SEED_DEMO_NAMES.has(norm(client.name)) && !importedKeys.has(client.id),
    );
    if (demoLeftovers.length > 0) {
      await prisma.client.deleteMany({
        where: { id: { in: demoLeftovers.map((client) => client.id) } },
      });
    }

    const counts = await prisma.client.groupBy({
      by: ["category"],
      _count: { _all: true },
    });

    console.log(
      JSON.stringify(
        {
          excel: excelPath,
          drafts: {
            INDIVIDUAL: individuals.size,
            BUSINESS: businesses.size,
            DIZA: dizaOnly.size,
            total: drafts.length,
          },
          created,
          updated,
          enrichedFromTaxdomeOrSheet1: enriched,
          removedSeedDemos: demoLeftovers.map((client) => client.name),
          databaseTotals: Object.fromEntries(
            counts.map((row) => [row.category, row._count._all]),
          ),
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
