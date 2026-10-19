import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
import { formatLagosTime, createOrder, listOrders, orderCodeExists, parseCartLines, setOrderStatus } from "../src/lib/orders.ts";
import { listProducts, updateProduct } from "../src/lib/products.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-orders-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe("orders", { concurrency: 1 }, () => {
  test("stores the shop price at checkout and lets the owner update status", () => {
    const product = listProducts()[0];
    assert.ok(product);
    const saved = createOrder({
      customerName: "Ada",
      phone: "08031234567",
      notes: "Blue gate",
      lines: [{ productId: product.id, quantity: 2 }],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;

    assert.equal(saved.totalKobo, product.priceKobo * 2);
    assert.equal(orderCodeExists(saved.code), true);
    assert.match(saved.code, /^CH-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);

    updateProduct(product.id, { name: product.name, priceKobo: product.priceKobo + 500 });
    const order = listOrders()[0];
    assert.equal(order?.code, saved.code);
    assert.equal(order?.status, "pending");
    assert.equal(order?.phone, "08031234567");
    assert.equal(order?.items[0]?.unitPriceKobo, product.priceKobo);
    assert.equal(order?.items[0]?.quantity, 2);
    assert.equal(order?.totalKobo, product.priceKobo * 2);

    assert.equal(setOrderStatus(order.id, "confirmed"), true);
    assert.equal(listOrders()[0]?.status, "confirmed");
    assert.equal(setOrderStatus(order.id, "done"), true);
    assert.equal(listOrders()[0]?.status, "done");
  });

  test("refuses a product that is not in the shop and ignores a bad cart", () => {
    const missing = createOrder({
      customerName: "Ada",
      phone: "08031234567",
      notes: "",
      lines: [{ productId: crypto.randomUUID(), quantity: 1 }],
    });
    assert.equal(missing.ok, false);
    assert.equal(parseCartLines("[]"), null);
    assert.equal(parseCartLines("{"), null);
    assert.equal(formatLagosTime("2026-01-15T10:30:00.000Z"), "15 Jan 2026, 11:30");
  });
});