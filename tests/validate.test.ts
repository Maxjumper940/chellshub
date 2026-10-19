import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isUuid, parseProductName } from "../src/lib/validate.ts";

describe("product names", () => {
  test("trims and keeps a normal name", () => {
    assert.equal(parseProductName("  Hello   bag "), "Hello bag");
    assert.equal(parseProductName("Shea"), "Shea");
  });

  test("rejects empty, huge, and control-character names", () => {
    assert.equal(parseProductName("   "), null);
    assert.equal(parseProductName("a".repeat(81)), null);
    assert.equal(parseProductName("bad\nname"), null);
  });

  test("checks ids", () => {
    assert.equal(isUuid(crypto.randomUUID()), true);
    assert.equal(isUuid("not-an-id"), false);
    assert.equal(isUuid("../etc/passwd"), false);
  });
});
