import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
import { formatLagosTime, createOrder, listOrders, orderCodeExists, orderStatusByCode, parseCartLines, setOrderStatus } from "../src/lib/orders.ts";
import { listProducts, updateProduct } from "../src/lib/products.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-orders-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe("orders", { concurrency: 1 }, () => {
  test("stores the shop price at checkout and lets the owner update status", async () => {
    const product = (await listProducts())[0];
    assert.ok(product);
    assert.ok(product.priceKobo !== null);
    if (product.priceKobo === null) return;
    const saved = await createOrder({
      customerName: "Ada",
      phone: "08031234567",
      address: "12 Admiralty Way",
      city: "Lekki, Lagos",
      notes: "Blue gate",
      lines: [{ productId: product.id, quantity: 2 }],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;

    assert.equal(saved.totalKobo, product.priceKobo * 2);
    assert.equal(await orderCodeExists(saved.code), true);
    assert.match(saved.code, /^CH-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);

    await updateProduct(product.id, { name: product.name, priceKobo: product.priceKobo + 500 });
    const order = (await listOrders())[0];
    assert.ok(order);
    assert.equal(order?.code, saved.code);
    assert.equal(order?.status, "pending");
    assert.equal(order?.phone, "08031234567");
    assert.equal(order?.address, "12 Admiralty Way");
    assert.equal(order?.city, "Lekki, Lagos");
    assert.equal(order?.paymentStatus, "offline");
    assert.equal(order?.paymentProvider, "");
    assert.equal(await orderStatusByCode(saved.code), "pending");
    assert.equal(order?.items[0]?.unitPriceKobo, product.priceKobo);
    assert.equal(order?.items[0]?.quantity, 2);
    assert.equal(order?.totalKobo, product.priceKobo * 2);

    assert.equal(await setOrderStatus(order.id, "confirmed"), true);
    assert.equal((await listOrders())[0]?.status, "confirmed");
    assert.equal(await setOrderStatus(order.id, "done"), true);
    assert.equal((await listOrders())[0]?.status, "done");
  });

  test("refuses a product that is not in the shop and ignores a bad cart", async () => {
    const missing = await createOrder({
      customerName: "Ada",
      phone: "08031234567",
      address: "12 Admiralty Way",
      city: "Lekki, Lagos",
      notes: "",
      lines: [{ productId: crypto.randomUUID(), quantity: 1 }],
    });
    assert.equal(missing.ok, false);
    assert.equal(parseCartLines("[]"), null);
    assert.equal(parseCartLines("{"), null);
    assert.equal(formatLagosTime("2026-01-15T10:30:00.000Z"), "15 Jan 2026, 11:30");
  });

  test("refuses an item that has no price yet", async () => {
    const product = (await listProducts())[0];
    assert.ok(product);
    const price = product.priceKobo;
    assert.equal(typeof price, "number");
    await updateProduct(product.id, { name: product.name, priceKobo: null });
    const saved = await createOrder({
      customerName: "Ada",
      phone: "08031234567",
      address: "12 Admiralty Way",
      city: "Lekki, Lagos",
      notes: "",
      lines: [{ productId: product.id, quantity: 1 }],
    });
    assert.equal(saved.ok, false);
    if (!saved.ok) assert.match(saved.message, /no price yet/);
    await updateProduct(product.id, { name: product.name, priceKobo: price });
  });
});