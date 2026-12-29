import { getTasksPageData } from "@/lib/page-data";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { NextResponse } from "next/server";
export async function GET() {
  const data = await getTasksPageData();
  if (!data) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    {
      tasks: data.tasks.map((task) => ({
        ...task,
        dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      })),
      employees: data.employees,
      clients: data.clients,
      canAssign: data.canAssign,
      role: data.role,
      currentUserId: data.currentUserId,
    },
    { headers: jsonCacheHeaders() }
  );
}