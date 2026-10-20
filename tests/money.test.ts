import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatNaira, formatShopPrice, koboToInput, nairaToKobo } from "../src/lib/money.ts";

describe("naira", () => {
  test("parses prices the owner might type", () => {
    assert.equal(nairaToKobo("1500"), 150000);
    assert.equal(nairaToKobo("1500.5"), 150050);
    assert.equal(nairaToKobo("1500.50"), 150050);
    assert.equal(nairaToKobo("₦8,500"), 850000);
    assert.equal(nairaToKobo("  2000 "), 200000);
    assert.equal(nairaToKobo("0"), 0);
    assert.equal(nairaToKobo("0.5"), 50);
    assert.equal(nairaToKobo("00.50"), 50);
  });

  test("rejects prices that are not naira amounts", () => {
    assert.equal(nairaToKobo(""), null);
    assert.equal(nairaToKobo("-1"), null);
    assert.equal(nairaToKobo("1.234"), null);
    assert.equal(nairaToKobo("abc"), null);
    assert.equal(nairaToKobo("1000000000"), null);
  });

  test("formats naira with the naira sign", () => {
    assert.equal(formatNaira(850000), "₦8,500");
    assert.equal(formatNaira(180050), "₦1,800.50");
    assert.equal(formatNaira(0), "₦0");
    assert.equal(formatNaira(5), "₦0.05");
    assert.equal(formatNaira(10), "₦0.10");
    assert.equal(formatShopPrice(716000), "₦7,160.00");
    assert.equal(formatShopPrice(5000), "₦50.00");
    assert.equal(formatShopPrice(180050), "₦1,800.50");
    assert.equal(formatShopPrice(0), "₦0.00");
    assert.equal(koboToInput(850000), "8500");
    assert.equal(koboToInput(850050), "8500.50");
  });
});
