import type { Metadata } from "next";
import { AdminPanel } from "@/components/AdminPanel";
import { CategoryPanel } from "@/components/CategoryPanel";
import { OwnerNav } from "@/components/OwnerNav";
import { requireSection } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your products",
};

export default async function AdminPage() {
  const access = await requireSection("products");
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">{access.kind === "owner" ? "Shop owner" : "Helper"}</p>
        <h1>Your products</h1>
        <p className="hint">Signed in as {access.email ?? access.username}</p>
        <OwnerNav current="products" sections={access.sections} showHelpers={access.kind === "owner"} />
        <p className="lede">
          Add a photo, a name, and a price in naira. A category is optional. The shop updates as soon as you save.
        </p>
        <CategoryPanel categories={categories} />
        <AdminPanel products={products} categories={categories} />
      </div>
    </main>
  );
}
