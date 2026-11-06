import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, test } from "node:test";
import { SECTION_IDS } from "../src/lib/sections.ts";
import { isStorageObjectPath, storageMode, supabasePhotoUrl } from "../src/lib/supabase/env.ts";

const previous = {
  url: process.env.SUPABASE_URL,
  key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  vercel: process.env.VERCEL,
};

function restore(name: "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY" | "VERCEL", value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  restore("SUPABASE_URL", previous.url);
  restore("SUPABASE_SERVICE_ROLE_KEY", previous.key);
  restore("VERCEL", previous.vercel);
});

describe("Supabase storage", { concurrency: 1 }, () => {
  test("uses SQLite only when Supabase is not configured", () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.VERCEL;
    assert.equal(storageMode(), "sqlite");
  });

  test("refuses to start on Vercel without both Supabase secrets", () => {
    process.env.VERCEL = "1";
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.throws(() => storageMode(), /SUPABASE_URL/);

    process.env.SUPABASE_URL = "https://example.supabase.co";
    assert.throws(() => storageMode(), /SUPABASE_SERVICE_ROLE_KEY/);
  });

  test("builds a public photo address and rejects unsafe object names", () => {
    process.env.SUPABASE_URL = "https://example.supabase.co/";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role";
    assert.equal(storageMode(), "supabase");
    assert.equal(
      supabasePhotoUrl("samples/ankara-tote.svg"),
      "https://example.supabase.co/storage/v1/object/public/product-photos/samples/ankara-tote.svg",
    );
    assert.equal(isStorageObjectPath("samples/ankara-tote.svg"), true);
    assert.equal(isStorageObjectPath(`${crypto.randomUUID()}.jpg`), true);
    assert.equal(isStorageObjectPath("../secret.jpg"), false);
    assert.equal(isStorageObjectPath("folder/photo.jpg"), false);
  });

  test("ships one SQL file that locks the tables and opens the photo bucket", () => {
    const sql = fs.readFileSync(path.join(process.cwd(), "supabase", "migrations", "20261019120000_init.sql"), "utf8");
    assert.match(sql, /create table if not exists public\.products/i);
    assert.match(sql, /create table if not exists public\.orders/i);
    assert.match(sql, /create table if not exists public\.order_items/i);
    assert.match(sql, /create table if not exists public\.login_attempts/i);
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /revoke all on table public\.products from anon, authenticated/i);
    assert.match(sql, /create or replace function public\.create_shop_order/i);
    assert.match(sql, /grant execute on function public\.create_shop_order[\s\S]*to service_role/i);
    assert.match(sql, /product-photos/);
    assert.match(sql, /product photos are public to read/);
  });

  test("ships a helpers migration that stays private to the service role", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261020000000_helpers.sql"),
      "utf8",
    );
    assert.match(sql, /create table if not exists public\.helpers/i);
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /revoke all on table public\.helpers from anon, authenticated/i);
    assert.match(sql, /grant all on table public\.helpers to service_role/i);
    const allowed = SECTION_IDS.map((id) => `'${id}'`).join(", ");
    assert.match(sql, new RegExp(allowed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  });

  test("ships a categories migration that keeps the table private and leaves products in place", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261020140000_categories.sql"),
      "utf8",
    );
    assert.match(sql, /create table if not exists public\.categories/i);
    assert.match(sql, /category_id uuid references public\.categories/i);
    assert.match(sql, /on delete set null/i);
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /revoke all on table public\.categories from anon, authenticated/i);
    assert.match(sql, /grant all on table public\.categories to service_role/i);
  });

  test("ships a migration that lets a product price be empty", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261020180000_optional_price.sql"),
      "utf8",
    );
    assert.match(sql, /alter column price_kobo drop not null/i);
    assert.match(sql, /price_kobo is null or price_kobo >= 0/i);
  });

  test("ships a migration for descriptions and private, moderated reviews", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261026120000_reviews.sql"),
      "utf8",
    );
    assert.match(sql, /add column if not exists description text not null default ''/i);
    assert.match(sql, /create table if not exists public\.reviews/i);
    assert.match(sql, /references public\.products \(id\) on delete cascade/i);
    assert.match(sql, /status in \('pending', 'approved'\)/i);
    assert.match(sql, /alter table public\.reviews enable row level security/i);
    assert.match(sql, /revoke all on table public\.reviews from anon, authenticated/i);
  });

  test("ships a payments migration for Flutterwave and Paystack", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261106120000_payments.sql"),
      "utf8",
    );
    assert.match(sql, /payment_status in \('offline', 'awaiting_payment', 'paid'\)/i);
    assert.match(sql, /payment_provider in \('', 'paystack', 'flutterwave'\)/i);
    assert.match(sql, /create or replace function public\.create_customer_order/i);
    assert.match(sql, /awaiting_payment/);
    assert.match(sql, /grant execute on function public\.create_customer_order[\s\S]*to service_role/i);
    assert.match(sql, /revoke all on function public\.create_customer_order[\s\S]*from anon, authenticated/i);
  });
});
