import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { loadEnv } from "./load-env.mjs";

loadEnv();

const connectionString = (process.env.SUPABASE_DB_URL ?? "").trim();
if (!connectionString) {
  console.error("Set SUPABASE_DB_URL to the Postgres connection string from Supabase, then run npm run db:setup again.");
  process.exit(1);
}

const file = path.join("supabase", "migrations", "20261019120000_init.sql");
const sql = fs.readFileSync(file, "utf8");
const local = /localhost|127\.0\.0\.1/.test(connectionString);
const client = new pg.Client({
  connectionString,
  ssl: local ? undefined : { rejectUnauthorized: false },
});

await client.connect();
try {
  await client.query(sql);
} finally {
  await client.end();
}

console.log("Supabase is ready: tables, order function, and the public product-photos bucket.");
