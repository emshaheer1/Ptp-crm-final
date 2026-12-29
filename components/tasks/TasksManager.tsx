"use client";

import { FormEvent, useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Role, TaskStatus } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import {
  parseTaskView,
  TASK_VIEW_LABELS,
  visibleTaskViews,
  type TaskView,
} from "@/lib/task-views";
import { useConfirm } from "@/components/ui/confirm-provider";
import { formatDate } from "@/lib/utils";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { TableLoadingRows } from "@/components/ui/loading";
import { StatusCell } from "@/components/ui/status-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { invalidateDeadlinePageCache, invalidatePageCache } from "@/lib/page-cache";

export type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueDate: string | null;
  assignee: { id: string; firstName: string; username: string };
  createdBy: { firstName: string };
  client: { id: string; name: string } | null;
};

type User = { id: string; firstName: string; username: string; role: Role };
type Client = { id: string; name: string };

const TASK_STATUS_OPTIONS = [TaskStatus.PENDING, TaskStatus.COMPLETED] as const;

function taskStatusBadge(status: TaskStatus) {
  return (
    <StatusCell
      value={status === TaskStatus.COMPLETED ? "Completed" : "Pending"}
    />
  );
}

type TasksBootstrap = {
  tasks: TaskItem[];
  employees: User[];
  clients: Client[];
  canAssign: boolean;
  role: Role;
  currentUserId: string;
};

function TasksManagerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const view = parseTaskView(searchParams.get("view"));

  const { data: bootstrap, loading } = useCachedFetch<TasksBootstrap>({
    cacheKey: "tasks:page",
    url: "/api/tasks/page-data",
  });

  const canAssign = bootstrap?.canAssign ?? false;
  const employees = bootstrap?.employees ?? [];
  const clients = bootstrap?.clients ?? [];
  const currentUserId = bootstrap?.currentUserId ?? "";
  const isAdminOrManager =
    bootstrap?.role === Role.ADMIN || bootstrap?.role === Role.MANAGER;

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [form, setForm] = useState({
    title: "",
    description: "",
    assigneeId: "",
    clientId: "",
    dueDate: "",
  });

  useEffect(() => {
    if (bootstrap?.tasks) setTasks(bootstrap.tasks);
  }, [bootstrap?.tasks]);

  async function load() {
    const res = await fetch("/api/tasks");
    if (res.ok) setTasks(await res.json());
  }

  useEffect(() => {
    // Wait until permissions load — canAssign is false while bootstrap is undefined,
    // which was incorrectly kicking admins off the Assign Task view.
    if (loading) return;
    if (view === "assign" && !canAssign) {
      notifyNavigationStart("/tasks?view=all");
      router.replace("/tasks?view=all");
    }
    if (view === "mine" && !isAdminOrManager) {
      notifyNavigationStart("/tasks?view=all");
      router.replace("/tasks?view=all");
    }
  }, [view, canAssign, isAdminOrManager, loading, router]);

  const filteredTasks = useMemo(() => {
    let result: TaskItem[];
    switch (view) {
      case "completed":
        result = tasks.filter((t) => t.status === TaskStatus.COMPLETED);
        break;
      case "pending":
        result = tasks.filter((t) => t.status === TaskStatus.PENDING);
        break;
      case "mine":
        result = currentUserId
          ? tasks.filter((t) => t.assignee.id === currentUserId)
          : [];
        break;
      case "assign":
      case "all":
      default:
        result = tasks;
    }

    const rows = result.filter((task) =>
      matchesTableSearch(search, [
        task.title,
        task.description,
        task.assignee.firstName,
        task.assignee.username,
        task.createdBy.firstName,
        task.client?.name,
        formatDate(task.dueDate),
        task.dueDate,
        task.status,
        task.status === TaskStatus.COMPLETED ? "Completed" : "Pending",
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (task) => rowTime(task.dueDate));
  }, [tasks, view, search, currentUserId, tableOrder]);

  const showAssignee = canAssign && view !== "mine";
  const showAssignedBy = view === "mine";
  const showAction = isAdminOrManager ? view === "mine" : view !== "assign";
  const columnCount =
    4 + (showAssignee ? 1 : 0) + (showAssignedBy ? 1 : 0) + (showAction ? 1 : 0);

  const pdfColumns = [
    { header: "Task", cell: (t: TaskItem) => t.title },
    ...(showAssignee
      ? [{ header: "Assignee", cell: (t: TaskItem) => t.assignee.firstName }]
      : []),
    ...(showAssignedBy
      ? [{ header: "Assigned by", cell: (t: TaskItem) => t.createdBy.firstName }]
      : []),
    { header: "Client", cell: (t: TaskItem) => t.client?.name ?? "—" },
    { header: "Due", cell: (t: TaskItem) => formatDate(t.dueDate) },
    {
      header: "Status",
      cell: (t: TaskItem) => (t.status === TaskStatus.COMPLETED ? "Completed" : "Pending"),
    },
  ];

  const taskViewOptions = visibleTaskViews({
    canAssign,
    canViewMyTask: isAdminOrManager,
  });

  function setView(next: TaskView) {
    const href = `/tasks?view=${next}`;
    notifyNavigationStart(href);
    router.push(href);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const ok = await confirm({ action: "create", title: "Assign task?" });
    if (!ok) return;

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        clientId: form.clientId || undefined,
      }),
    });
    if (res.ok) {
      setForm({ title: "", description: "", assigneeId: "", clientId: "", dueDate: "" });
      invalidateDeadlinePageCache();
      await load();
      setView("all");
    }
  }

  async function updateStatus(id: string, status: TaskStatus) {
    const ok = await confirm({ action: "update" });
    if (!ok) return;

    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    invalidateDeadlinePageCache();
    load();
  }

  async function clearAllTasks() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear all assigned tasks?",
      description:
        "Enter the PIN to permanently remove every assigned task. This cannot be undone.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/tasks", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) {
      setTasks([]);
      invalidatePageCache("tasks:");
      invalidateDeadlinePageCache();
    }
  }

  const showAssignForm = canAssign && view === "assign";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">{TASK_VIEW_LABELS[view]}</h1>
          <p className="page-subtitle">
            {view === "mine"
              ? "Tasks assigned to you"
              : isAdminOrManager
                ? "Assign tasks and view the team task report"
                : canAssign
                  ? "Assign and track tasks across your team"
                  : "Your assigned tasks"}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
          {view === "all" && isAdminOrManager && (
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void clearAllTasks()}
              disabled={tasks.length === 0}
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </Button>
          )}
          <div className="w-full max-w-xs">
            <Select value={view} onValueChange={(v) => setView(v as TaskView)}>
              <SelectTrigger className="bg-white">
                <SelectValue placeholder="Select task view" />
              </SelectTrigger>
              <SelectContent>
                {taskViewOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {showAssignForm && (
        <Card>
          <CardHeader>
            <CardTitle>Assign New Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label>Title</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Assign To</Label>
                <Select
                  value={form.assigneeId}
                  onValueChange={(v) => setForm({ ...form, assigneeId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select person" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstName} ({emp.username}) · {emp.role.charAt(0) + emp.role.slice(1).toLowerCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Client (optional)</Label>
                <Select
                  value={form.clientId}
                  onValueChange={(v) => setForm({ ...form, clientId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <Button type="submit">Assign Task</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {view !== "assign" && (
        <Card>
          <CardContent className="p-5 sm:p-6">
            <TableToolbar
              title={TASK_VIEW_LABELS[view]}
              pdfColumns={pdfColumns}
              pdfRows={filteredTasks}
              searchValue={search}
              onSearchChange={setSearch}
              extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
            />
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/90 hover:bg-slate-50/90">
                  <TableHead>Task</TableHead>
                  {showAssignee && <TableHead>Assignee</TableHead>}
                  {showAssignedBy && <TableHead>Assigned by</TableHead>}
                  <TableHead>Client</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                  {showAction && <TableHead>Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableLoadingRows
                    colSpan={columnCount}
                    rows={5}
                  />
                ) : (
                  filteredTasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <p className="font-medium">{task.title}</p>
                      {task.description && (
                        <p className="text-xs text-muted-foreground">{task.description}</p>
                      )}
                    </TableCell>
                    {showAssignee && (
                      <TableCell>{task.assignee.firstName}</TableCell>
                    )}
                    {showAssignedBy && (
                      <TableCell>{task.createdBy.firstName}</TableCell>
                    )}
                    <TableCell className={tableNameClassName}>{task.client?.name ?? "—"}</TableCell>
                    <TableCell>{formatDate(task.dueDate)}</TableCell>
                    <TableCell>{taskStatusBadge(task.status)}</TableCell>
                    {showAction && (
                      <TableCell>
                        <Select
                          value={task.status}
                          onValueChange={(v) => updateStatus(task.id, v as TaskStatus)}
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_STATUS_OPTIONS.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s === TaskStatus.COMPLETED ? "Completed" : "Pending"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    )}
                  </TableRow>
                  ))
                )}
                {!loading && filteredTasks.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={columnCount}
                      className="text-center text-muted-foreground"
                    >
                      {view === "mine" &&
                      tasks.every((t) => t.assignee.id !== currentUserId)
                        ? "No tasks assigned to you."
                        : tasks.length === 0
                          ? "No tasks found."
                          : "No tasks match your search."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function TasksManager() {
  return (
    <Suspense>
      <TasksManagerContent />
    </Suspense>
  );
}
