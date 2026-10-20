"use server";

import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/auth";
import { commitImportedProducts, type ImportCommitInput, type ImportCommitResult } from "@/lib/import-products";
import { importObjectPath, isImportObjectPath } from "@/lib/import-csv";
import { PRODUCT_PHOTOS_BUCKET, storageMode } from "@/lib/supabase/env";

const BATCH_LIMIT = 25;

async function requireImportOwner(): Promise<{ ok: false; message: string } | null> {
  const access = await getAccess();
  if (!access) return { ok: false, message: "Please sign in again." };
  if (access.kind !== "owner") return { ok: false, message: "Only the owner can import products." };
  return null;
}

export type SignedUpload = {
  originalName: string;
  objectPath: string;
  signedUrl: string | null;
};

export async function signImportUploads(
  names: string[],
): Promise<{ ok: true; mode: "supabase" | "local"; uploads: SignedUpload[] } | { ok: false; message: string }> {
  const denied = await requireImportOwner();
  if (denied) return denied;
  if (!Array.isArray(names) || names.length === 0 || names.length > BATCH_LIMIT) {
    return { ok: false, message: "Upload photos in groups of 25." };
  }

  const uploads: SignedUpload[] = [];
  for (const name of names) {
    const objectPath = await importObjectPath(name);
    if (!objectPath || !isImportObjectPath(objectPath)) {
      return { ok: false, message: `${name} is not a JPG, PNG, WEBP, or GIF file.` };
    }
    uploads.push({ originalName: name, objectPath, signedUrl: null });
  }

  if (storageMode() === "sqlite") return { ok: true, mode: "local", uploads };

  const { supabaseAdmin } = await import("@/lib/supabase/client");
  const bucket = supabaseAdmin().storage.from(PRODUCT_PHOTOS_BUCKET);
  for (const upload of uploads) {
    const { data, error } = await bucket.createSignedUploadUrl(upload.objectPath, { upsert: true });
    if (error || !data?.signedUrl) {
      console.error("createSignedUploadUrl failed", error?.message);
      return { ok: false, message: "Could not prepare the photo upload. Please try again." };
    }
    upload.signedUrl = data.signedUrl;
  }
  return { ok: true, mode: "supabase", uploads };
}

export async function commitImportBatch(
  rows: ImportCommitInput[],
  updateExisting = false,
): Promise<{ ok: true; results: ImportCommitResult[] } | { ok: false; message: string }> {
  const denied = await requireImportOwner();
  if (denied) return denied;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > BATCH_LIMIT) {
    return { ok: false, message: "Save products in groups of 25." };
  }
  for (const row of rows) {
    if (!row || typeof row.name !== "string" || typeof row.price !== "string" || typeof row.category !== "string" || typeof row.image !== "string") {
      return { ok: false, message: "One import row could not be read." };
    }
  }

  try {
    const results = await commitImportedProducts(rows, updateExisting === true);
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/admin");
    revalidatePath("/admin/products");
    revalidatePath("/admin/categories");
    return { ok: true, results };
  } catch (error) {
    console.error("commitImportBatch failed", error);
    return { ok: false, message: "The import could not be saved. Please try again." };
  }
}
