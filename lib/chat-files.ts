import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { chatFileExtension, chatFileName, chatMimeForExtension } from "@/lib/chat-file-types";

const ROOT = path.join(process.cwd(), "data", "chat-files");

function safeId(value: string) {
  return /^[a-zA-Z0-9_-]+$/.test(value);
}

function resolvedPath(storageKey: string) {
  if (!storageKey || storageKey.includes("..") || path.isAbsolute(storageKey)) {
    return null;
  }
  const full = path.resolve(ROOT, storageKey);
  if (!full.startsWith(path.resolve(ROOT) + path.sep)) return null;
  return full;
}

function matchesSignature(bytes: Buffer, ext: string) {
  if (ext === "png") {
    return bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (ext === "jpg" || ext === "jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (ext === "gif") {
    return bytes.length >= 3 && bytes.subarray(0, 3).toString("ascii") === "GIF";
  }
  if (ext === "webp") {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === "pdf") {
    return bytes.length >= 4 && bytes.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === "docx" || ext === "xlsx") {
    return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  }
  if (ext === "doc" || ext === "xls") {
    return bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  }
  if (ext === "txt" || ext === "csv") {
    return !bytes.includes(0);
  }
  return false;
}

export function inspectChatUpload(file: { name: string; type: string; bytes: Buffer }) {
  const fileName = chatFileName(file.name, file.type).replace(/[^\w.\- ()]/g, "_").slice(0, 120);
  const ext = chatFileExtension(fileName);
  const mimeType = chatMimeForExtension(ext);
  if (!mimeType) {
    throw new Error("Use a PNG, JPG, PDF, or document.");
  }
  if (!matchesSignature(file.bytes, ext)) {
    throw new Error("That file does not match its type.");
  }
  return { fileName: fileName || `file.${ext}`, mimeType, ext };
}

export async function saveChatFile(storageKey: string, bytes: Buffer) {
  const full = resolvedPath(storageKey);
  if (!full) throw new Error("Invalid file path.");
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

export async function readChatFile(storageKey: string) {
  const full = resolvedPath(storageKey);
  if (!full) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function removeChatFiles(storageKeys: string[]) {
  await Promise.all(
    storageKeys.map(async (storageKey) => {
      const full = resolvedPath(storageKey);
      if (!full) return;
      await rm(full, { force: true });
    }),
  );
}

export async function removeConversationFiles(conversationId: string) {
  if (!safeId(conversationId)) return;
  await rm(path.join(ROOT, conversationId), { recursive: true, force: true });
}
