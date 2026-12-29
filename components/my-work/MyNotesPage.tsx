"use client";

import { format } from "date-fns";
import { NotebookPen, Pin, Plus, Pencil, Trash2 } from "lucide-react";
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
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import { MY_WORK_NOTES_CACHE_KEY, MY_WORK_SUMMARY_CACHE_KEY } from "@/lib/my-work";
import { cn } from "@/lib/utils";
import { MyWorkSummary } from "@/components/my-work/MyWorkSummary";
import {
  MyWorkEmptyState,
  MyWorkFilterBar,
  MyWorkFlash,
  SegmentedControl,
} from "@/components/my-work/my-work-ui";

type Note = {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  clientId: string | null;
  client: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

type ClientOption = { id: string; name: string };

export function MyNotesPage() {
  const confirm = useConfirm();
  const { data, loading, refresh } = useCachedFetch<Note[]>({
    cacheKey: MY_WORK_NOTES_CACHE_KEY,
    url: "/api/my-work/notes",
  });
  const { data: clients } = useCachedFetch<ClientOption[]>({
    cacheKey: clientsPageCacheKey(),
    url: "/api/clients",
  });
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [form, setForm] = useState({
    title: "",
    content: "",
    clientId: "",
    isPinned: false,
  });
  const [summaryKey, setSummaryKey] = useState(0);

  useEffect(() => {
    if (data) setNotes(data);
  }, [data]);

  function flash(text: string) {
    setMessage(text);
    setError("");
    window.setTimeout(() => setMessage(""), 2800);
  }

  function invalidate() {
    invalidatePageCache(MY_WORK_NOTES_CACHE_KEY);
    invalidatePageCache(MY_WORK_SUMMARY_CACHE_KEY);
    setSummaryKey((value) => value + 1);
    void refresh();
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = notes.filter((note) => {
      if (pinnedOnly && !note.isPinned) return false;
      if (!query) return true;
      return `${note.title} ${note.content} ${note.client?.name ?? ""}`
        .toLowerCase()
        .includes(query);
    });
    return [...rows].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const left = new Date(a.updatedAt).getTime();
      const right = new Date(b.updatedAt).getTime();
      return sort === "newest" ? right - left : left - right;
    });
  }, [notes, search, pinnedOnly, sort]);

  function openCreate() {
    setEditing(null);
    setForm({ title: "", content: "", clientId: "", isPinned: false });
    setDialogOpen(true);
  }

  function openEdit(note: Note) {
    setEditing(note);
    setForm({
      title: note.title,
      content: note.content,
      clientId: note.clientId ?? "",
      isPinned: note.isPinned,
    });
    setDialogOpen(true);
  }

  async function saveNote(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        clientId: form.clientId || null,
        isPinned: form.isPinned,
      };
      const res = await fetch(editing ? `/api/my-work/notes/${editing.id}` : "/api/my-work/notes", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof body.error === "string" ? body.error : "Could not save note.");
        return;
      }
      setDialogOpen(false);
      flash(editing ? "Note updated successfully" : "Note saved successfully");
      invalidate();
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(note: Note) {
    setNotes((current) =>
      current.map((item) =>
        item.id === note.id ? { ...item, isPinned: !item.isPinned } : item,
      ),
    );
    const res = await fetch(`/api/my-work/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !note.isPinned }),
    });
    if (!res.ok) {
      void refresh();
      return;
    }
    invalidate();
  }

  async function deleteNote(note: Note) {
    const ok = await confirm({
      action: "delete",
      title: "Delete this note?",
      description: `"${note.title}" will be removed.`,
    });
    if (!ok) return;
    const res = await fetch(`/api/my-work/notes/${note.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not delete note.");
      return;
    }
    flash("Note deleted");
    invalidate();
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear all notes?",
      description:
        "Enter the PIN to permanently remove all of your personal notes. This cannot be undone.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/my-work/notes", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) {
      setError("Could not clear notes. Check the PIN and try again.");
      return;
    }
    setNotes([]);
    flash("All notes cleared");
    invalidate();
  }

  const pdfColumns = useMemo(
    () => [
      { header: "Title", cell: (note: Note) => note.title },
      { header: "Content", cell: (note: Note) => note.content },
      { header: "Client", cell: (note: Note) => note.client?.name ?? "" },
      { header: "Pinned", cell: (note: Note) => (note.isPinned ? "Yes" : "No") },
      {
        header: "Created",
        cell: (note: Note) => format(new Date(note.createdAt), "MMM d, yyyy h:mm a"),
      },
      {
        header: "Updated",
        cell: (note: Note) => format(new Date(note.updatedAt), "MMM d, yyyy h:mm a"),
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Notes"
        description="Private work notes for your own reference — not part of the Activity Log."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DownloadTablePdfButton
              title="My Notes"
              pdfColumns={pdfColumns}
              pdfRows={filtered}
            />
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void clearAll()}
              disabled={notes.length === 0}
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </Button>
            <Button onClick={openCreate} className="h-8 gap-1.5 px-3 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Note
            </Button>
          </div>
        }
      />

      <MyWorkSummary refreshKey={summaryKey} />

      <MyWorkFilterBar>
        <SegmentedControl
          value={pinnedOnly ? "pinned" : "all"}
          onChange={(value) => setPinnedOnly(value === "pinned")}
          options={[
            { value: "all", label: "All notes" },
            { value: "pinned", label: "Pinned" },
          ]}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <TableSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search notes"
            className="w-full sm:max-w-56"
          />
          <Select value={sort} onValueChange={(value) => setSort(value as typeof sort)}>
            <SelectTrigger className="h-8 w-full text-[12px] sm:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="oldest">Oldest</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </MyWorkFilterBar>

      <MyWorkFlash message={message} error={error} />

      {loading && notes.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="panel-card h-44 animate-pulse bg-card p-4">
              <div className="h-3.5 w-2/3 rounded bg-secondary" />
              <div className="mt-3 h-3 w-full rounded bg-canvas-soft" />
              <div className="mt-2 h-3 w-5/6 rounded bg-canvas-soft" />
              <div className="mt-2 h-3 w-3/5 rounded bg-canvas-soft" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel-card">
          <MyWorkEmptyState
            icon={NotebookPen}
            title={notes.length === 0 ? "No notes yet" : "No matching notes"}
            description={
              notes.length === 0
                ? "Save client reminders, call notes, and working thoughts here — only you can see them."
                : "Try a different search or show all notes."
            }
            action={
              notes.length === 0 ? (
                <Button onClick={openCreate} className="h-8 gap-1.5 px-3 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Add Note
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <article
              key={note.id}
              className={cn(
                "relative flex flex-col overflow-hidden rounded-[0.625rem] border border-hairline bg-card p-3.5 shadow-[var(--shadow-card)] transition-shadow hover:border-hairline-strong hover:shadow-[var(--shadow-elevated)]",
                note.isPinned && "pl-[1.15rem]",
              )}
            >
              {note.isPinned ? (
                <span
                  className="absolute inset-y-0 left-0 w-[3px] bg-brand-gold"
                  aria-hidden
                />
              ) : null}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-[12.5px] font-medium leading-snug text-ink">
                    {note.title}
                  </h2>
                  {note.client ? (
                    <span className="mt-1 inline-flex rounded-full bg-brand-soft px-1.5 py-px text-[10px] font-medium text-primary">
                      {note.client.name}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void togglePin(note)}
                  className={cn(
                    "rounded-md p-1 transition-colors",
                    note.isPinned
                      ? "text-warning hover:bg-warning/10"
                      : "text-muted-foreground hover:bg-secondary hover:text-ink",
                  )}
                  aria-label={note.isPinned ? "Unpin note" : "Pin note"}
                >
                  <Pin className={cn("h-3 w-3", note.isPinned && "fill-current")} />
                </button>
              </div>
              <p className="mt-2 line-clamp-5 flex-1 text-[11.5px] leading-relaxed text-body">
                {note.content}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <p className="text-[10px] tabular-nums text-muted-foreground">
                  {format(new Date(note.createdAt), "MMM d, yyyy")}
                  {note.updatedAt !== note.createdAt
                    ? ` · Updated ${format(new Date(note.updatedAt), "MMM d")}`
                    : ""}
                </p>
                <div className="flex gap-0.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-ink"
                    onClick={() => openEdit(note)}
                    aria-label="Edit note"
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => void deleteNote(note)}
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Note" : "Add Note"}</DialogTitle>
            <DialogDescription>Only you can see this note.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => void saveNote(event)}>
            <div className="space-y-2">
              <Label htmlFor="note-title">Title</Label>
              <Input
                id="note-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note-content">Content</Label>
              <Textarea
                id="note-content"
                className="min-h-32"
                value={form.content}
                onChange={(event) => setForm({ ...form, content: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Related client (optional)</Label>
              <Select
                value={form.clientId || "none"}
                onValueChange={(value) => setForm({ ...form, clientId: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No client</SelectItem>
                  {(clients ?? []).map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-[12px] text-ink">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(event) => setForm({ ...form, isPinned: event.target.checked })}
                className="h-3.5 w-3.5 rounded border-hairline-strong text-primary"
              />
              Pin this note
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editing ? "Save" : "Add Note"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
