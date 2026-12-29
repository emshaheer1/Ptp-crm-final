import { ACTIVITY_MODULES, logActivity, type ActivityUser } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import {
  decryptClientConfidentialData,
  encryptClientConfidentialData,
  isValidConfidentialPin,
} from "@/lib/client-confidential";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const pinSchema = z.object({
  pin: z.string().max(32),
  operation: z.enum(["view", "update"]).optional().default("view"),
});

const updateSchema = z.object({
  pin: z.string().max(32),
  confidentialData: z.string().max(20_000),
});

const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;
const LOCK_DURATION_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

type AttemptState = {
  failedAt: number[];
  lockedUntil?: number;
};

const globalForAttempts = globalThis as unknown as {
  confidentialPinAttempts?: Map<string, AttemptState>;
  confidentialEditUnlocks?: Map<string, number>;
};

const attempts =
  globalForAttempts.confidentialPinAttempts ?? new Map<string, AttemptState>();
globalForAttempts.confidentialPinAttempts = attempts;
const editUnlocks =
  globalForAttempts.confidentialEditUnlocks ?? new Map<string, number>();
globalForAttempts.confidentialEditUnlocks = editUnlocks;

function attemptKey(userId: string, clientId: string) {
  return `${userId}:${clientId}`;
}

function getAttemptState(key: string) {
  const now = Date.now();
  const current = attempts.get(key) ?? { failedAt: [] };
  current.failedAt = current.failedAt.filter(
    (attemptedAt) => now - attemptedAt < ATTEMPT_WINDOW_MS,
  );
  if (current.lockedUntil && current.lockedUntil <= now) {
    current.lockedUntil = undefined;
    current.failedAt = [];
  }
  attempts.set(key, current);
  return current;
}

function recordFailedAttempt(key: string) {
  const state = getAttemptState(key);
  state.failedAt.push(Date.now());
  if (state.failedAt.length >= MAX_FAILED_ATTEMPTS) {
    state.lockedUntil = Date.now() + LOCK_DURATION_MS;
  }
  attempts.set(key, state);
}

function clearAttempts(key: string) {
  attempts.delete(key);
}

function rememberEditUnlock(key: string) {
  editUnlocks.set(key, Date.now());
}

function consumeRecentEditUnlock(key: string) {
  const unlockedAt = editUnlocks.get(key);
  editUnlocks.delete(key);
  return Boolean(unlockedAt && Date.now() - unlockedAt < 15 * 60 * 1000);
}

async function logPinAttempt({
  sessionUser,
  clientId,
  clientName,
  operation,
  result,
}: {
  sessionUser: ActivityUser;
  clientId: string;
  clientName: string;
  operation: "view" | "update";
  result: "successful" | "failed" | "rate limited" | "forbidden";
}) {
  await logActivity(sessionUser, {
    action: ActivityAction.SEEN,
    module: ACTIVITY_MODULES.CLIENT_CONFIDENTIAL,
    description: `Confidential data ${operation} PIN attempt for "${clientName}": ${result}`,
    entityId: clientId,
    entityLabel: clientName,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });
}

async function getClient(clientId: string) {
  return prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true,
      name: true,
      confidentialDataEncrypted: true,
    },
  });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { clientId } = await params;
  const client = await getClient(clientId);
  if (!client) {
    return NextResponse.json(
      { error: "Client not found" },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = pinSchema.safeParse(await request.json());
  const operation = parsed.success ? parsed.data.operation : "view";
  const key = attemptKey(session.user.id, clientId);
  const state = getAttemptState(key);

  if (state.lockedUntil && state.lockedUntil > Date.now()) {
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation,
      result: "rate limited",
    });
    return NextResponse.json(
      { error: "Too many incorrect attempts. Try again in one minute." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  if (!parsed.success || !isValidConfidentialPin(parsed.data.pin)) {
    recordFailedAttempt(key);
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation,
      result: "failed",
    });
    return NextResponse.json(
      { error: "Incorrect PIN." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  clearAttempts(key);
  if (operation === "update") rememberEditUnlock(key);

  try {
    const confidentialData = decryptClientConfidentialData(
      client.confidentialDataEncrypted,
    );
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation,
      result: "successful",
    });
    return NextResponse.json(
      { confidentialData },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("Failed to decrypt confidential client data:", error);
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation,
      result: "failed",
    });
    return NextResponse.json(
      { error: "Confidential data could not be opened." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { clientId } = await params;
  const client = await getClient(clientId);
  if (!client) {
    return NextResponse.json(
      { error: "Client not found" },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = updateSchema.safeParse(await request.json());
  const key = attemptKey(session.user.id, clientId);
  const state = getAttemptState(key);

  if (state.lockedUntil && state.lockedUntil > Date.now()) {
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation: "update",
      result: "rate limited",
    });
    return NextResponse.json(
      { error: "Too many incorrect attempts. Try again in one minute." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  if (!parsed.success || !isValidConfidentialPin(parsed.data.pin)) {
    recordFailedAttempt(key);
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation: "update",
      result: "failed",
    });
    return NextResponse.json(
      { error: "Incorrect PIN." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  if (!canEditClientData(session.user.role)) {
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation: "update",
      result: "forbidden",
    });
    return NextResponse.json(
      { error: "You do not have permission to change confidential data." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  clearAttempts(key);
  const value = parsed.data.confidentialData;
  await prisma.client.update({
    where: { id: clientId },
    data: {
      confidentialDataEncrypted: value
        ? encryptClientConfidentialData(value)
        : null,
    },
    select: { id: true },
  });

  if (!consumeRecentEditUnlock(key)) {
    await logPinAttempt({
      sessionUser: session.user,
      clientId,
      clientName: client.name,
      operation: "update",
      result: "successful",
    });
  }

  return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
}
