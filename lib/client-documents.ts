import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";

const ROOT = path.join(process.cwd(), "data", "client-documents");
const MAX_BYTES = 12 * 1024 * 1024;

function resolvedPath(storageKey: string) {
  if (!storageKey || storageKey.includes("..") || path.isAbsolute(storageKey)) {
    return null;
  }
  const full = path.resolve(ROOT, storageKey);
  const root = path.resolve(ROOT);
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  return full;
}

export function isPdfUpload(file: { name: string; type: string; bytes: Buffer }) {
  const ext = path.extname(file.name).toLowerCase();
  const type = file.type.toLowerCase();
  const header = file.bytes.length >= 5 && file.bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  return header && (ext === ".pdf" || type === "application/pdf" || type === "application/x-pdf" || type === "");
}

export function cleanPdfName(name: string) {
  const base = path.basename(name).replace(/[^\w.\- ()]/g, "_").replace(/\.+$/g, "");
  const trimmed = base.slice(0, 120) || "document.pdf";
  return trimmed.toLowerCase().endsWith(".pdf") ? trimmed : `${trimmed}.pdf`;
}

export function assertPdfSize(bytes: number) {
  if (bytes <= 0) throw new Error("That PDF is empty.");
  if (bytes > MAX_BYTES) throw new Error("PDF must be 12 MB or smaller.");
}

export async function saveClientDocument(storageKey: string, bytes: Buffer) {
  const full = resolvedPath(storageKey);
  if (!full) throw new Error("Invalid file path.");
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

export async function readClientDocument(storageKey: string) {
  const full = resolvedPath(storageKey);
  if (!full) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function removeClientDocuments(storageKeys: string[]) {
  await Promise.all(
    storageKeys.map(async (storageKey) => {
      const full = resolvedPath(storageKey);
      if (!full) return;
      await rm(full, { force: true });
    }),
  );
}
