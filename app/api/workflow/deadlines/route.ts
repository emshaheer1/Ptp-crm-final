import { auth } from "@/lib/auth";
import { getFirmDeadlines } from "@/lib/firm-deadlines";
import { canViewDeadlines } from "@/lib/permissions";
import { parseDeadlineYear } from "@/lib/workflow-years";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewDeadlines(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const year = parseDeadlineYear(searchParams.get("year"));
  if (!year) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const items = await getFirmDeadlines(year);
  return NextResponse.json(items, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
