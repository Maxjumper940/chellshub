import { storageMode } from "@/lib/supabase/env";
import { parseCategoryName } from "@/lib/validate";

export type Category = {
  id: string;
  name: string;
  slug: string;
  position: number;
};

export type CategoryResult = { ok: true; category: Category } | { ok: false; message: string };

const NAME_MESSAGE = "Type a category name, up to 40 characters.";
const DUPLICATE_MESSAGE = "There is already a category with that name.";

export function slugFromName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || "category";
}

async function store() {
  if (storageMode() === "supabase") return import("@/lib/supabase/categories");
  return import("@/lib/sqlite/categories");
}

function sorted(categories: Category[]): Category[] {
  return [...categories].sort((left, right) => left.position - right.position || left.name.localeCompare(right.name));
}

function freshSlug(base: string, categories: Category[]): string | null {
  const used = new Set(categories.map((category) => category.slug));
  if (!used.has(base)) return base;
  for (let suffix = 2; suffix <= 50; suffix += 1) {
    const slug = `${base}-${suffix}`;
    if (!used.has(slug)) return slug;
  }
  return null;
}

export async function listCategories(): Promise<Category[]> {
  return sorted(await (await store()).listCategories());
}

export async function getCategory(id: string): Promise<Category | null> {
  return (await store()).getCategory(id);
}

export async function createCategory(rawName: string): Promise<CategoryResult> {
  const name = parseCategoryName(rawName);
  if (!name) return { ok: false, message: NAME_MESSAGE };
  const categories = await listCategories();
  if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, message: DUPLICATE_MESSAGE };
  }
  const slug = freshSlug(slugFromName(name), categories);
  if (!slug) return { ok: false, message: "Could not save that category. Try a different name." };
  const position = categories.reduce((max, category) => Math.max(max, category.position), -1) + 1;
  return (await store()).insertCategory({ name, slug, position });
}

export async function renameCategory(id: string, rawName: string): Promise<CategoryResult> {
  const name = parseCategoryName(rawName);
  if (!name) return { ok: false, message: NAME_MESSAGE };
  const categories = await listCategories();
  const current = categories.find((category) => category.id === id);
  if (!current) return { ok: false, message: "That category is no longer in the list." };
  if (categories.some((category) => category.id !== id && category.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, message: DUPLICATE_MESSAGE };
  }
  return (await store()).renameCategory(id, name);
}

export async function moveCategory(id: string, direction: "up" | "down"): Promise<CategoryResult> {
  const categories = sorted(await listCategories());
  const index = categories.findIndex((category) => category.id === id);
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  const current = categories[index];
  const neighbor = categories[swapIndex];
  if (!current || !neighbor) {
    return { ok: false, message: "That category is already at the end of the list." };
  }
  await (await store()).setPositions([
    { id: current.id, position: neighbor.position },
    { id: neighbor.id, position: current.position },
  ]);
  const updated = await getCategory(id);
  if (!updated) return { ok: false, message: "That category is no longer in the list." };
  return { ok: true, category: updated };
}

export async function deleteCategory(id: string): Promise<CategoryResult> {
  const current = await getCategory(id);
  if (!current) return { ok: false, message: "That category was already removed." };
  const api = await store();
  await api.detachProducts(id);
  await api.removeCategory(id);
  return { ok: true, category: current };
}
