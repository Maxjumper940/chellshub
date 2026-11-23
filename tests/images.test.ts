import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { isSafeImageFile, sniffImage, storePhoto, svgIsUnsafe } from "../src/lib/images.ts";
import { resetDbForTests } from "../src/lib/db.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-images-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe("images", () => {
  test("recognises real photo types and rejects other files", () => {
    assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), "jpg");
    assert.equal(
      sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
      "png",
    );
    assert.equal(sniffImage(Buffer.from("GIF89a", "ascii")), "gif");
    const webp = Buffer.alloc(12);
    webp.write("RIFF", 0, "ascii");
    webp.write("WEBP", 8, "ascii");
    assert.equal(sniffImage(webp), "webp");
    assert.equal(sniffImage(Buffer.from("<svg></svg>")), null);
    assert.equal(sniffImage(Buffer.from("hello")), null);
    assert.equal(svgIsUnsafe("<svg><script>alert(1)</script></svg>"), true);
    assert.equal(svgIsUnsafe('<svg onload="alert(1)"></svg>'), true);
    assert.equal(svgIsUnsafe(fs.readFileSync(path.join(process.cwd(), "seed/images/ankara-tote.svg"), "utf8")), false);
  });

  test("only allows stored filenames, not paths", () => {
    assert.equal(isSafeImageFile("ankara-tote.svg"), true);
    assert.equal(isSafeImageFile(`${crypto.randomUUID()}.jpg`), true);
    assert.equal(isSafeImageFile("../secret.jpg"), false);
    assert.equal(isSafeImageFile("folder/photo.jpg"), false);
    assert.equal(isSafeImageFile("photo.svg.exe"), false);
  });

  test("saves a jpeg and refuses a fake photo", async () => {
    const jpeg = new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])], "phone.jpg", {
      type: "image/jpeg",
    });
    const saved = await storePhoto(jpeg);
    assert.ok("file" in saved);
    if ("file" in saved) {
      assert.equal(fs.existsSync(path.join(temp, "uploads", saved.file)), true);
    }

    const text = new File([Uint8Array.from(Buffer.from("not a photo"))], "notes.txt", {
      type: "text/plain",
    });
    const rejected = await storePhoto(text);
    assert.deepEqual(rejected, { error: "Please use a JPG, PNG, WEBP, or GIF photo." });
  });
});
