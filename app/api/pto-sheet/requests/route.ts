import { auth } from "@/lib/auth";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import { prisma } from "@/lib/prisma";
import { canManagePtoRequests } from "@/lib/permissions";
import { parsePtoYear, ptoApproverNameForUser } from "@/lib/pto-sheet";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePtoRequests(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const approverName = ptoApproverNameForUser(session.user);
  if (!approverName) {
    return NextResponse.json({ requests: [] });
  }

  const url = new URL(request.url);
  const year = parsePtoYear(url.searchParams.get("year"));
  const status = url.searchParams.get("status");

  const requests = await prisma.ptoRequest.findMany({
    where: {
      approverName,
      ...(year !== null ? { year } : {}),
      ...(status === "PENDING" || status === "APPROVED" || status === "DENIED"
        ? { status }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ requests });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePtoRequests(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const approverName = ptoApproverNameForUser(session.user);
  if (!approverName) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const year = parsePtoYear(url.searchParams.get("year"));
  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  await prisma.ptoRequest.deleteMany({
    where: {
      approverName,
      ...(year !== null ? { year } : {}),
    },
  });

  return NextResponse.json({ success: true });
}