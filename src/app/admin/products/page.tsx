import type { Metadata } from "next";
import { AdminPanel } from "@/components/AdminPanel";
import { requireSection } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Products",
};

export default async function ProductsPage() {
  const access = await requireSection("products");
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);

  return (
    <div className="console-page console-narrow">
      <h1>Products</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Add a photo, a name, and a price in naira. A category is optional.
      </p>
      <AdminPanel products={products} categories={categories} />
    </div>
  );
}
