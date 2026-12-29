/**
 * Runs before `npm start`. Fails if live secrets are still the local defaults.
 * `npm run dev` does not use this script.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEAK_AUTH_SECRETS = new Set([
  "",
  "change-this-to-a-random-secret-in-production",
  "replace-with-a-long-random-string",
]);

try {
  const envPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    ".env",
  );
  const text = readFileSync(envPath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (process.env[key]) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
} catch {
  // Host may inject env without a local .env file.
}

const errors = [];
const secret = process.env.AUTH_SECRET?.trim() ?? "";
if (secret.length < 32 || WEAK_AUTH_SECRETS.has(secret)) {
  errors.push(
    "AUTH_SECRET must be a random string of at least 32 characters.",
  );
}

const clearPin = process.env.CLEAR_DATA_PIN?.trim() ?? "";
if (!clearPin || clearPin === "2026") {
  errors.push("CLEAR_DATA_PIN must be set and must not be 2026.");
}

const confidentialPin = process.env.CONFIDENTIAL_DATA_PIN?.trim() ?? "";
if (!confidentialPin || confidentialPin === "1780") {
  errors.push("CONFIDENTIAL_DATA_PIN must be set and must not be 1780.");
}

const authUrl = (process.env.AUTH_URL || process.env.NEXTAUTH_URL || "").trim();
if (!authUrl) {
  errors.push("AUTH_URL must be the public https URL.");
} else {
  try {
    const url = new URL(authUrl);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !local) {
      errors.push("AUTH_URL must use https:// on a public host.");
    }
  } catch {
    errors.push("AUTH_URL is not a valid URL.");
  }
}

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
if (!databaseUrl) {
  errors.push("DATABASE_URL is required.");
} else if (/:\/\/postgres:postgres@/i.test(databaseUrl)) {
  errors.push("DATABASE_URL still uses the default postgres password.");
}

if (errors.length > 0) {
  console.error("CRM is not configured for a public launch:");
  for (const error of errors) console.error(`- ${error}`);
  console.error(
    "Set these in the server .env, use HTTPS, keep Postgres off the public internet, and give each staff member their own password.",
  );
  process.exit(1);
}
