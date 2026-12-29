import { auth } from "@/lib/auth";
import { isValidClearPin } from "@/lib/clear-pin";
import { canClearLists } from "@/lib/permissions";
import {
  clearRateLimit,
  peekRateLimit,
  PIN_RATE_LIMIT,
  recordRateLimitFailure,
} from "@/lib/rate-limit";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canClearLists(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const limitKey = `clear-pin:${session.user.id}`;
  const locked = peekRateLimit(limitKey, PIN_RATE_LIMIT);
  if (!locked.ok) {
    return NextResponse.json(
      { error: "Too many incorrect attempts. Try again in a minute." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const pin = typeof body.pin === "string" ? body.pin : "";

  if (!isValidClearPin(pin)) {
    recordRateLimitFailure(limitKey, PIN_RATE_LIMIT);
    return NextResponse.json({ error: "Incorrect PIN" }, { status: 403 });
  }

  clearRateLimit(limitKey);
  return NextResponse.json({ success: true });
}
