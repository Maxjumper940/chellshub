import fs from "node:fs";
import { createCategory, listCategories, type Category } from "@/lib/categories";
import { createProduct, listProducts } from "@/lib/products";
import { storageMode, PRODUCT_PHOTOS_BUCKET } from "@/lib/supabase/env";
import { isImportObjectPath, importObjectPath } from "@/lib/import-csv";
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
  status: "created" | "skipped" | "failed";
  message: string;
};

function pairKey(name: string, imageFile: string): string {
  return `${name.trim().toLowerCase()}\n${imageFile.toLowerCase()}`;
}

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

export async function commitImportedProducts(rows: readonly ImportCommitInput[]): Promise<ImportCommitResult[]> {
  const products = await listProducts();
  const existing = new Set(products.map((product) => pairKey(product.name, product.imageFile)));
  let categories: Category[] = await listCategories();
  const results: ImportCommitResult[] = [];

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
    if (existing.has(pairKey(name, objectPath))) {
      results.push({ name, image, status: "skipped", message: "Already imported." });
      continue;
    }

    const priceRaw = row.price.trim();
    let priceKobo: number | null = null;
    if (priceRaw) {
      priceKobo = nairaToKobo(priceRaw);
      if (priceKobo === null) {
        results.push({ name, image, status: "failed", message: "That price is not a naira amount." });
        continue;
      }
    }

    let categoryId: string | null = null;
    const categoryName = row.category.trim();
    if (categoryName) {
      if (!parseCategoryName(categoryName)) {
        results.push({ name, image, status: "failed", message: "Category names can be up to 40 characters." });
        continue;
      }
      const found = categories.find((category) => category.name.toLowerCase() === categoryName.toLowerCase());
      if (found) {
        categoryId = found.id;
      } else {
        const created = await createCategory(categoryName);
        if (!created.ok) {
          categories = await listCategories();
          const again = categories.find((category) => category.name.toLowerCase() === categoryName.toLowerCase());
          if (!again) {
            results.push({ name, image, status: "failed", message: created.message });
            continue;
          }
          categoryId = again.id;
        } else {
          categoryId = created.category.id;
          categories = [...categories, created.category];
        }
      }
    }

    if (!(await imageIsStored(objectPath))) {
      results.push({ name, image, status: "failed", message: "That photo is not in storage yet. Upload it and try again." });
      continue;
    }

    try {
      await createProduct({ name, priceKobo, imageFile: objectPath, categoryId });
      existing.add(pairKey(name, objectPath));
      results.push({
        name,
        image,
        status: "created",
        message: priceKobo === null ? "Saved with Ask for price." : "Saved.",
      });
    } catch (error) {
      console.error("commitImportedProducts failed", error);
      results.push({ name, image, status: "failed", message: "Could not save this product. Try again." });
    }
  }

  return results;
}
