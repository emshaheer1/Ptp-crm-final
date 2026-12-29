"use client";

import { formatDistanceToNow } from "date-fns";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import { Textarea } from "@/components/ui/textarea";
import { activityRoleLabel } from "@/lib/activity-log-display";
import type { ClientNoteItem } from "@/lib/client-profile-board";

export function ClientProfileNotes({
  clientId,
  notes,
  canEdit,
  canModerate,
  currentUserId,
}: {
  clientId: string;
  notes: ClientNoteItem[];
  canEdit: boolean;
  canModerate: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function save() {
    const text = body.trim();
    if (!text) {
      setError("Write a note before saving.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/clients/${clientId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error || "Could not save that note.");
        return;
      }
      setBody("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function remove(noteId: string) {
    setRemovingId(noteId);
    setError("");
    try {
      const response = await fetch(`/api/clients/${clientId}/notes/${noteId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error || "Could not remove that note.");
        return;
      }
      router.refresh();
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div>
      {canEdit ? (
        <div className="mb-2.5">
          <label htmlFor="client-note" className="client-board-label">
            New note
          </label>
          <Textarea
            id="client-note"
            value={body}
            maxLength={4000}
            placeholder="Write a note for this client"
            className="mt-1 min-h-[64px] border-[#d0d5dd] bg-white text-[12.5px] shadow-none"
            onChange={(event) => setBody(event.target.value)}
          />
          <div className="mt-2 flex items-center justify-end gap-2">
            <Button type="button" size="sm" disabled={saving || !body.trim()} onClick={() => void save()}>
              {saving ? "Saving" : "Save note"}
            </Button>
          </div>
        </div>
      ) : null}

      {error ? <p className="mb-3 text-[12px] text-red-600">{error}</p> : null}

      {notes.length === 0 ? (
        <p className="client-board-empty">No notes saved for this client yet.</p>
      ) : (
        <ul className="client-board-scroll">
          {notes.map((note) => {
            const canRemove = canEdit && (canModerate || note.authorId === currentUserId);
            return (
              <li key={note.id} className="client-board-item">
                <div className="flex items-start gap-2.5">
                  <StaffAvatar name={note.authorName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-ink">
                      {note.authorName}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {activityRoleLabel(note.authorRole)} ·{" "}
                        {formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}
                      </span>
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[13px] leading-snug text-ink">{note.body}</p>
                  </div>
                  {canRemove ? (
                    <button
                      type="button"
                      className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      aria-label="Remove note"
                      disabled={removingId === note.id}
                      onClick={() => void remove(note.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
