import { loadEnv } from "./load-env.mjs";

loadEnv();

if (!(process.env.SUPABASE_URL ?? "").trim() || !(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim()) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then run npm run seed again.");
  process.exit(1);
}

const { seedSupabase } = await import("../src/lib/supabase/seed.ts");
const result = await seedSupabase();
if (result.seeded) {
  console.log("Sample products and photos are in Supabase. Delete them in the owner page when you do not want them.");
} else {
  console.log("Samples were already loaded, or the shop already has products. Nothing new was added.");
}
