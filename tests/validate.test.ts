import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  isUuid,
  parseAddress,
  parseCategoryName,
  parseCity,
  parseCustomerName,
  parseEmailAddress,
  parseHelperName,
  parseNotes,
  parsePhone,
  parseProductName,
} from "../src/lib/validate.ts";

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

  test("accepts a delivery address and city", () => {
    assert.equal(parseAddress("  12   Admiralty Way "), "12 Admiralty Way");
    assert.equal(parseAddress("12"), null);
    assert.equal(parseAddress("a".repeat(201)), null);
    assert.equal(parseAddress("bad\naddress"), null);
    assert.equal(parseCity(" Lekki,  Lagos "), "Lekki, Lagos");
    assert.equal(parseCity("x"), null);
  });

  test("accepts a category name", () => {
    assert.equal(parseCategoryName("  Bags  "), "Bags");
    assert.equal(parseCategoryName(""), null);
    assert.equal(parseCategoryName("a".repeat(41)), null);
  });

  test("accepts a helper email and an optional name", () => {
    assert.equal(parseEmailAddress(" Ada@Gmail.com "), "ada@gmail.com");
    assert.equal(parseEmailAddress("not-an-email"), null);
    assert.equal(parseEmailAddress("a b@gmail.com"), null);
    assert.equal(parseHelperName("  Ada   Shop "), "Ada Shop");
    assert.equal(parseHelperName(""), "");
    assert.equal(parseHelperName("a".repeat(81)), null);
  });

  test("checks ids", () => {
    assert.equal(isUuid(crypto.randomUUID()), true);
    assert.equal(isUuid("not-an-id"), false);
    assert.equal(isUuid("../etc/passwd"), false);
  });
});
