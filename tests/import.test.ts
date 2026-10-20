import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
import { previewImport, sniffImageBytes } from "../src/lib/import-csv.ts";
import { commitImportedProducts } from "../src/lib/import-products.ts";
import { writeLocalPhoto } from "../src/lib/sqlite/files.ts";
import { listProducts } from "../src/lib/products.ts";
import { getWhatsAppNumber, saveWhatsAppNumber } from "../src/lib/settings.ts";
import { askForPriceUrl, DEFAULT_WHATSAPP_NUMBER } from "../src/lib/whatsapp.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-import-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

const csv = `name,price,category,image
Ankara tote,8500,Bags,ankara.jpg
"Gold necklace, small",,Jewellery,necklace.png
Broken,,Cups,missing.jpg
Bad price,nope,Cups,ankara.jpg
`;

describe("product import", { concurrency: 1 }, () => {
  test("checks the CSV and skips a name and photo that already exist", async () => {
    const preview = previewImport(csv, [
      { name: "ankara.jpg", size: 120 },
      { name: "necklace.png", size: 80 },
    ]);
    assert.ok(!("error" in preview));
    if ("error" in preview) return;
    assert.equal(preview.rows[0]?.errors.length, 0);
    assert.equal(preview.rows[0]?.priceKobo, 850000);
    assert.equal(preview.rows[1]?.priceKobo, null);
    assert.equal(preview.rows[1]?.name, "Gold necklace, small");
    assert.match(preview.rows[2]?.errors.join(" ") ?? "", /Choose a photo named missing.jpg/);
    assert.match(preview.rows[3]?.errors.join(" ") ?? "", /naira/);

    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
    assert.equal(sniffImageBytes(jpeg), "jpg");
    const { importObjectPath } = await import("../src/lib/import-csv.ts");
    const objectPath = await importObjectPath("ankara.jpg");
    assert.ok(objectPath);
    writeLocalPhoto(objectPath, Buffer.from(jpeg));

    const first = await commitImportedProducts([
      { name: "Ankara tote", price: "8500", category: "Bags", image: "ankara.jpg" },
    ]);
    assert.equal(first[0]?.status, "created");
    assert.equal((await listProducts()).some((product) => product.name === "Ankara tote"), true);

    const again = await commitImportedProducts([
      { name: "Ankara tote", price: "8500", category: "Bags", image: "ankara.jpg" },
    ]);
    assert.equal(again[0]?.status, "skipped");
    assert.equal((await listProducts()).filter((product) => product.name === "Ankara tote").length, 1);
  });

  test("uses the default WhatsApp number until the owner saves one", async () => {
    assert.equal(await getWhatsAppNumber(), DEFAULT_WHATSAPP_NUMBER);
    assert.match(askForPriceUrl(DEFAULT_WHATSAPP_NUMBER, "Ankara tote"), /wa\.me\/2349067998885/);
    assert.match(decodeURIComponent(askForPriceUrl(DEFAULT_WHATSAPP_NUMBER, "Ankara tote")), /Ankara tote/);
    const saved = await saveWhatsAppNumber("08031234567");
    assert.equal(saved.ok, true);
    if (!saved.ok) return;
    assert.equal(await getWhatsAppNumber(), "08031234567");
    assert.equal((await saveWhatsAppNumber("nope")).ok, false);
  });
});