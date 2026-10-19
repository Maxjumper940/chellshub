import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isUuid, parseCustomerName, parseNotes, parsePhone, parseProductName } from "../src/lib/validate.ts";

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

  test("accepts a phone number and delivery notes", () => {
    assert.equal(parseCustomerName(" Ada Lovelace "), "Ada Lovelace");
    assert.equal(parsePhone("0803 123 4567"), "08031234567");
    assert.equal(parsePhone("+234 803 123 4567"), "+2348031234567");
    assert.equal(parsePhone("123"), null);
    assert.equal(parsePhone("phone number"), null);
    assert.equal(parseNotes("Gate 2\nCall on arrival"), "Gate 2\nCall on arrival");
    assert.equal(parseNotes("x".repeat(401)), null);
    assert.equal(parseNotes("bad\u0000note"), null);
  });

  test("checks ids", () => {
    assert.equal(isUuid(crypto.randomUUID()), true);
    assert.equal(isUuid("not-an-id"), false);
    assert.equal(isUuid("../etc/passwd"), false);
  });
});
