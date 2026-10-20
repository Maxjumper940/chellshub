import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { NextRequest } from "next/server.js";
import { resetDbForTests } from "../src/lib/db.ts";
import { claimReceipt, createOrder, getOrderByCode, listOrdersForEmail, setOrderStatus } from "../src/lib/orders.ts";
import { assessPayment, koboToNairaString, nairaAmountToKobo } from "../src/lib/payments/assess.ts";
import { flutterwaveHashMatches, paystackSignature, paystackSignatureMatches } from "../src/lib/payments/signature.ts";
import { listProducts } from "../src/lib/products.ts";
import { POST as flutterwaveWebhook } from "../src/app/api/payments/flutterwave/webhook/route.ts";
import { POST as paystackWebhook } from "../src/app/api/payments/paystack/webhook/route.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-payments-"));
process.env.DATA_DIR = temp;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.VERCEL;
delete process.env.RESEND_API_KEY;
delete process.env.EMAIL_FROM;

const originalFetch = globalThis.fetch;

after(() => {
  globalThis.fetch = originalFetch;
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe("payment checks", { concurrency: 1 }, () => {
  test("checks the Paystack signature and the Flutterwave hash", () => {
    const body = '{"event":"charge.success","data":{"reference":"CH-K4M9QX"}}';
    const secret = "sk_test_example";
    const signature = paystackSignature(body, secret);
    assert.equal(paystackSignatureMatches(body, signature, secret), true);
    assert.equal(paystackSignatureMatches(body, signature.toUpperCase(), secret), true);
    assert.equal(paystackSignatureMatches(body, signature, "sk_test_other"), false);
    assert.equal(paystackSignatureMatches(`${body} `, signature, secret), false);
    assert.equal(paystackSignatureMatches(body, "", secret), false);
    assert.equal(paystackSignatureMatches(body, signature, ""), false);

    assert.equal(flutterwaveHashMatches("shop-hash", "shop-hash"), true);
    assert.equal(flutterwaveHashMatches(" shop-hash ", "shop-hash"), true);
    assert.equal(flutterwaveHashMatches("shop-hash", "other-hash"), false);
    assert.equal(flutterwaveHashMatches("", "shop-hash"), false);
    assert.equal(flutterwaveHashMatches("shop-hash", ""), false);
  });

  test("rejects a charge when the amount, currency, or reference does not match", () => {
    const order = {
      code: "CH-K4M9QX",
      totalKobo: 850000,
      paymentProvider: "paystack",
      paymentStatus: "awaiting_payment",
    };
    const charge = { provider: "paystack" as const, reference: order.code, amountKobo: 850000, currency: "NGN" };
    assert.deepEqual(assessPayment(order, charge), { ok: true, alreadyPaid: false });
    assert.deepEqual(assessPayment(order, { ...charge, amountKobo: 850001 }), { ok: false, reason: "amount" });
    assert.deepEqual(assessPayment(order, { ...charge, currency: "USD" }), { ok: false, reason: "currency" });
    assert.deepEqual(assessPayment(order, { ...charge, reference: "CH-OTHER1" }), { ok: false, reason: "reference" });
    assert.deepEqual(assessPayment(order, { ...charge, provider: "flutterwave" }), { ok: false, reason: "provider" });
    assert.deepEqual(assessPayment({ ...order, paymentStatus: "paid" }, charge), { ok: true, alreadyPaid: true });
    assert.equal(nairaAmountToKobo("8500.00"), 850000);
    assert.equal(nairaAmountToKobo(8500.001), null);
    assert.equal(koboToNairaString(850050), "8500.50");
  });

  test("refuses a signed webhook when the verified amount does not match, then accepts the real amount once", async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_example";
    process.env.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-example";
    process.env.FLUTTERWAVE_WEBHOOK_HASH = "shop-hash";

    const product = (await listProducts())[0];
    assert.ok(product);
    const saved = await createOrder({
      customerName: "Ada",
      phone: "08031234567",
      notes: "Blue gate",
      customerEmail: "ada@gmail.com",
      paymentProvider: "paystack",
      lines: [{ productId: product.id, quantity: 1 }],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;
    assert.equal(await setOrderStatus(saved.id, "confirmed"), false);

    const other = await createOrder({
      customerName: "Bola",
      phone: "08039876543",
      notes: "",
      customerEmail: "bola@gmail.com",
      paymentProvider: "flutterwave",
      lines: [{ productId: product.id, quantity: 1 }],
    });
    assert.equal(other.ok, true);
    if (!other.ok) return;

    const body = JSON.stringify({ event: "charge.success", data: { reference: saved.code } });
    const signature = paystackSignature(body, "sk_test_example");
    const bad = await paystackWebhook(
      new NextRequest("https://chellshub.vercel.app/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": "not-the-signature" },
        body,
      }),
    );
    assert.equal(bad.status, 401);
    assert.equal((await getOrderByCode(saved.code))?.paymentStatus, "awaiting_payment");

    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.includes("api.paystack.co/transaction/verify/")) {
        return new Response(
          JSON.stringify({
            data: { status: "success", amount: saved.totalKobo - 100, currency: "NGN", reference: saved.code },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("unexpected", { status: 500 });
    };

    const mismatched = await paystackWebhook(
      new NextRequest("https://chellshub.vercel.app/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": signature },
        body,
      }),
    );
    assert.equal(mismatched.status, 200);
    const waiting = await getOrderByCode(saved.code);
    assert.equal(waiting?.paymentStatus, "awaiting_payment");
    assert.equal(waiting?.paidAt, "");

    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.includes("api.paystack.co/transaction/verify/")) {
        return new Response(
          JSON.stringify({
            data: { status: "success", amount: saved.totalKobo, currency: "NGN", reference: saved.code },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("unexpected", { status: 500 });
    };

    const paid = await paystackWebhook(
      new NextRequest("https://chellshub.vercel.app/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": signature },
        body,
      }),
    );
    assert.equal(paid.status, 200);
    const order = await getOrderByCode(saved.code);
    assert.equal(order?.paymentStatus, "paid");
    assert.equal(order?.paymentProvider, "paystack");
    assert.equal(order?.paymentReference, saved.code);
    assert.ok(order?.receiptSentAt);

    const again = await paystackWebhook(
      new NextRequest("https://chellshub.vercel.app/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": signature },
        body,
      }),
    );
    assert.equal(again.status, 200);
    assert.equal((await getOrderByCode(saved.code))?.receiptSentAt, order?.receiptSentAt);
    assert.equal(await claimReceipt(saved.id), null);

    const waveBody = JSON.stringify({ data: { status: "successful", tx_ref: other.code } });
    const waveBad = await flutterwaveWebhook(
      new NextRequest("https://chellshub.vercel.app/api/payments/flutterwave/webhook", {
        method: "POST",
        headers: { "verif-hash": "wrong" },
        body: waveBody,
      }),
    );
    assert.equal(waveBad.status, 401);
    assert.equal((await getOrderByCode(other.code))?.paymentStatus, "awaiting_payment");

    const ada = await listOrdersForEmail("ada@gmail.com");
    const bola = await listOrdersForEmail("bola@gmail.com");
    assert.equal(ada.length, 1);
    assert.equal(ada[0]?.code, saved.code);
    assert.equal(bola.length, 1);
    assert.equal(bola[0]?.code, other.code);
    assert.equal((await listOrdersForEmail("nobody@gmail.com")).length, 0);
  });
});
