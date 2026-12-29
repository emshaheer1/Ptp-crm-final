"use client";

import { FileText, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ClientDocumentItem } from "@/lib/client-profile-board";
import { formatDateTime } from "@/lib/utils";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ClientProfileDocuments({
  clientId,
  documents,
  canEdit,
}: {
  clientId: string;
  documents: ClientDocumentItem[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function upload(file: File) {
    setError("");
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Only PDF documents can be uploaded.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(`/api/clients/${clientId}/documents`, {
        method: "POST",
        body,
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error || "Upload failed.");
        return;
      }
      router.refresh();
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove(documentId: string) {
    setRemovingId(documentId);
    setError("");
    try {
      const response = await fetch(`/api/clients/${clientId}/documents/${documentId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error || "Could not remove that document.");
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
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">PDF files only. They stay on this profile.</p>
          <div>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <Button
              type="button"
              size="sm"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading…" : "Upload PDF"}
            </Button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mb-3 text-[12px] text-[#b42318]">{error}</p> : null}
      {documents.length === 0 ? (
        <p className="client-board-empty">No documents uploaded yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {documents.map((document) => (
            <li key={document.id} className="flex items-center gap-2.5 py-1.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f2f4f7] text-[#344054]">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <a
                  href={`/api/clients/${clientId}/documents/${document.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-[12.5px] font-medium text-ink hover:underline"
                >
                  {document.fileName}
                </a>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatBytes(document.sizeBytes)} · {document.uploadedByName} · {formatDateTime(document.createdAt)}
                </p>
              </div>
              {canEdit ? (
                <button
                  type="button"
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-[#fde8e4] hover:text-[#b42318]"
                  aria-label={`Remove ${document.fileName}`}
                  disabled={removingId === document.id}
                  onClick={() => void remove(document.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
