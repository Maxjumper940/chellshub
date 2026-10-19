import fs from "node:fs";
import path from "node:path";
import { uploadsDir } from "@/lib/db";

const MAX_BYTES = 5 * 1024 * 1024;
const STORED_FILE = /^[a-z0-9-]{1,80}\.(jpg|png|webp|gif|svg)$/i;

export function isSafeImageFile(name: string): boolean {
  return STORED_FILE.test(name);
}

export function sniffImage(buffer: Buffer): "jpg" | "png" | "webp" | "gif" | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  if (buffer.length >= 6) {
    const head = buffer.toString("ascii", 0, 6);
    if (head === "GIF87a" || head === "GIF89a") return "gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export function contentTypeFor(fileName: string): string | null {
  const extension = fileName.split(".").pop()?.toLowerCase();
  switch (extension) {
    case "jpg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    default:
      return null;
  }
}

export function imagePath(fileName: string): string | null {
  if (!isSafeImageFile(fileName)) return null;
  const root = path.resolve(uploadsDir());
  const full = path.resolve(root, fileName);
  if (!full.startsWith(`${root}${path.sep}`)) return null;
  return full;
}

export async function storePhoto(file: File): Promise<{ file: string } | { error: string }> {
  if (file.size <= 0) {
    return { error: "Add a photo. You can take one or choose one from your gallery." };
  }
  if (file.size > MAX_BYTES) {
    return { error: "That photo is too large. Please use one under 5 MB." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const extension = sniffImage(buffer);
  if (!extension) {
    return { error: "Please use a JPG, PNG, WEBP, or GIF photo." };
  }

  const fileName = `${crypto.randomUUID()}.${extension}`;
  const full = imagePath(fileName);
  if (!full) return { error: "Could not save that photo. Please try again." };

  fs.mkdirSync(uploadsDir(), { recursive: true });
  fs.writeFileSync(full, buffer);
  return { file: fileName };
}

export function deleteStoredImage(fileName: string): void {
  const full = imagePath(fileName);
  if (!full) return;
  try {
    fs.rmSync(full, { force: true });
  } catch (error) {
    console.error("Could not delete a product photo", fileName, error);
  }
}
