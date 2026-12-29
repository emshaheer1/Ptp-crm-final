"use client";

import { PersonalTodoPriority, PersonalTodoStatus } from "@prisma/client";
import { format, isBefore, isToday, startOfDay } from "date-fns";
import { Calendar, Check, ListTodo, Pencil, Plus, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DownloadTablePdfButton } from "@/components/ui/table-toolbar";
import { TableSearchBar } from "@/components/ui/table-search";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { invalidatePageCache } from "@/lib/page-cache";
import { MY_WORK_SUMMARY_CACHE_KEY, MY_WORK_TODOS_CACHE_KEY } from "@/lib/my-work";
import { cn } from "@/lib/utils";
import { MyWorkSummary } from "@/components/my-work/MyWorkSummary";
import {
  MyWorkEmptyState,
  MyWorkFilterBar,
  MyWorkFlash,
  MyWorkLoadingList,
  SegmentedControl,
} from "@/components/my-work/my-work-ui";

type Todo = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: PersonalTodoPriority;
  status: PersonalTodoStatus;
  createdAt: string;
  completedAt: string | null;
};

type ViewFilter = "today" | "upcoming" | "completed" | "all";

const PRIORITY_LABEL: Record<PersonalTodoPriority, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

function toDateInput(value: string | null) {
  if (!value) return "";
  return format(new Date(value), "yyyy-MM-dd");
}

function dueLabel(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (isToday(date)) return "Today";
  return format(date, "MMM d, yyyy");
}

export function MyTodoPage() {
  const confirm = useConfirm();
  const { data, loading, refresh } = useCachedFetch<Todo[]>({
    cacheKey: MY_WORK_TODOS_CACHE_KEY,
    url: "/api/my-work/todos",
  });
  const [todos, setTodos] = useState<Todo[]>([]);
  const [view, setView] = useState<ViewFilter>("today");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | PersonalTodoPriority>("ALL");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Todo | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    dueDate: "",
    priority: PersonalTodoPriority.MEDIUM as PersonalTodoPriority,
  });
  const [summaryKey, setSummaryKey] = useState(0);

  useEffect(() => {
    if (data) setTodos(data);
  }, [data]);

  function flash(text: string) {
    setMessage(text);
    setError("");
    window.setTimeout(() => setMessage(""), 2800);
  }

  function invalidate() {
    invalidatePageCache(MY_WORK_TODOS_CACHE_KEY);
    invalidatePageCache(MY_WORK_SUMMARY_CACHE_KEY);
    setSummaryKey((value) => value + 1);
    void refresh();
  }

  const filtered = useMemo(() => {
    const today = startOfDay(new Date());
    const query = search.trim().toLowerCase();
    return todos.filter((todo) => {
      if (priorityFilter !== "ALL" && todo.priority !== priorityFilter) return false;
      if (query && !`${todo.title} ${todo.description ?? ""}`.toLowerCase().includes(query)) {
        return false;
      }
      if (view === "completed") return todo.status === PersonalTodoStatus.COMPLETED;
      if (view === "all") return true;
      if (todo.status === PersonalTodoStatus.COMPLETED) return false;
      if (view === "upcoming") {
        return Boolean(todo.dueDate && startOfDay(new Date(todo.dueDate)) > today);
      }
      if (!todo.dueDate) return true;
      return startOfDay(new Date(todo.dueDate)) <= today;
    });
  }, [todos, view, search, priorityFilter]);

  function openCreate() {
    setEditing(null);
    setForm({
      title: "",
      description: "",
      dueDate: toDateInput(new Date().toISOString()),
      priority: PersonalTodoPriority.MEDIUM,
    });
    setDialogOpen(true);
  }

  function openEdit(todo: Todo) {
    setEditing(todo);
    setForm({
      title: todo.title,
      description: todo.description ?? "",
      dueDate: toDateInput(todo.dueDate),
      priority: todo.priority,
    });
    setDialogOpen(true);
  }

  async function saveTodo(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || null,
        priority: form.priority,
      };
      const res = await fetch(editing ? `/api/my-work/todos/${editing.id}` : "/api/my-work/todos", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof body.error === "string" ? body.error : "Could not save to-do.");
        return;
      }
      setDialogOpen(false);
      flash(editing ? "To-Do updated successfully" : "To-Do added successfully");
      invalidate();
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(todo: Todo) {
    const next =
      todo.status === PersonalTodoStatus.COMPLETED
        ? PersonalTodoStatus.PENDING
        : PersonalTodoStatus.COMPLETED;
    setTodos((current) =>
      current.map((item) =>
        item.id === todo.id
          ? {
              ...item,
              status: next,
              completedAt: next === PersonalTodoStatus.COMPLETED ? new Date().toISOString() : null,
            }
          : item,
      ),
    );
    const res = await fetch(`/api/my-work/todos/${todo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      void refresh();
      return;
    }
    flash(next === PersonalTodoStatus.COMPLETED ? "To-Do completed" : "To-Do marked pending");
    invalidate();
  }

  async function deleteTodo(todo: Todo) {
    const ok = await confirm({
      action: "delete",
      title: "Delete this to-do?",
      description: `"${todo.title}" will be removed.`,
    });
    if (!ok) return;
    const res = await fetch(`/api/my-work/todos/${todo.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not delete to-do.");
      return;
    }
    flash("To-Do deleted");
    invalidate();
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear all to-dos?",
      description:
        "Enter the PIN to permanently remove all of your personal to-dos. This cannot be undone.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/my-work/todos", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) {
      setError("Could not clear to-dos. Check the PIN and try again.");
      return;
    }
    setTodos([]);
    flash("All to-dos cleared");
    invalidate();
  }

  const pdfColumns = useMemo(
    () => [
      { header: "Title", cell: (todo: Todo) => todo.title },
      { header: "Description", cell: (todo: Todo) => todo.description ?? "" },
      { header: "Due date", cell: (todo: Todo) => dueLabel(todo.dueDate) ?? "" },
      { header: "Priority", cell: (todo: Todo) => PRIORITY_LABEL[todo.priority] },
      { header: "Status", cell: (todo: Todo) => (todo.status === "COMPLETED" ? "Completed" : "Pending") },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="My To-Do"
        description="A personal checklist for your own work — separate from assigned CRM tasks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DownloadTablePdfButton
              title="My To-Do"
              pdfColumns={pdfColumns}
              pdfRows={filtered}
            />
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void clearAll()}
              disabled={todos.length === 0}
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </Button>
            <Button onClick={openCreate} className="h-8 gap-1.5 px-3 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add To-Do
            </Button>
          </div>
        }
      />

      <MyWorkSummary refreshKey={summaryKey} />

      <MyWorkFilterBar>
        <SegmentedControl
          value={view}
          onChange={setView}
          options={[
            { value: "today", label: "Today" },
            { value: "upcoming", label: "Upcoming" },
            { value: "completed", label: "Completed" },
            { value: "all", label: "All" },
          ]}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <TableSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search to-dos"
            className="w-full sm:max-w-56"
          />
          <Select
            value={priorityFilter}
            onValueChange={(value) => setPriorityFilter(value as typeof priorityFilter)}
          >
            <SelectTrigger className="h-8 text-[12px] sm:w-36">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All priorities</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </MyWorkFilterBar>

      <MyWorkFlash message={message} error={error} />

      {loading && todos.length === 0 ? (
        <MyWorkLoadingList />
      ) : filtered.length === 0 ? (
        <div className="panel-card">
          <MyWorkEmptyState
            icon={ListTodo}
            title={todos.length === 0 ? "No to-dos yet" : "No matching to-dos"}
            description={
              todos.length === 0
                ? "Add your first item to keep today’s work in one place."
                : "Try a different filter, priority, or search."
            }
            action={
              todos.length === 0 ? (
                <Button onClick={openCreate} className="h-8 gap-1.5 px-3 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Add To-Do
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="panel-card overflow-hidden">
          <div className="border-b border-border bg-canvas-soft/70 px-3.5 py-2">
            <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "item" : "items"}
            </p>
          </div>
          <ul className="divide-y divide-border">
            {filtered.map((todo) => {
              const done = todo.status === PersonalTodoStatus.COMPLETED;
              const overdue =
                !done &&
                todo.dueDate &&
                isBefore(startOfDay(new Date(todo.dueDate)), startOfDay(new Date()));
              const due = dueLabel(todo.dueDate);
              return (
                <li
                  key={todo.id}
                  className="flex items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-canvas-soft/80"
                >
                  <button
                    type="button"
                    onClick={() => void toggleComplete(todo)}
                    className={cn(
                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                      done
                        ? "border-success bg-success text-white"
                        : "border-hairline-strong bg-card hover:border-primary",
                    )}
                    aria-label={done ? `Mark ${todo.title} pending` : `Complete ${todo.title}`}
                  >
                    {done ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-[12.5px] font-medium leading-snug text-ink",
                        done && "text-muted-foreground line-through decoration-hairline-strong",
                      )}
                    >
                      {todo.title}
                    </p>
                    {todo.description ? (
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                        {todo.description}
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {due ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-[10.5px] font-medium",
                            overdue ? "text-destructive" : "text-body",
                          )}
                        >
                          <Calendar className="h-2.5 w-2.5" />
                          {due}
                          {overdue ? " · Overdue" : null}
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-px text-[10px] font-medium tracking-wide",
                          todo.priority === "HIGH" && "bg-destructive/10 text-destructive",
                          todo.priority === "MEDIUM" && "bg-primary/10 text-primary",
                          todo.priority === "LOW" && "bg-secondary text-muted-foreground",
                        )}
                      >
                        {PRIORITY_LABEL[todo.priority]}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-ink"
                      onClick={() => openEdit(todo)}
                      aria-label="Edit"
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => void deleteTodo(todo)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit To-Do" : "Add To-Do"}</DialogTitle>
            <DialogDescription>
              Personal items stay private to your account.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => void saveTodo(event)}>
            <div className="space-y-2">
              <Label htmlFor="todo-title">Title</Label>
              <Input
                id="todo-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-description">Description</Label>
              <Textarea
                id="todo-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="todo-due">Due date</Label>
                <Input
                  id="todo-due"
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(value) =>
                    setForm({ ...form, priority: value as PersonalTodoPriority })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="LOW">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editing ? "Save" : "Add To-Do"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
