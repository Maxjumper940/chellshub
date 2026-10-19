import { contentTypeFor } from "@/lib/images";
import { supabaseAdmin } from "@/lib/supabase/client";
import { isStorageObjectPath, PRODUCT_PHOTOS_BUCKET } from "@/lib/supabase/env";

export async function uploadPhoto(objectPath: string, body: Buffer): Promise<{ ok: true } | { error: string }> {
  if (!isStorageObjectPath(objectPath)) {
    return { error: "Could not save that photo. Please try again." };
  }
  const type = contentTypeFor(objectPath);
  if (!type) return { error: "Could not save that photo. Please try again." };

  const { error } = await supabaseAdmin()
    .storage.from(PRODUCT_PHOTOS_BUCKET)
    .upload(objectPath, body, { contentType: type, upsert: false });
  if (error) {
    console.error("uploadPhoto failed", error.message);
    return { error: "Could not save that photo. Please try again." };
  }
  return { ok: true };
}

export async function uploadSeedPhoto(objectPath: string, body: Buffer): Promise<void> {
  const type = contentTypeFor(objectPath);
  if (!type || !isStorageObjectPath(objectPath)) {
    throw new Error(`Sample photo could not be stored: ${objectPath}`);
  }
  const { error } = await supabaseAdmin()
    .storage.from(PRODUCT_PHOTOS_BUCKET)
    .upload(objectPath, body, { contentType: type, upsert: true });
  if (error) throw new Error(error.message);
}

export async function deletePhoto(objectPath: string): Promise<void> {
  if (!isStorageObjectPath(objectPath)) return;
  const { error } = await supabaseAdmin().storage.from(PRODUCT_PHOTOS_BUCKET).remove([objectPath]);
  if (error) console.error("Could not delete a product photo", objectPath, error.message);
}
