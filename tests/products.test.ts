import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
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
});
