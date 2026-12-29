export const CHAT_MAX_FILES = 8;
export const CHAT_MAX_FILE_BYTES = 15 * 1024 * 1024;

export const CHAT_FILE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv";

const EXT_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
};

export function chatFileExtension(name: string) {
  const part = name.split(".").pop()?.toLowerCase() ?? "";
  return part.replace(/[^a-z0-9]/g, "");
}

export function chatFileName(name: string, type: string) {
  const trimmed = name.trim();
  if (trimmed) return trimmed;
  if (type === "image/png") return "screenshot.png";
  if (type === "image/jpeg") return "photo.jpg";
  if (type === "image/webp") return "image.webp";
  if (type === "image/gif") return "image.gif";
  if (type === "application/pdf") return "document.pdf";
  return "file";
}

export function chatFileError(file: { name: string; type: string; size: number }) {
  const name = chatFileName(file.name, file.type);
  const ext = chatFileExtension(name);
  if (!EXT_MIME[ext]) {
    return "Use a PNG, JPG, PDF, or document.";
  }
  if (file.size <= 0) return "That file is empty.";
  if (file.size > CHAT_MAX_FILE_BYTES) return "Each file must be 15 MB or smaller.";
  return null;
}

export function chatMimeForExtension(ext: string) {
  return EXT_MIME[ext] ?? null;
}

export function attachmentLabel(
  files: Array<{ mimeType: string; fileName: string }>,
) {
  if (files.length === 0) return "";
  if (files.length === 1) {
    return files[0].mimeType.startsWith("image/") ? "Photo" : files[0].fileName;
  }
  if (files.every((file) => file.mimeType.startsWith("image/"))) {
    return `${files.length} photos`;
  }
  return `${files.length} files`;
}

export function messagePreview(
  body: string,
  files: Array<{ mimeType: string; fileName: string }>,
) {
  const text = body.trim();
  if (text) return text;
  return attachmentLabel(files);
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
