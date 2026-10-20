import type { Metadata } from "next";
import { CategoryPanel } from "@/components/CategoryPanel";
import { requireSection } from "@/lib/auth";
import { listCategories } from "@/lib/categories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function CategoriesPage() {
  const access = await requireSection("products");
  const categories = await listCategories();

  return (
    <div className="console-page console-narrow">
      <h1>Categories</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. These chips show on the shop. Deleting one leaves its products
        in place.
      </p>
      <CategoryPanel categories={categories} />
    </div>
  );
}
