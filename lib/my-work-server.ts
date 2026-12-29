import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import { resolveSessionUserId } from "@/lib/session-user";

type Authed = {
  error?: undefined;
  session: Session;
  userId: string;
};

type Unauthed = {
  error: NextResponse;
  session?: undefined;
  userId?: undefined;
};

export async function requireMyWorkUser(): Promise<Authed | Unauthed> {
  const session = await auth();
  if (!session?.user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return { error: NextResponse.json({ error: "User not found" }, { status: 404 }) };
  }

  return { session, userId };
}

export function startOfDay(date = new Date()) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function endOfDay(date = new Date()) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function startOfWeek(date = new Date()) {
  const next = startOfDay(date);
  const day = next.getDay();
  next.setDate(next.getDate() - day);
  return next;
}

export function startOfMonth(date = new Date()) {
  const next = startOfDay(date);
  next.setDate(1);
  return next;
}

export function parseOptionalDate(value: string | null | undefined) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year!, month! - 1, day!, 12, 0, 0, 0);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
