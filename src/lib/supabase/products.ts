import { describePrice } from "@/lib/money";
import { DescriptionNotReadyError, type Product, type ProductInput, type ProductUpdate } from "@/lib/products";
import { supabaseAdmin } from "@/lib/supabase/client";
import { supabasePhotoUrl } from "@/lib/supabase/env";
import { deletePhoto } from "@/lib/supabase/photos";
import { seedSupabase } from "@/lib/supabase/seed";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asInt(value: unknown): number {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  throw new Error("A product price could not be read.");
}

function embeddedCategory(row: Record<string, unknown>): { name: string | null; slug: string | null } {
  const embedded = row.categories;
  if (!embedded || typeof embedded !== "object" || Array.isArray(embedded)) return { name: null, slug: null };
  const record = embedded as Record<string, unknown>;
  return { name: text(record.name) || null, slug: text(record.slug) || null };
}

function asPrice(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return asInt(value);
}

function mapProduct(row: Record<string, unknown>): Product {
  const imageFile = text(row.image_file);
  const category = embeddedCategory(row);
  const categoryId = text(row.category_id);
  const priceKobo = asPrice(row.price_kobo);
  const price = describePrice(priceKobo);
  return {
    id: text(row.id),
    name: text(row.name),
    description: text(row.description),
    priceKobo,
    priceLabel: price.priceLabel,
    priceInput: price.priceInput,
    imageFile,
    imageUrl: `${supabasePhotoUrl(imageFile)}?v=${encodeURIComponent(text(row.updated_at))}`,
    isSample: row.is_sample === true || row.is_sample === 1,
    categoryId: categoryId || null,
    categoryName: category.name,
    categorySlug: category.slug,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

// Before the reviews migration runs, products has no description column.
// Saving still works then, as long as there is no description to keep.
function missingDescription(error: { code?: string; message: string }): boolean {
  return (
    error.code === "PGRST204" ||
    /could not find the 'description' column|column "?(products\.)?description"? does not exist/i.test(error.message)
  );
}

async function writeProduct(
  write: (row: Record<string, unknown>) => PromiseLike<{ error: { code?: string; message: string } | null }>,
  row: Record<string, unknown>,
  description: string | undefined,
): Promise<void> {
  const first = await write(description === undefined ? row : { ...row, description });
  if (!first.error) return;
  if (description !== undefined && missingDescription(first.error)) {
    if (description.trim()) throw new DescriptionNotReadyError();
    const retry = await write(row);
    if (!retry.error) return;
    throw new Error(retry.error.message);
  }
  throw new Error(first.error.message);
}

export async function listProducts(): Promise<Product[]> {
  await seedSupabase();
  const { data, error } = await supabaseAdmin()
    .from("products")
    .select("*, categories(name, slug)")
    .order("created_at", { ascending: false })
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapProduct(row as Record<string, unknown>));
}

export async function getProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabaseAdmin()
    .from("products")
    .select("*, categories(name, slug)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapProduct(data as Record<string, unknown>) : null;
}

async function imageStillUsed(fileName: string, exceptId = ""): Promise<boolean> {
  let query = supabaseAdmin().from("products").select("id").eq("image_file", fileName).limit(1);
  if (exceptId) query = query.neq("id", exceptId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return Boolean(data && data.length > 0);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await writeProduct(
    (row) => supabaseAdmin().from("products").insert(row),
    {
      id,
      name: input.name,
      price_kobo: input.priceKobo,
      image_file: input.imageFile,
      is_sample: false,
      category_id: input.categoryId ?? null,
      created_at: now,
      updated_at: now,
    },
    input.description,
  );
  const product = await getProduct(id);
  if (!product) throw new Error("Product was not saved.");
  return product;
}

export async function updateProduct(id: string, input: ProductUpdate): Promise<Product | null> {
  const existing = await getProduct(id);
  if (!existing) return null;
  const imageFile = input.imageFile ?? existing.imageFile;
  const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
  await writeProduct(
    (row) => supabaseAdmin().from("products").update(row).eq("id", id),
    {
      name: input.name,
      price_kobo: input.priceKobo,
      image_file: imageFile,
      category_id: categoryId,
      updated_at: new Date().toISOString(),
    },
    input.description,
  );
  if (input.imageFile && input.imageFile !== existing.imageFile && !(await imageStillUsed(existing.imageFile, id))) {
    await deletePhoto(existing.imageFile);
  }
  return getProduct(id);
}

export async function removeProduct(id: string): Promise<boolean> {
  const existing = await getProduct(id);
  if (!existing) return false;
  const { error, count } = await supabaseAdmin().from("products").delete({ count: "exact" }).eq("id", id);
  if (error) throw new Error(error.message);
  if (!count) return false;
  if (!(await imageStillUsed(existing.imageFile))) await deletePhoto(existing.imageFile);
  return true;
}
