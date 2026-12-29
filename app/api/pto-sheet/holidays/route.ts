import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import {
  defaultHolidaysForYear,
  enrichHoliday,
  isHolidayYear,
  parseHolidayYear,
  parseIsoDate,
  sortOrderFromDate,
} from "@/lib/holidays";
import { canEditHolidayCalendar } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ActivityAction, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const holidayWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  date: z.string().refine((value) => parseIsoDate(value) !== null, {
    message: "Enter a valid date",
  }),
});

function uniqueConflictMessage() {
  return "A holiday with this name and date already exists.";
}

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function ensureYearSeeded(year: number) {
  const count = await prisma.holiday.count({ where: { year } });
  if (count > 0) return;

  await prisma.holiday.createMany({
    data: defaultHolidaysForYear(year),
    skipDuplicates: true,
  });
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const year = parseHolidayYear(url.searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  await ensureYearSeeded(year);

  const holidays = await prisma.holiday.findMany({
    where: { year },
    orderBy: [{ date: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({
    year,
    holidays: holidays.map((holiday) => enrichHoliday(holiday)),
    canEdit: canEditHolidayCalendar(session.user.role),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditHolidayCalendar(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = holidayWriteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const date = parseIsoDate(parsed.data.date);
  if (!date || !isHolidayYear(date.year)) {
    return NextResponse.json(
      { error: "Choose a date between 2026 and 2030." },
      { status: 400 },
    );
  }

  try {
    const holiday = await prisma.holiday.create({
      data: {
        year: date.year,
        name: parsed.data.name,
        date: date.iso,
        sortOrder: sortOrderFromDate(date.iso),
      },
    });

    await logActivity(session.user, {
      action: ActivityAction.CREATE,
      module: ACTIVITY_MODULES.HOLIDAY_CALENDAR,
      description: `Added holiday "${holiday.name}" (${holiday.date})`,
      entityId: holiday.id,
      entityLabel: holiday.name,
      entityPath: activityPaths.holidayCalendar(),
    });

    return NextResponse.json(enrichHoliday(holiday), { status: 201 });
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: uniqueConflictMessage() }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditHolidayCalendar(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = holidayWriteSchema
    .partial()
    .extend({ id: z.string().min(1) })
    .safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.holiday.findUnique({ where: { id: parsed.data.id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextDateRaw = parsed.data.date ?? existing.date;
  const date = parseIsoDate(nextDateRaw);
  if (!date || !isHolidayYear(date.year)) {
    return NextResponse.json(
      { error: "Choose a date between 2026 and 2030." },
      { status: 400 },
    );
  }

  try {
    const holiday = await prisma.holiday.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        date: date.iso,
        year: date.year,
        sortOrder: sortOrderFromDate(date.iso),
      },
    });

    await logActivity(session.user, {
      action: ActivityAction.UPDATE,
      module: ACTIVITY_MODULES.HOLIDAY_CALENDAR,
      description: `Updated holiday "${holiday.name}" (${holiday.date})`,
      entityId: holiday.id,
      entityLabel: holiday.name,
      entityPath: activityPaths.holidayCalendar(),
    });

    return NextResponse.json(enrichHoliday(holiday));
  } catch (error) {
    if (isUniqueConflict(error)) {
      return NextResponse.json({ error: uniqueConflictMessage() }, { status: 409 });
    }
    throw error;
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditHolidayCalendar(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.holiday.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.holiday.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.HOLIDAY_CALENDAR,
    description: `Deleted holiday "${existing.name}" (${existing.date})`,
    entityId: id,
    entityLabel: existing.name,
    entityPath: activityPaths.holidayCalendar(),
  });

  return NextResponse.json({ success: true });
}
