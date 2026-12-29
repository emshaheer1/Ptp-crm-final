import { NextResponse } from "next/server";

export function belongsToClient(
  recordClientId: string | null | undefined,
  urlClientId: string,
) {
  return Boolean(recordClientId && recordClientId === urlClientId);
}

export function notFoundForScope() {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
