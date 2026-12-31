#!/usr/bin/env node
// Encrypted backup and restore of the shop's Supabase tables and product photos.
//   node scripts/backup-supabase.mjs export|inspect|restore <file>
// Restoring into a hosted Supabase project also needs --confirm-restore=<project-host>.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

// Parents come before the tables that refer to them. Login attempts are temporary and are not saved.
export const BACKUP_TABLES = {
  categories: "id",
  products: "id",
  orders: "id",
  order_items: "id",
  helpers: "id",
  reviews: "id",
  app_meta: "key",
};
const BUCKET = "product-photos";
const MAGIC = Buffer.from("CHBACKUP1");

function clean(v) { return (v ?? "").trim().replace(/^["']|["']$/g, ""); }

function key() {
  const p = process.env.BACKUP_PASSPHRASE || "";
  if (p.length < 16) throw new Error("Set BACKUP_PASSPHRASE to a long passphrase (at least 16 characters).");
  return p;
}
function seal(data) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(key(), salt, 32), iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
function validPhoto(p) {
  return typeof p === "string" && p.length > 0 && !p.startsWith("/") &&
    p.split("/").every((x) => x && x !== "." && x !== "..") && !p.includes("\\");
}
function readBackup(file) {
  const buf = fs.readFileSync(file), n = MAGIC.length;
  if (buf.length < n + 44 || !buf.subarray(0, n).equals(MAGIC)) throw new Error("Not a ChellsHub backup file.");
  const salt = buf.subarray(n, n + 16), iv = buf.subarray(n + 16, n + 28), tag = buf.subarray(n + 28, n + 44);
  const d = crypto.createDecipheriv("aes-256-gcm", crypto.scryptSync(key(), salt, 32), iv);
  d.setAuthTag(tag);
  let data;
  try {
    data = JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(n + 44)), d.final()])).toString("utf8"));
  } catch {
    throw new Error("Cannot decrypt backup: wrong passphrase or damaged file.");
  }
  if (data.format !== "chellshub-supabase-1" || !data.tables || !Array.isArray(data.photos))
    throw new Error("Unknown backup format.");
  if (Object.keys(data.tables).sort().join() !== Object.keys(BACKUP_TABLES).sort().join())
    throw new Error("Backup tables do not match this shop.");
  for (const t of Object.keys(BACKUP_TABLES))
    if (!Array.isArray(data.tables[t])) throw new Error("Invalid table in backup: " + t);
  for (const p of data.photos)
    if (!validPhoto(p.path) || typeof p.data !== "string") throw new Error("Invalid photo in backup.");
  return data;
}

function connect() {
  const base = clean(process.env.SUPABASE_URL).replace(/\/+$/, "");
  const secret = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!base || !secret) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const url = new URL(base);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
    throw new Error("SUPABASE_URL must use HTTPS.");
  const headers = { apikey: secret };
  if (!secret.startsWith("sb_secret_")) headers.Authorization = "Bearer " + secret;

  async function call(method, route, body, extra = {}) {
    const binary = Buffer.isBuffer(body);
    const r = await fetch(base + route, {
      method,
      headers: {
        ...headers,
        ...(body !== undefined && !binary ? { "Content-Type": "application/json" } : {}),
        ...extra,
      },
      body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
      redirect: "error",
    });
    if (!r.ok) throw new Error("Supabase " + method + " " + route.split("?")[0] + " failed (HTTP " + r.status + ").");
    return r;
  }
  return { call, local, host: url.host };
}
const photoPath = (p) => p.split("/").map(encodeURIComponent).join("/");

async function readTable(c, table, limitOnly = false) {
  const rows = [];
  if (limitOnly) {
    const r = await c.call("GET", "/rest/v1/" + table + "?select=*&limit=1");
    return r.json();
  }
  for (;;) {
    const q = new URLSearchParams({
      select: "*", order: BACKUP_TABLES[table] + ".asc", limit: "500", offset: String(rows.length),
    });
    const page = await (await c.call("GET", "/rest/v1/" + table + "?" + q)).json();
    if (!Array.isArray(page)) throw new Error("Unexpected response for " + table);
    if (page.length === 0) return rows;
    rows.push(...page);
  }
}

async function listPhotos(c, prefix = "") {
  const files = [];
  let offset = 0;
  for (;;) {
    const page = await (await c.call("POST", "/storage/v1/object/list/" + BUCKET, {
      prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" },
    })).json();
    if (!Array.isArray(page)) throw new Error("Unexpected response while listing photos.");
    if (page.length === 0) break;
    offset += page.length;
    for (const item of page) {
      const p = prefix ? prefix + "/" + item.name : item.name;
      if (!validPhoto(p)) throw new Error("Unexpected photo path in storage.");
      if (item.id == null) files.push(...await listPhotos(c, p));
      else files.push({ path: p, type: item.metadata?.mimetype || "application/octet-stream" });
    }
  }
  return files;
}

async function main() {
  const [cmd, file, ...args] = process.argv.slice(2);
  if (!["export", "inspect", "restore"].includes(cmd) || !file)
    throw new Error("Usage: node scripts/backup-supabase.mjs export|inspect|restore <file> [--confirm-restore=<project-host>]");

  if (cmd === "inspect") {
    const b = readBackup(file);
    console.log(JSON.stringify({
      createdAt: b.createdAt,
      tables: Object.fromEntries(Object.entries(b.tables).map(([t, rows]) => [t, rows.length])),
      photos: b.photos.length,
    }, null, 2));
    return;
  }
  if (cmd === "export") {
    key();
    if (fs.existsSync(file)) throw new Error("Output file already exists; choose a new file name.");
    const c = connect();
    const tables = {};
    for (const t of Object.keys(BACKUP_TABLES)) tables[t] = await readTable(c, t);
    const photos = [];
    for (const p of await listPhotos(c)) {
      const r = await c.call("GET", "/storage/v1/object/authenticated/" + BUCKET + "/" + photoPath(p.path));
      photos.push({ ...p, data: Buffer.from(await r.arrayBuffer()).toString("base64") });
    }
    const data = { format: "chellshub-supabase-1", createdAt: new Date().toISOString(), tables, photos };
    const encrypted = seal(zlib.gzipSync(Buffer.from(JSON.stringify(data))));
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true, mode: 0o700 });
    fs.writeFileSync(file, encrypted, { flag: "wx", mode: 0o600 });
    console.log("Saved encrypted backup: " + Object.values(tables).reduce((n, rows) => n + rows.length, 0) + " rows and " + photos.length + " photos.");
    return;
  }

  const b = readBackup(file);
  const c = connect();
  if (!c.local && !args.includes("--confirm-restore=" + c.host))
    throw new Error("Restore refused. Repeat with --confirm-restore=" + c.host + " only if this is intended.");
  for (const t of Object.keys(BACKUP_TABLES)) {
    if ((await readTable(c, t, true)).length)
      throw new Error("Restore target is not empty (" + t + "). Nothing was changed.");
  }
  if ((await listPhotos(c)).length)
    throw new Error("Restore target already has photos. Nothing was changed.");

  for (const t of Object.keys(BACKUP_TABLES)) {
    const rows = b.tables[t];
    for (let i = 0; i < rows.length; i += 100)
      await c.call("POST", "/rest/v1/" + t, rows.slice(i, i + 100), { Prefer: "return=minimal" });
  }
  for (const p of b.photos) {
    await c.call("POST", "/storage/v1/object/" + BUCKET + "/" + photoPath(p.path), Buffer.from(p.data, "base64"), {
      "Content-Type": p.type || "application/octet-stream",
      "x-upsert": "false",
    });
  }
  console.log("Restored encrypted backup.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
