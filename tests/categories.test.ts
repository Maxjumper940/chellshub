import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { createCategory, deleteCategory, listCategories, moveCategory, renameCategory, slugFromName } from "../src/lib/categories.ts";
import { resetDbForTests } from "../src/lib/db.ts";
import { listProducts, updateProduct } from "../src/lib/products.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-categories-"));
process.env.DATA_DIR = temp;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.VERCEL;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe("categories", { concurrency: 1 }, () => {
  test("builds a shareable slug", () => {
    assert.equal(slugFromName("  Handmade Bags "), "handmade-bags");
    assert.equal(slugFromName("!!!"), "category");
  });

  test("creates, renames, reorders, and deletes without removing products", async () => {
    const bags = await createCategory("Bags");
    const oils = await createCategory("Oils");
    const drinks = await createCategory("Drinks");
    assert.equal(bags.ok && oils.ok && drinks.ok, true);
    if (!bags.ok || !oils.ok || !drinks.ok) return;

    assert.equal(bags.category.slug, "bags");
    assert.deepEqual(
      (await listCategories()).map((category) => category.name),
      ["Bags", "Oils", "Drinks"],
    );

    const renamed = await renameCategory(bags.category.id, "Handmade bags");
    assert.equal(renamed.ok, true);
    if (!renamed.ok) return;
    assert.equal(renamed.category.slug, "bags");
    assert.deepEqual(await createCategory("handmade bags"), {
      ok: false,
      message: "There is already a category with that name.",
    });
    assert.equal((await createCategory("   ")).ok, false);

    const moved = await moveCategory(drinks.category.id, "up");
    assert.equal(moved.ok, true);
    assert.deepEqual(
      (await listCategories()).map((category) => category.slug),
      ["bags", "drinks", "oils"],
    );
    assert.equal((await moveCategory(bags.category.id, "up")).ok, false);

    const product = (await listProducts()).find((item) => item.name === "Ankara tote bag");
    assert.ok(product);
    assert.equal(product.categoryId, null);
    const updated = await updateProduct(product.id, {
      name: product.name,
      priceKobo: product.priceKobo,
      categoryId: bags.category.id,
    });
    assert.equal(updated?.categorySlug, "bags");
    assert.equal(updated?.categoryName, "Handmade bags");

    const removed = await deleteCategory(bags.category.id);
    assert.equal(removed.ok, true);
    const kept = (await listProducts()).find((item) => item.id === product.id);
    assert.ok(kept);
    assert.equal(kept.categoryId, null);
    assert.equal(kept.categoryName, null);
    assert.equal((await listCategories()).some((category) => category.id === bags.category.id), false);
  });
});
