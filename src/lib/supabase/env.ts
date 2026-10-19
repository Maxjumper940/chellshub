export const PRODUCT_PHOTOS_BUCKET = "product-photos";
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export function cleanEnv(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

export function supabaseUrl(): string {
  return cleanEnv(process.env.SUPABASE_URL).replace(/\/$/, "");
}

export function supabaseServiceRoleKey(): string {
  return cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function supabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseServiceRoleKey());
}

export function storageMode(): "supabase" | "sqlite" {
  const hasUrl = Boolean(supabaseUrl());
  const hasKey = Boolean(supabaseServiceRoleKey());
  if (hasUrl && hasKey) return "supabase";
  if (hasUrl || hasKey || process.env.VERCEL) {
    throw new Error(
      "ChellsHub needs both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The README explains where to copy them.",
    );
  }
  return "sqlite";
}

export function supabasePhotoUrl(objectPath: string): string {
  const encoded = objectPath.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${supabaseUrl()}/storage/v1/object/public/${PRODUCT_PHOTOS_BUCKET}/${encoded}`;
}

export function isStorageObjectPath(value: string): boolean {
  return /^(samples\/)?[a-z0-9-]{1,80}\.(jpg|png|webp|gif|svg)$/i.test(value);
}
