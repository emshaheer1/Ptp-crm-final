import { auth } from "@/lib/auth";
import { getBootstrapData } from "@/lib/bootstrap-data";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await getBootstrapData(session.user);

  return NextResponse.json(data, { headers: jsonCacheHeaders() });
}
