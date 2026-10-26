import { storageMode } from "@/lib/supabase/env";

export type Product = {
  id: string;
  name: string;
  description: string;
  priceKobo: number | null;
  priceLabel: string;
  priceInput: string;
  imageFile: string;
  imageUrl: string;
  isSample: boolean;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductInput = {
  name: string;
  priceKobo: number | null;
  imageFile: string;
  categoryId?: string | null;
  description?: string;
};

export type ProductUpdate = {
  name: string;
  priceKobo: number | null;
  imageFile?: string;
  categoryId?: string | null;
  description?: string;
};

// Thrown by the Supabase store when the products table has no description column yet.
export class DescriptionNotReadyError extends Error {
  constructor() {
    super("Product descriptions need the latest database update.");
    this.name = "DescriptionNotReadyError";
  }
}

export async function listProducts(): Promise<Product[]> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/products");
    return store.listProducts();
  }
  const store = await import("@/lib/sqlite/products");
  return store.listProducts();
}

export async function getProduct(id: string): Promise<Product | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/products");
    return store.getProduct(id);
  }
  const store = await import("@/lib/sqlite/products");
  return store.getProduct(id);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/products");
    return store.createProduct(input);
  }
  const store = await import("@/lib/sqlite/products");
  return store.createProduct(input);
}

export async function updateProduct(id: string, input: ProductUpdate): Promise<Product | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/products");
    return store.updateProduct(id, input);
  }
  const store = await import("@/lib/sqlite/products");
  return store.updateProduct(id, input);
}

export async function removeProduct(id: string): Promise<boolean> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/products");
    return store.removeProduct(id);
  }
  const store = await import("@/lib/sqlite/products");
  return store.removeProduct(id);
}
