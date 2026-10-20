import type { Category, CategoryResult } from "@/lib/categories";
import { supabaseAdmin } from "@/lib/supabase/client";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapCategory(row: Record<string, unknown>): Category {
  const position = row.position;
  const parsed = typeof position === "number" ? position : typeof position === "string" ? Number(position) : Number.NaN;
  if (!Number.isInteger(parsed)) throw new Error("A category could not be read.");
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    position: parsed,
  };
}

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabaseAdmin()
    .from("categories")
    .select("*")
    .order("position", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapCategory(row as Record<string, unknown>));
}

export async function getCategory(id: string): Promise<Category | null> {
  const { data, error } = await supabaseAdmin().from("categories").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapCategory(data as Record<string, unknown>) : null;
}

export async function insertCategory(input: { name: string; slug: string; position: number }): Promise<CategoryResult> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin().from("categories").insert({
    id,
    name: input.name,
    slug: input.slug,
    position: input.position,
    created_at: now,
    updated_at: now,
  });
  if (error) throw new Error(error.message);
  const category = await getCategory(id);
  if (!category) return { ok: false, message: "The category could not be saved. Please try again." };
  return { ok: true, category };
}

export async function renameCategory(id: string, name: string): Promise<CategoryResult> {
  const { error } = await supabaseAdmin()
    .from("categories")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  const category = await getCategory(id);
  if (!category) return { ok: false, message: "That category is no longer in the list." };
  return { ok: true, category };
}

export async function setPositions(updates: { id: string; position: number }[]): Promise<void> {
  const now = new Date().toISOString();
  for (const update of updates) {
    const { error } = await supabaseAdmin()
      .from("categories")
      .update({ position: update.position, updated_at: now })
      .eq("id", update.id);
    if (error) throw new Error(error.message);
  }
}

export async function detachProducts(categoryId: string): Promise<void> {
  const { error } = await supabaseAdmin().from("products").update({ category_id: null }).eq("category_id", categoryId);
  if (error) throw new Error(error.message);
}

export async function removeCategory(id: string): Promise<void> {
  const { error } = await supabaseAdmin().from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
