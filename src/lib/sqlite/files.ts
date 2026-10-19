import fs from "node:fs";
import path from "node:path";
import { uploadsDir } from "@/lib/db";
import { isSafeImageFile } from "@/lib/images";

export function imagePath(fileName: string): string | null {
  if (!isSafeImageFile(fileName)) return null;
  const root = path.resolve(uploadsDir());
  const full = path.resolve(root, fileName);
  if (!full.startsWith(`${root}${path.sep}`)) return null;
  return full;
}

export function writeLocalPhoto(fileName: string, buffer: Buffer): void {
  const full = imagePath(fileName);
  if (!full) throw new Error("Could not save that photo.");
  fs.mkdirSync(uploadsDir(), { recursive: true });
  fs.writeFileSync(full, buffer);
}

export function deleteLocalImage(fileName: string): void {
  const full = imagePath(fileName);
  if (!full) return;
  try {
    fs.rmSync(full, { force: true });
  } catch (error) {
    console.error("Could not delete a product photo", fileName, error);
  }
}
