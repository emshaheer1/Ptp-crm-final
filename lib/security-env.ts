const WEAK_AUTH_SECRETS = new Set([
  "",
  "change-this-to-a-random-secret-in-production",
  "replace-with-a-long-random-string",
  "replace-with-a-long-random-string-at-least-32-chars",
]);

const DEFAULT_CLEAR_PIN = "2026";
const DEFAULT_CONFIDENTIAL_PIN = "1780";

export function isProductionRuntime() {
  if (process.env.NODE_ENV !== "production") return false;
  if (process.env.NEXT_PHASE === "phase-production-build") return false;
  if (process.env.NEXT_PHASE === "phase-export") return false;
  return true;
}

export function isWeakAuthSecret(secret: string | undefined) {
  const value = secret?.trim() ?? "";
  return value.length < 32 || WEAK_AUTH_SECRETS.has(value);
}

function isLocalHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

function collectProductionSecretErrors() {
  const errors: string[] = [];

  if (isWeakAuthSecret(process.env.AUTH_SECRET)) {
    errors.push(
      "AUTH_SECRET must be a random string of at least 32 characters. Do not use the example value.",
    );
  }

  const clearPin = process.env.CLEAR_DATA_PIN?.trim() ?? "";
  if (!clearPin || clearPin === DEFAULT_CLEAR_PIN) {
    errors.push("CLEAR_DATA_PIN must be set and must not be the default 2026.");
  }

  const confidentialPin = process.env.CONFIDENTIAL_DATA_PIN?.trim() ?? "";
  if (!confidentialPin || confidentialPin === DEFAULT_CONFIDENTIAL_PIN) {
    errors.push(
      "CONFIDENTIAL_DATA_PIN must be set and must not be the default 1780.",
    );
  }

  const authUrl = (process.env.AUTH_URL || process.env.NEXTAUTH_URL || "").trim();
  if (!authUrl) {
    errors.push("AUTH_URL must be set to the public site URL (https://your-domain.com).");
  } else if (!authUrl.startsWith("https://") && !isLocalHttpUrl(authUrl)) {
    errors.push("AUTH_URL must use https:// on a public host.");
  }

  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (!databaseUrl) {
    errors.push("DATABASE_URL is required.");
  } else if (/:\/\/postgres:postgres@/i.test(databaseUrl)) {
    errors.push(
      "DATABASE_URL still uses the default postgres password. Set a strong database password.",
    );
  }

  return errors;
}

export function warnIfInsecureAuthSecret() {
  if (!isProductionRuntime()) return;
  if (isWeakAuthSecret(process.env.AUTH_SECRET)) {
    console.error(
      "AUTH_SECRET is missing or too weak. Set a long random value before going live.",
    );
  }
}

/** Throws in production runtime if go-live secrets are still defaults. */
export function assertProductionSecrets() {
  if (!isProductionRuntime()) return;
  const errors = collectProductionSecretErrors();
  if (errors.length === 0) return;
  throw new Error(
    `CRM is not configured for a public launch:\n- ${errors.join("\n- ")}`,
  );
}

export function getProductionSecretErrors() {
  return collectProductionSecretErrors();
}
