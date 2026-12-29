import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

const DEV_CLEAR_PIN = "2026";

function pinDigest(value: string) {
  return createHash("sha256").update(value).digest();
}

export function getClearDataPin() {
  const fromEnv = process.env.CLEAR_DATA_PIN?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") return "";
  return DEV_CLEAR_PIN;
}

export function isValidClearPin(pin: unknown): pin is string {
  if (typeof pin !== "string" || pin.trim().length === 0) return false;
  const expected = getClearDataPin();
  try {
    return timingSafeEqual(pinDigest(pin.trim()), pinDigest(expected));
  } catch {
    return false;
  }
}

export function invalidClearPinResponse(pin: unknown) {
  if (isValidClearPin(pin)) return null;
  return NextResponse.json({ error: "Incorrect PIN" }, { status: 403 });
}

export async function readJsonBody(
  request: Request,
): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}
