import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const PAYLOAD_VERSION = "v1";
const DEV_CONFIDENTIAL_PIN = "1780";

function getConfidentialPin() {
  const fromEnv = process.env.CONFIDENTIAL_DATA_PIN?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") return "";
  return DEV_CONFIDENTIAL_PIN;
}

function confidentialSecrets() {
  const secrets: string[] = [];
  for (const value of [
    process.env.CONFIDENTIAL_DATA_SECRET,
    process.env.AUTH_SECRET,
  ]) {
    const secret = value?.trim() ?? "";
    if (secret && !secrets.includes(secret)) secrets.push(secret);
  }
  if (secrets.length === 0) {
    throw new Error("AUTH_SECRET is required for confidential client data.");
  }
  return secrets;
}

function keyFromSecret(secret: string) {
  return createHash("sha256")
    .update(`client-confidential:${secret}`)
    .digest();
}

function decryptWithSecret(
  ivEncoded: string,
  tagEncoded: string,
  ciphertextEncoded: string,
  secret: string,
) {
  const decipher = createDecipheriv(
    ALGORITHM,
    keyFromSecret(secret),
    Buffer.from(ivEncoded, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextEncoded, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function encryptClientConfidentialData(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, keyFromSecret(confidentialSecrets()[0]), iv);
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptClientConfidentialData(payload: string | null) {
  if (!payload) return "";

  const [version, ivEncoded, tagEncoded, ciphertextEncoded] =
    payload.split(".");
  if (
    version !== PAYLOAD_VERSION ||
    !ivEncoded ||
    !tagEncoded ||
    ciphertextEncoded === undefined
  ) {
    throw new Error("Invalid confidential data payload.");
  }

  let lastError: unknown;
  for (const secret of confidentialSecrets()) {
    try {
      return decryptWithSecret(
        ivEncoded,
        tagEncoded,
        ciphertextEncoded,
        secret,
      );
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Unable to decrypt confidential data.");
}

export function isValidConfidentialPin(pin: string) {
  const expected = getConfidentialPin();
  if (!expected || typeof pin !== "string" || pin.length === 0) return false;
  const submitted = Buffer.from(pin);
  const target = Buffer.from(expected);
  return (
    submitted.length === target.length && timingSafeEqual(submitted, target)
  );
}
