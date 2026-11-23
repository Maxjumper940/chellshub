import { storageMode, MAX_PHOTO_BYTES } from "@/lib/supabase/env";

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

export function svgIsUnsafe(source: string): boolean {
  const text = source.toLowerCase();
  if (text.includes("<script") || text.includes("javascript:") || text.includes("&#")) return true;
  if (/<foreignobject|<iframe|<embed|<object|<handler/.test(text)) return true;
  if (/\son[a-z]+\s*=/.test(text)) return true;
  return false;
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

export async function readPhotoFile(file: File): Promise<{ buffer: Buffer; extension: "jpg" | "png" | "webp" | "gif" } | { error: string }> {
  if (file.size <= 0) {
    return { error: "Add a photo. You can take one or choose one from your gallery." };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return { error: "That photo is too large. Please use one under 4 MB." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const extension = sniffImage(buffer);
  if (!extension) {
    return { error: "Please use a JPG, PNG, WEBP, or GIF photo." };
  }
  return { buffer, extension };
}

export async function storePhoto(file: File): Promise<{ file: string } | { error: string }> {
  const photo = await readPhotoFile(file);
  if ("error" in photo) return photo;
  const fileName = `${crypto.randomUUID()}.${photo.extension}`;
  if (storageMode() === "supabase") {
    const remote = await import("@/lib/supabase/photos");
    const saved = await remote.uploadPhoto(fileName, photo.buffer);
    if ("error" in saved) return saved;
    return { file: fileName };
  }
  const local = await import("@/lib/sqlite/files");
  local.writeLocalPhoto(fileName, photo.buffer);
  return { file: fileName };
}

export async function deleteStoredImage(fileName: string): Promise<void> {
  if (storageMode() === "supabase") {
    const remote = await import("@/lib/supabase/photos");
    await remote.deletePhoto(fileName);
    return;
  }
  const local = await import("@/lib/sqlite/files");
  local.deleteLocalImage(fileName);
}
