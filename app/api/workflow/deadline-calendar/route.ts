import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import {
  enrichCalendarDeadline,
  isDeadlineCalendarCategory,
  mergeDeadlineCalendarItems,
  type CalendarDeadlineRecord,
} from "@/lib/deadline-calendar";
import { parseIsoDate } from "@/lib/holidays";
import { canViewDeadlines } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isDeadlineYear, parseDeadlineYear } from "@/lib/workflow-years";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const writeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  date: z.string().refine((value) => parseIsoDate(value) !== null, {
    message: "Enter a valid date",
  }),
  category: z.string().refine(isDeadlineCalendarCategory, {
    message: "Choose a deadline type",
  }),
});

function uniqueConflictMessage() {
  return "A deadline with this name and date already exists.";
}

function newCalendarDeadlineId() {
  return `cld_${crypto.randomUUID().replace(/-/g, "")}`;
}

function isUniqueConflict(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("CalendarDeadline_year_date_name_key") || message.includes("unique");
}

async function listCalendarDeadlines(year: number) {
  return prisma.$queryRaw<CalendarDeadlineRecord[]>`
    SELECT id, year, name, date, category
    FROM "CalendarDeadline"
    WHERE year = ${year}
    ORDER BY date ASC, name ASC
  `;
}

async function findCalendarDeadline(id: string) {
  const rows = await prisma.$queryRaw<CalendarDeadlineRecord[]>`
    SELECT id, year, name, date, category
    FROM "CalendarDeadline"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewDeadlines(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const year = parseDeadlineYear(url.searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const custom = await listCalendarDeadlines(year);
  return NextResponse.json({
    year,
    items: mergeDeadlineCalendarItems(year, custom),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewDeadlines(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = writeSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a name, date, and type." }, { status: 400 });
  }

  const date = parseIsoDate(parsed.data.date);
  if (!date || !isDeadlineYear(date.year)) {
    return NextResponse.json(
      { error: "Choose a date between 2024 and 2030." },
      { status: 400 },
    );
  }

  const id = newCalendarDeadlineId();
  try {
    await prisma.$executeRaw`
      INSERT INTO "CalendarDeadline" (id, year, name, date, category, "createdAt", "updatedAt")
      VALUES (${id}, ${date.year}, ${parsed.data.name}, ${date.iso}, ${parsed.data.category}, NOW(), NOW())
    `;
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: uniqueConflictMessage() }, { status: 409 });
    }
    throw error;
  }

  const record = {
    id,
    year: date.year,
    name: parsed.data.name,
    date: date.iso,
    category: parsed.data.category,
  };

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.DEADLINE_CALENDAR,
    description: `Added deadline "${record.name}" (${record.date})`,
    entityId: record.id,
    entityLabel: record.name,
    entityPath: activityPaths.deadlineCalendar(),
  });

  return NextResponse.json(enrichCalendarDeadline(record), { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewDeadlines(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = writeSchema
    .partial()
    .extend({ id: z.string().min(1) })
    .safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a name, date, and type." }, { status: 400 });
  }

  const existing = await findCalendarDeadline(parsed.data.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextDateRaw = parsed.data.date ?? existing.date;
  const nextCategory = parsed.data.category ?? existing.category;
  const date = parseIsoDate(nextDateRaw);
  if (!date || !isDeadlineYear(date.year)) {
    return NextResponse.json(
      { error: "Choose a date between 2024 and 2030." },
      { status: 400 },
    );
  }
  if (!isDeadlineCalendarCategory(nextCategory)) {
    return NextResponse.json({ error: "Choose a deadline type" }, { status: 400 });
  }

  try {
    await prisma.$executeRaw`
      UPDATE "CalendarDeadline"
      SET name = ${nextName},
          date = ${date.iso},
          year = ${date.year},
          category = ${nextCategory},
          "updatedAt" = NOW()
      WHERE id = ${existing.id}
    `;
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: uniqueConflictMessage() }, { status: 409 });
    }
    throw error;
  }

  const record = {
    id: existing.id,
    year: date.year,
    name: nextName,
    date: date.iso,
    category: nextCategory,
  };

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.DEADLINE_CALENDAR,
    description: `Updated deadline "${record.name}" (${record.date})`,
    entityId: record.id,
    entityLabel: record.name,
    entityPath: activityPaths.deadlineCalendar(),
  });

  return NextResponse.json(enrichCalendarDeadline(record));
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewDeadlines(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await findCalendarDeadline(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.$executeRaw`
    DELETE FROM "CalendarDeadline" WHERE id = ${id}
  `;

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.DEADLINE_CALENDAR,
    description: `Deleted deadline "${existing.name}" (${existing.date})`,
    entityId: id,
    entityLabel: existing.name,
    entityPath: activityPaths.deadlineCalendar(),
  });

  return NextResponse.json({ success: true });
}
