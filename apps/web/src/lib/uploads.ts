import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const UPLOAD_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const REPORT_TYPES = [...IMAGE_TYPES, "application/pdf"] as const;

export type UploadType = (typeof REPORT_TYPES)[number];

/**
 * Whether uploaded files are kept on disk. Off on Vercel (no persistent disk): files are
 * only used for the AI request and then discarded. Override with STORE_UPLOADS=true|false.
 */
export const STORE_UPLOADS = process.env.STORE_UPLOADS
  ? process.env.STORE_UPLOADS === "true"
  : !process.env.VERCEL;

export interface StoredUpload {
  /** Path relative to UPLOAD_DIR, or null when uploads are not stored. */
  relPath: string | null;
  mediaType: UploadType;
  base64: string;
}

const EXT: Record<UploadType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

export class UploadError extends Error {}

/** Validates an uploaded file and (when STORE_UPLOADS) stores it under UPLOAD_DIR/<kind>/. */
export async function saveUpload(
  file: File,
  kind: "labs" | "meals",
  allowed: readonly UploadType[],
): Promise<StoredUpload> {
  if (!allowed.includes(file.type as UploadType)) {
    throw new UploadError(`Unsupported file type ${file.type || "(unknown)"}. Allowed: ${allowed.join(", ")}`);
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("File is larger than 10 MB.");
  const mediaType = file.type as UploadType;
  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");
  if (!STORE_UPLOADS) return { relPath: null, mediaType, base64 };
  const relPath = path.join(kind, `${randomUUID()}.${EXT[mediaType]}`);
  await mkdir(path.join(UPLOAD_DIR, kind), { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, relPath), buf);
  return { relPath, mediaType, base64 };
}

/** Reads a stored upload; refuses paths that escape UPLOAD_DIR. */
export async function readUpload(relPath: string): Promise<Buffer> {
  const full = path.resolve(UPLOAD_DIR, relPath);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw new UploadError("Invalid path");
  return readFile(full);
}
