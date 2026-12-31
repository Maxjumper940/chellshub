import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

type Row = Record<string, unknown>;
const names = ["categories", "products", "orders", "order_items", "helpers", "reviews", "app_meta"];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chells-backup-"));
const file = path.join(dir, "shop.enc");
let tables: Record<string, Row[]> = {};
let photos = new Map<string, { data: Buffer; type: string }>();
let server: http.Server;
let base = "";

function reset() {
  tables = Object.fromEntries(names.map((n) => [n, []]));
  photos = new Map();
}

before(async () => {
  reset();
  server = http.createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const body = Buffer.concat(chunks);
      const url = new URL(req.url || "/", "http://localhost");
      const send = (status: number, value: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(value));
      };
      if (req.headers.apikey !== "local-test-key") return send(401, { error: "unauthorized" });
      const rest = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
      if (rest && tables[rest[1]]) {
        const t = rest[1];
        if (req.method === "GET") {
          const key = t === "app_meta" ? "key" : "id";
          const sorted = [...tables[t]].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
          const offset = Number(url.searchParams.get("offset") || 0);
          // Simulate a server that returns fewer rows than requested.
          const limit = Math.min(Number(url.searchParams.get("limit") || 1000), 40);
          return send(200, sorted.slice(offset, offset + limit));
        }
        if (req.method === "POST") {
          tables[t].push(...(JSON.parse(body.toString()) as Row[]));
          res.writeHead(201);
          return res.end();
        }
      }
      if (req.method === "POST" && url.pathname === "/storage/v1/object/list/product-photos") {
        const q = JSON.parse(body.toString()) as { prefix: string; offset: number };
        const prefix = q.prefix ? q.prefix + "/" : "";
        const found = new Map<string, Row>();
        for (const [p, v] of photos) {
          if (!p.startsWith(prefix)) continue;
          const restPath = p.slice(prefix.length).split("/");
          if (restPath.length > 1) found.set(restPath[0], { name: restPath[0], id: null });
          else found.set(restPath[0], { name: restPath[0], id: p, metadata: { mimetype: v.type } });
        }
        const list = [...found.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
        return send(200, list.slice(q.offset, q.offset + 100));
      }
      const down = "/storage/v1/object/authenticated/product-photos/";
      const up = "/storage/v1/object/product-photos/";
      if (req.method === "GET" && url.pathname.startsWith(down)) {
        const p = decodeURIComponent(url.pathname.slice(down.length));
        const v = photos.get(p);
        if (!v) return send(404, {});
        res.writeHead(200, { "Content-Type": v.type });
        return res.end(v.data);
      }
      if (req.method === "POST" && url.pathname.startsWith(up)) {
        const p = decodeURIComponent(url.pathname.slice(up.length));
        if (photos.has(p)) return send(409, {});
        photos.set(p, { data: body, type: String(req.headers["content-type"]) });
        return send(200, {});
      }
      return send(404, {});
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server address");
  base = "http://127.0.0.1:" + address.port;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dir, { recursive: true, force: true });
});

function run(args: string[], extra: Record<string, string> = {}): Promise<{ code: number | null; out: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/backup-supabase.mjs", ...args], {
      env: {
        PATH: process.env.PATH,
        SUPABASE_URL: base,
        SUPABASE_SERVICE_ROLE_KEY: "local-test-key",
        BACKUP_PASSPHRASE: "local-test-passphrase-only",
        ...extra,
      } as unknown as NodeJS.ProcessEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, out }));
  });
}

test("encrypted backup restores every shop table and photo", async () => {
  tables.categories.push({ id: "c1", name: "Hair" });
  for (let i = 0; i < 105; i++) tables.products.push({ id: "p" + String(i).padStart(3, "0"), name: "Product " + i, category_id: "c1" });
  tables.orders.push({ id: "o1", code: "CH-ABCDEF", customer_name: "Test Customer", phone: "000" });
  tables.order_items.push({ id: "i1", order_id: "o1", product_id: "p000", quantity: 2 });
  tables.helpers.push({ id: "h1", email: "helper@example.com" });
  tables.reviews.push({ id: "r1", product_id: "p000", rating: 5 });
  tables.app_meta.push({ key: "seeded", value: "1" });
  photos.set("main.png", { data: Buffer.from([1, 2, 3]), type: "image/png" });
  photos.set("samples/tote.svg", { data: Buffer.from("<svg/>"), type: "image/svg+xml" });
  const originalTables = structuredClone(tables);
  const originalPhotos = structuredClone([...photos]);

  let r = await run(["export", file]);
  assert.equal(r.code, 0, r.out);
  const saved = fs.readFileSync(file);
  assert.equal(saved.includes(Buffer.from("Test Customer")), false);

  r = await run(["restore", file]);
  assert.notEqual(r.code, 0);
  assert.match(r.out, /not empty/);

  reset();
  r = await run(["restore", file], { BACKUP_PASSPHRASE: "another-wrong-passphrase" });
  assert.notEqual(r.code, 0);
  assert.equal(tables.products.length, 0);

  r = await run(["restore", file], { SUPABASE_URL: "https://example.invalid" });
  assert.notEqual(r.code, 0);
  assert.match(r.out, /Restore refused/);

  r = await run(["restore", file]);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(tables, originalTables);
  const plain = (entries: [string, { data: Uint8Array; type: string }][]) =>
    entries.map(([p, v]) => ({ p, data: Array.from(v.data), type: v.type })).sort((a, b) => a.p.localeCompare(b.p));
  assert.deepEqual(plain([...photos]), plain(originalPhotos));

  const mod = (await import(pathToFileURL(path.resolve("scripts/backup-supabase.mjs")).href)) as {
    BACKUP_TABLES: Record<string, string>;
  };
  assert.deepEqual(Object.keys(mod.BACKUP_TABLES), names);
});
