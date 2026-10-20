import fs from "node:fs";
import { createCategory, listCategories, type Category } from "@/lib/categories";
import { importObjectPath, isImportObjectPath, planImportRow } from "@/lib/import-csv";
import { createProduct, listProducts, updateProduct } from "@/lib/products";
import { storageMode, PRODUCT_PHOTOS_BUCKET } from "@/lib/supabase/env";
import { nairaToKobo } from "@/lib/money";
import { parseCategoryName, parseProductName } from "@/lib/validate";

export type ImportCommitInput = {
  name: string;
  price: string;
  category: string;
  image: string;
};

export type ImportCommitResult = {
  name: string;
  image: string;
  status: "created" | "updated" | "skipped" | "failed";
  message: string;
};

async function imageIsStored(objectPath: string): Promise<boolean> {
  if (storageMode() === "sqlite") {
    const { imagePath } = await import("@/lib/sqlite/files");
    const full = imagePath(objectPath);
    return Boolean(full && fs.existsSync(full));
  }
  const { supabaseAdmin } = await import("@/lib/supabase/client");
  const { data, error } = await supabaseAdmin().storage.from(PRODUCT_PHOTOS_BUCKET).exists(objectPath);
  if (error) return false;
  return data === true;
}

async function resolveCategory(
  categoryName: string,
  categories: Category[],
): Promise<{ ok: true; categoryId: string; categories: Category[] } | { ok: false; message: string }> {
  const found = categories.find((category) => category.name.toLowerCase() === categoryName.toLowerCase());
  if (found) return { ok: true, categoryId: found.id, categories };
  const created = await createCategory(categoryName);
  if (created.ok) {
    return { ok: true, categoryId: created.category.id, categories: [...categories, created.category] };
  }
  const again = (await listCategories()).find((category) => category.name.toLowerCase() === categoryName.toLowerCase());
  if (!again) return { ok: false, message: created.message };
  return { ok: true, categoryId: again.id, categories: await listCategories() };
}

export async function commitImportedProducts(
  rows: readonly ImportCommitInput[],
  updateExisting = false,
): Promise<ImportCommitResult[]> {
  let products = await listProducts();
  let categories: Category[] = await listCategories();
  const results: ImportCommitResult[] = [];
  const seenNames = new Set<string>();

  for (const row of rows) {
    const name = parseProductName(row.name);
    const image = row.image.trim();
    if (!name) {
      results.push({ name: row.name, image, status: "failed", message: "Type a product name, up to 80 characters." });
      continue;
    }
    const objectPath = await importObjectPath(image);
    if (!objectPath || !isImportObjectPath(objectPath)) {
      results.push({ name, image, status: "failed", message: "The photo file name is not a JPG, PNG, WEBP, or GIF." });
      continue;
    }

    const nameKey = name.toLowerCase();
    if (updateExisting && seenNames.has(nameKey)) {
      results.push({ name, image, status: "failed", message: "This name is already on an earlier row." });
      continue;
    }

    const plan = planImportRow(
      name,
      objectPath,
      updateExisting,
      products.map((product) => ({ name: product.name, imageFile: product.imageFile })),
    );
    if (plan.error) {
      results.push({ name, image, status: "failed", message: plan.error });
      continue;
    }
    if (plan.action === "skip") {
      results.push({ name, image, status: "skipped", message: "Already imported." });
      continue;
    }

    const priceRaw = row.price.trim();
    let parsedPrice: number | null = null;
    if (priceRaw) {
      parsedPrice = nairaToKobo(priceRaw);
      if (parsedPrice === null) {
        results.push({ name, image, status: "failed", message: "That price is not a naira amount." });
        continue;
      }
    }

    const categoryName = row.category.trim();
    if (categoryName && !parseCategoryName(categoryName)) {
      results.push({ name, image, status: "failed", message: "Category names can be up to 40 characters." });
      continue;
    }

    if (!(await imageIsStored(objectPath))) {
      results.push({ name, image, status: "failed", message: "That photo is not in storage yet. Upload it and try again." });
      continue;
    }
    if (updateExisting) seenNames.add(nameKey);

    if (plan.action === "update") {
      const current = products.find((product) => product.name.trim().toLowerCase() === nameKey);
      if (!current) {
        results.push({ name, image, status: "failed", message: "That product is no longer in the shop." });
        continue;
      }
      let priceKobo = current.priceKobo;
      if (priceRaw && parsedPrice !== null && parsedPrice !== current.priceKobo) priceKobo = parsedPrice;
      let categoryId = current.categoryId;
      if (categoryName) {
        const resolved = await resolveCategory(categoryName, categories);
        if (!resolved.ok) {
          results.push({ name, image, status: "failed", message: resolved.message });
          continue;
        }
        categories = resolved.categories;
        if (resolved.categoryId !== current.categoryId) categoryId = resolved.categoryId;
      }
      try {
        const updated = await updateProduct(current.id, {
          name: current.name,
          priceKobo,
          imageFile: objectPath,
          categoryId,
        });
        if (!updated) {
          results.push({ name, image, status: "failed", message: "That product is no longer in the shop." });
          continue;
        }
        products = products.map((product) => (product.id === updated.id ? updated : product));
        results.push({ name: updated.name, image, status: "updated", message: "Updated the photo." });
      } catch (error) {
        console.error("commitImportedProducts update failed", error);
        results.push({ name, image, status: "failed", message: "Could not update this product. Try again." });
      }
      continue;
    }

    let categoryId: string | null = null;
    if (categoryName) {
      const resolved = await resolveCategory(categoryName, categories);
      if (!resolved.ok) {
        results.push({ name, image, status: "failed", message: resolved.message });
        continue;
      }
      categories = resolved.categories;
      categoryId = resolved.categoryId;
    }

    try {
      const created = await createProduct({ name, priceKobo: priceRaw ? parsedPrice : null, imageFile: objectPath, categoryId });
      products = [...products, created];
      results.push({
        name,
        image,
        status: "created",
        message: created.priceKobo === null ? "Saved with Ask for price." : "Saved.",
      });
    } catch (error) {
      console.error("commitImportedProducts failed", error);
      results.push({ name, image, status: "failed", message: "Could not save this product. Try again." });
    }
  }

  return results;
}
