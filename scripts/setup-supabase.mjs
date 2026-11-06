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

const dir = path.join("supabase", "migrations");
const files = fs
  .readdirSync(dir)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const local = /localhost|127\.0\.0\.1/.test(connectionString);
const client = new pg.Client({
  connectionString,
  ssl: local ? undefined : { rejectUnauthorized: false },
});

await client.connect();
try {
  for (const name of files) {
    await client.query(fs.readFileSync(path.join(dir, name), "utf8"));
    console.log(`Applied ${name}`);
  }
} finally {
  await client.end();
}

console.log("Supabase is ready: tables, helpers, payments, order functions, and the public product-photos bucket.");
