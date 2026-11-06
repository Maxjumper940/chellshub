import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { NextRequest } from "next/server.js";
import { POST as flutterwaveWebhook } from "../src/app/api/payments/flutterwave/webhook/route.ts";
import { POST as paystackWebhook } from "../src/app/api/payments/paystack/webhook/route.ts";
import { resetDbForTests } from "../src/lib/db.ts";
import { claimReceipt, createOrder, getOrderByCode, listOrdersForEmail, setOrderStatus } from "../src/lib/orders.ts";
import { assessPayment, koboToNairaString, nairaAmountToKobo } from "../src/lib/payments/assess.ts";
import { configuredProviders, siteOrigin } from "../src/lib/payments/config.ts";
import { startFlutterwaveCheckout } from "../src/lib/payments/flutterwave.ts";
import { flutterwaveHashMatches, paystackSignature, paystackSignatureMatches } from "../src/lib/payments/signature.ts";
import { listProducts } from "../src/lib/products.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-payments-"));
process.env.DATA_DIR = temp;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.VERCEL;
delete process.env.RESEND_API_KEY;
delete process.env.EMAIL_FROM;

const originalFetch = globalThis.fetch;
const savedEnv = {
  paystack: process.env.PAYSTACK_SECRET_KEY,
  flutterwave: process.env.FLUTTERWAVE_SECRET_KEY,
  hash: process.env.FLUTTERWAVE_WEBHOOK_HASH,
  site: process.env.PUBLIC_SITE_URL,
};

function restoreEnv(name: keyof typeof savedEnv, key: string) {
  const value = savedEnv[name];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

after(() => {
  globalThis.fetch = originalFetch;
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
  restoreEnv("paystack", "PAYSTACK_SECRET_KEY");
  restoreEnv("flutterwave", "FLUTTERWAVE_SECRET_KEY");
  restoreEnv("hash", "FLUTTERWAVE_WEBHOOK_HASH");
  restoreEnv("site", "PUBLIC_SITE_URL");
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
      paymentProvider: "flutterwave",
      paymentStatus: "awaiting_payment",
    };
    const charge = { provider: "flutterwave" as const, reference: order.code, amountKobo: 850000, currency: "NGN" };
    assert.deepEqual(assessPayment(order, charge), { ok: true, alreadyPaid: false });
    assert.deepEqual(assessPayment(order, { ...charge, amountKobo: 850001 }), { ok: false, reason: "amount" });
    assert.deepEqual(assessPayment(order, { ...charge, currency: "USD" }), { ok: false, reason: "currency" });
    assert.deepEqual(assessPayment(order, { ...charge, reference: "CH-OTHER1" }), { ok: false, reason: "reference" });
    assert.deepEqual(assessPayment(order, { ...charge, provider: "paystack" }), { ok: false, reason: "provider" });
    assert.deepEqual(assessPayment({ ...order, paymentStatus: "paid" }, charge), { ok: true, alreadyPaid: true });
    assert.deepEqual(assessPayment({ ...order, paymentStatus: "offline" }, charge), { ok: false, reason: "missing" });
    assert.equal(nairaAmountToKobo("8500.00"), 850000);
    assert.equal(nairaAmountToKobo(8500.001), null);
    assert.equal(koboToNairaString(850050), "8500.50");
  });

  test("uses the live shop for payment return URLs and lists Flutterwave first", () => {
    process.env.PUBLIC_SITE_URL = "https://www.chellshub.com.ng/";
    process.env.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-example";
    process.env.PAYSTACK_SECRET_KEY = "sk_test_example";
    assert.equal(
      siteOrigin({ url: "https://chellshub.vercel.app/cart", headers: new Headers() }),
      "https://www.chellshub.com.ng",
    );
    assert.deepEqual(configuredProviders(), ["flutterwave", "paystack"]);
    delete process.env.FLUTTERWAVE_SECRET_KEY;
    assert.deepEqual(configuredProviders(), ["paystack"]);
    delete process.env.PAYSTACK_SECRET_KEY;
    delete process.env.PUBLIC_SITE_URL;
    assert.deepEqual(configuredProviders(), []);
  });

  test("starts a Flutterwave hosted checkout in naira", async () => {
    process.env.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-example";
    const sent: { body: Record<string, unknown> } = { body: {} };
    globalThis.fetch = async (input, init) => {
      assert.equal(String(input), "https://api.flutterwave.com/v3/payments");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer FLWSECK_TEST-example");
      sent.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ data: { link: "https://checkout.flutterwave.com/pay/chells" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const started = await startFlutterwaveCheckout({
      email: "ada@gmail.com",
      name: "Ada",
      phone: "08031234567",
      amountKobo: 850050,
      reference: "CH-K4M9QX",
      callbackUrl: "https://www.chellshub.com.ng/api/payments/flutterwave/callback",
    });
    assert.deepEqual(started, { ok: true, url: "https://checkout.flutterwave.com/pay/chells" });
    assert.equal(sent.body.tx_ref, "CH-K4M9QX");
    assert.equal(sent.body.amount, "8500.50");
    assert.equal(sent.body.currency, "NGN");
    assert.equal(sent.body.redirect_url, "https://www.chellshub.com.ng/api/payments/flutterwave/callback");
  });

  test("marks a Flutterwave order paid only when verify matches, and only once", async () => {
    process.env.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-example";
    process.env.FLUTTERWAVE_WEBHOOK_HASH = "shop-hash";
    delete process.env.PAYSTACK_SECRET_KEY;

    const product = (await listProducts())[0];
    assert.ok(product);
    const saved = await createOrder({
      customerName: "Ada",
      phone: "08031234567",
      address: "12 Admiralty Way",
      city: "Lekki, Lagos",
      notes: "Blue gate",
      customerEmail: "ada@gmail.com",
      paymentProvider: "flutterwave",
      lines: [{ productId: product.id, quantity: 1 }],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;
    assert.equal(await setOrderStatus(saved.id, "confirmed"), false);

    const body = JSON.stringify({ data: { status: "successful", tx_ref: saved.code } });
    const denied = await flutterwaveWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/flutterwave/webhook", {
        method: "POST",
        headers: { "verif-hash": "wrong" },
        body,
      }),
    );
    assert.equal(denied.status, 401);
    assert.equal((await getOrderByCode(saved.code))?.paymentStatus, "awaiting_payment");

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: { status: "successful", amount: (saved.totalKobo - 100) / 100, currency: "NGN", tx_ref: saved.code },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const mismatched = await flutterwaveWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/flutterwave/webhook", {
        method: "POST",
        headers: { "verif-hash": "shop-hash" },
        body,
      }),
    );
    assert.equal(mismatched.status, 200);
    assert.equal((await getOrderByCode(saved.code))?.paymentStatus, "awaiting_payment");

    globalThis.fetch = async (input) => {
      const url = new URL(String(input));
      assert.equal(url.origin + url.pathname, "https://api.flutterwave.com/v3/transactions/verify_by_reference");
      assert.equal(url.searchParams.get("tx_ref"), saved.code);
      return new Response(
        JSON.stringify({
          data: { status: "successful", amount: saved.totalKobo / 100, currency: "NGN", tx_ref: saved.code },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const paid = await flutterwaveWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/flutterwave/webhook", {
        method: "POST",
        headers: { "verif-hash": "shop-hash" },
        body,
      }),
    );
    assert.equal(paid.status, 200);
    const order = await getOrderByCode(saved.code);
    assert.equal(order?.paymentStatus, "paid");
    assert.equal(order?.paymentProvider, "flutterwave");
    assert.equal(order?.paymentReference, saved.code);
    assert.equal(order?.address, "12 Admiralty Way");
    assert.ok(order?.paidAt);
    assert.ok(order?.receiptSentAt);

    const again = await flutterwaveWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/flutterwave/webhook", {
        method: "POST",
        headers: { "verif-hash": "shop-hash" },
        body,
      }),
    );
    assert.equal(again.status, 200);
    assert.equal((await getOrderByCode(saved.code))?.receiptSentAt, order?.receiptSentAt);
    assert.equal(await claimReceipt(saved.id), null);
    assert.equal((await listOrdersForEmail("ada@gmail.com"))[0]?.code, saved.code);
    assert.equal((await listOrdersForEmail("nobody@gmail.com")).length, 0);
  });

  test("refuses a Paystack webhook with a bad signature and a short amount", async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_example";
    const product = (await listProducts())[0];
    assert.ok(product);
    const saved = await createOrder({
      customerName: "Bola",
      phone: "08039876543",
      address: "4 Bourdillon Road",
      city: "Ikoyi, Lagos",
      notes: "",
      customerEmail: "bola@gmail.com",
      paymentProvider: "paystack",
      lines: [{ productId: product.id, quantity: 1 }],
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;

    const body = JSON.stringify({ event: "charge.success", data: { reference: saved.code } });
    const denied = await paystackWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": "not-the-signature" },
        body,
      }),
    );
    assert.equal(denied.status, 401);
    assert.equal((await getOrderByCode(saved.code))?.paymentStatus, "awaiting_payment");

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: { status: "success", amount: saved.totalKobo - 100, currency: "NGN", reference: saved.code },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const mismatched = await paystackWebhook(
      new NextRequest("https://www.chellshub.com.ng/api/payments/paystack/webhook", {
        method: "POST",
        headers: { "x-paystack-signature": paystackSignature(body, "sk_test_example") },
        body,
      }),
    );
    assert.equal(mismatched.status, 200);
    assert.equal((await getOrderByCode(saved.code))?.paymentStatus, "awaiting_payment");
  });
});
