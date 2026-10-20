import type { Metadata } from "next";
import { AdminPanel } from "@/components/AdminPanel";
import { requireSection } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ price?: string }> }) {
  const access = await requireSection("products");
  const params = await searchParams;
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);

  return (
    <div className="console-page console-narrow">
      <h1>Products</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Add a photo and a name. Leave the price blank with “No price yet”
        when you do not know it yet. A category is optional.
      </p>
      <AdminPanel products={products} categories={categories} startUnpriced={params.price === "missing"} />
    </div>
  );
}
