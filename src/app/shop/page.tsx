import type { Metadata } from "next";
import { CategoryChips } from "@/components/CategoryChips";
import { EmptyState } from "@/components/EmptyState";
import { ProductGrid } from "@/components/ProductGrid";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop",
  description: "Everything currently for sale at ChellsHub, with prices in Nigerian naira.",
};

function countLabel(count: number): string {
  if (count === 0) return "No products in this view";
  if (count === 1) return "1 product";
  return `${count} products`;
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const params = await searchParams;
  const requested = (params.category ?? "").trim().toLowerCase();
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);
  const active = requested && requested !== "all" ? categories.find((category) => category.slug === requested) ?? null : null;
  const unknown = Boolean(requested && requested !== "all" && !active);
  const visible = active ? products.filter((product) => product.categoryId === active.id) : unknown ? [] : products;
  const cards = visible.map((product) => ({
    id: product.id,
    name: product.name,
    priceLabel: product.priceLabel,
    imageUrl: product.imageUrl,
    categoryName: product.categoryName,
  }));

  return (
    <main id="content" className="page">
      <div className="wrap">
        <p className="eyebrow">ChellsHub</p>
        <h1>Shop</h1>
        <p className="lede">
          Everything currently for sale. Prices are in Nigerian naira (₦). Pick a category, add items to your cart, then
          leave your name and phone. Payment is arranged with the shop.
        </p>
        <CategoryChips categories={categories} activeSlug={active?.slug ?? null} />
        <p className="count">{countLabel(cards.length)}</p>
        {unknown ? (
          <EmptyState
            title="That category is not in the shop"
            detail="The link may be old. Choose All, or one of the categories above."
            action={{ href: "/shop", label: "See everything" }}
          />
        ) : cards.length === 0 && active ? (
          <EmptyState
            title={`Nothing in ${active.name}`}
            detail="This category has no products yet. Try All, or another category."
            action={{ href: "/shop", label: "See everything" }}
          />
        ) : cards.length === 0 ? (
          <EmptyState title="The shop is empty" detail="Nothing is listed yet. Please check back soon." />
        ) : (
          <ProductGrid products={cards} listKey={active?.slug ?? "all"} />
        )}
      </div>
    </main>
  );
}
