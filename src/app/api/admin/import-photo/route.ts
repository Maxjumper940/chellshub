import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { readPhotoFile } from "@/lib/images";
import { importObjectPath, isImportObjectPath, photoExtension } from "@/lib/import-csv";
import { storageMode } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const access = await getAccess();
  if (!access) return NextResponse.json({ ok: false, message: "Please sign in again." }, { status: 401 });
  if (access.kind !== "owner") {
    return NextResponse.json({ ok: false, message: "Only the owner can import products." }, { status: 403 });
  }
  if (storageMode() !== "sqlite") {
    return NextResponse.json({ ok: false, message: "Upload photos with the signed address instead." }, { status: 400 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const originalName = String(form.get("originalName") ?? "");
  const objectPath = String(form.get("objectPath") ?? "");
  const expected = await importObjectPath(originalName);
  if (!expected || expected !== objectPath || !isImportObjectPath(objectPath) || !photoExtension(originalName)) {
    return NextResponse.json({ ok: false, message: "That photo name is not allowed." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, message: "Choose a photo." }, { status: 400 });
  }

  const photo = await readPhotoFile(file);
  if ("error" in photo) return NextResponse.json({ ok: false, message: photo.error }, { status: 400 });
  if (`${photo.extension}` !== objectPath.split(".").pop()) {
    return NextResponse.json({ ok: false, message: "That file does not match its photo type." }, { status: 400 });
  }

  const { writeLocalPhoto } = await import("@/lib/sqlite/files");
  writeLocalPhoto(objectPath, photo.buffer);
  return NextResponse.json({ ok: true, objectPath });
}
