import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
import { ASK_PRICE_LABEL } from "../src/lib/money.ts";
import { createProduct, listProducts, removeProduct, updateProduct } from "../src/lib/products.ts";
import { storePhoto } from "../src/lib/images.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-products-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

async function sampleJpeg(): Promise<string> {
  const saved = await storePhoto(
    new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])], "item.jpg", { type: "image/jpeg" }),
  );
  if (!("file" in saved)) throw new Error(saved.error);
  return saved.file;
}

describe("products", { concurrency: 1 }, () => {
  test("seeds sample products once, then keeps owner changes", async () => {
    const seeded = await listProducts();
    assert.equal(seeded.length, 4);
    assert.ok(seeded.every((product) => product.isSample));
    assert.deepEqual(
      seeded.map((product) => product.name).sort(),
      ["Ankara tote bag", "Raw shea butter", "Woven market basket", "Zobo drink blend"],
    );
    assert.equal(seeded.find((product) => product.name === "Ankara tote bag")?.priceLabel, "₦8,500");
    assert.equal(fs.existsSync(path.join(temp, "uploads", "ankara-tote.svg")), true);

    resetDbForTests();
    assert.equal((await listProducts()).length, 4);

    const imageFile = await sampleJpeg();
    const created = await createProduct({ name: "Palm oil, 1 litre", priceKobo: 450000, imageFile });
    assert.equal(created.isSample, false);
    assert.equal(created.priceLabel, "₦4,500");
    assert.equal((await listProducts())[0]?.name, "Palm oil, 1 litre");

    const updated = await updateProduct(created.id, { name: "Palm oil, 2 litres", priceKobo: 800000 });
    assert.equal(updated?.name, "Palm oil, 2 litres");
    assert.equal(updated?.priceLabel, "₦8,000");
    assert.equal(updated?.isSample, false);
    assert.equal(fs.existsSync(path.join(temp, "uploads", imageFile)), true);

    assert.equal(await removeProduct(created.id), true);
    assert.equal(fs.existsSync(path.join(temp, "uploads", imageFile)), false);
    assert.equal((await listProducts()).some((product) => product.id === created.id), false);

    for (const product of await listProducts()) await removeProduct(product.id);
    assert.equal((await listProducts()).length, 0);

    resetDbForTests();
    assert.equal((await listProducts()).length, 0);
  });

  test("stores a product with no price and migrates an older database", async () => {
    resetDbForTests();
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(path.join(temp, `chellshub.sqlite${suffix}`), { force: true });
    }
    const { DatabaseSync } = await import("node:sqlite");
    const database = new DatabaseSync(path.join(temp, "chellshub.sqlite"));
    database.exec(`
      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        price_kobo INTEGER NOT NULL CHECK (price_kobo >= 0),
        image_file TEXT NOT NULL,
        is_sample INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;
      CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      INSERT INTO app_meta (key, value) VALUES ('seeded', '1');
      INSERT INTO products (id, name, price_kobo, image_file, is_sample, created_at, updated_at)
      VALUES ('11111111-1111-4111-8111-111111111111', 'Old bowl', 100, 'old.jpg', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
    `);
    database.close();

    const found = (await listProducts()).find((item) => item.name === "Old bowl");
    assert.ok(found);
    assert.equal(found.priceLabel, "₦1");
    const cleared = await updateProduct(found.id, { name: found.name, priceKobo: null });
    assert.equal(cleared?.priceKobo, null);
    assert.equal(cleared?.priceLabel, ASK_PRICE_LABEL);

    const imageFile = await sampleJpeg();
    const created = await createProduct({ name: "No price yet", priceKobo: null, imageFile });
    assert.equal(created.priceKobo, null);
    assert.equal(created.priceLabel, ASK_PRICE_LABEL);
  });
});
