import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { hashPassword, passwordSchema } from "@/lib/password-policy";
import { prisma } from "@/lib/prisma";
import { canManageUsers } from "@/lib/permissions";
import { normalizeUsername, usernameSchema } from "@/lib/username";
import { ActivityAction, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const userSelect = {
  id: true,
  username: true,
  firstName: true,
  role: true,
  createdAt: true,
} as const;

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

function firstZodError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid request";
}

export async function GET() {
  const session = await auth();
  if (!session?.user || !canManageUsers(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const users = await prisma.user.findMany({
    select: userSelect,
    orderBy: [{ role: "asc" }, { firstName: "asc" }],
  });

  return NextResponse.json(users, { headers: NO_STORE });
}

const createUserSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  firstName: z.string().optional(),
  role: z.nativeEnum(Role),
});

const patchUserSchema = z.object({
  id: z.string(),
  username: usernameSchema.optional(),
  password: passwordSchema.optional(),
  firstName: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageUsers(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse({
    ...body,
    username: normalizeUsername(String(body.username ?? "")),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: firstZodError(parsed.error) },
      { status: 400, headers: NO_STORE },
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({
    data: {
      username: parsed.data.username,
      passwordHash,
      firstName: parsed.data.firstName?.trim() || parsed.data.username,
      role: parsed.data.role,
    },
    select: userSelect,
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.USERS,
    description: `Created user ${user.username} (${user.role})`,
    entityId: user.id,
    entityLabel: user.username,
    entityPath: activityPaths.users(),
  });

  return NextResponse.json(user, { status: 201, headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageUsers(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const body = await request.json();
  const parsed = patchUserSchema.safeParse({
    ...body,
    username: body.username ? normalizeUsername(String(body.username)) : undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: firstZodError(parsed.error) },
      { status: 400, headers: NO_STORE },
    );
  }

  const data: {
    username?: string;
    firstName?: string;
    role?: Role;
    passwordHash?: string;
  } = {};

  if (parsed.data.username) data.username = parsed.data.username;
  if (parsed.data.firstName) data.firstName = parsed.data.firstName;
  if (parsed.data.role) data.role = parsed.data.role;
  if (parsed.data.password) {
    data.passwordHash = await hashPassword(parsed.data.password);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "No changes provided" },
      { status: 400, headers: NO_STORE },
    );
  }

  const user = await prisma.user.update({
    where: { id: parsed.data.id },
    data,
    select: userSelect,
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.USERS,
    description: `Updated user ${user.username} (${user.role})`,
    entityId: user.id,
    entityLabel: user.username,
    entityPath: activityPaths.users(),
  });

  return NextResponse.json(user, { headers: NO_STORE });
}
