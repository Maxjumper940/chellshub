import fs from "node:fs";
import path from "node:path";
import { supabaseAdmin } from "@/lib/supabase/client";
import { uploadSeedPhoto } from "@/lib/supabase/photos";

type SeedProduct = {
  name: string;
  priceKobo: number;
  image: string;
};

let settled = false;

export async function seedSupabase(): Promise<{ seeded: boolean }> {
  if (settled) return { seeded: false };
  const supabase = supabaseAdmin();
  const { data: meta, error: metaError } = await supabase.from("app_meta").select("value").eq("key", "seeded").maybeSingle();
  if (metaError) throw new Error(metaError.message);
  if (meta?.value === "1") {
    settled = true;
    return { seeded: false };
  }

  const { count, error: countError } = await supabase.from("products").select("id", { count: "exact", head: true });
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) > 0) {
    const { error } = await supabase.from("app_meta").upsert({ key: "seeded", value: "1" });
    if (error) throw new Error(error.message);
    settled = true;
    return { seeded: false };
  }

  const seedPath = path.join(process.cwd(), "seed", "products.json");
  if (!fs.existsSync(seedPath)) {
    console.error("Sample products were not found, so the shop was not seeded. Run npm run seed where the seed folder is present.");
    return { seeded: false };
  }

  const products = JSON.parse(fs.readFileSync(seedPath, "utf8")) as SeedProduct[];
  const started = Date.now();
  for (const [index, product] of products.entries()) {
    if (!product.name || !Number.isInteger(product.priceKobo) || !product.image) {
      throw new Error("Sample product data is incomplete.");
    }
    const source = path.join(process.cwd(), "seed", "images", product.image);
    if (!fs.existsSync(source)) throw new Error(`Sample photo is missing: ${product.image}`);
    const objectPath = `samples/${product.image}`;
    await uploadSeedPhoto(objectPath, fs.readFileSync(source));
    const stamp = new Date(started - index * 1000).toISOString();
    const { error } = await supabase.from("products").insert({
      id: crypto.randomUUID(),
      name: product.name,
      price_kobo: product.priceKobo,
      image_file: objectPath,
      is_sample: true,
      created_at: stamp,
      updated_at: stamp,
    });
    if (error) throw new Error(error.message);
  }

  const { error: flagError } = await supabase.from("app_meta").upsert({ key: "seeded", value: "1" });
  if (flagError) throw new Error(flagError.message);
  settled = true;
  return { seeded: true };
}

export function resetSeedMemoryForTests(): void {
  settled = false;
}
