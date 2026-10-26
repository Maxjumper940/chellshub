import type { Metadata } from "next";
import { CategoryChips } from "@/components/CategoryChips";
import { EmptyState } from "@/components/EmptyState";
import { ProductGrid } from "@/components/ProductGrid";
import { listCategories } from "@/lib/categories";
import { listProducts } from "@/lib/products";
import { getWhatsAppNumber } from "@/lib/settings";
import { askForPriceUrl } from "@/lib/whatsapp";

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

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const params = await searchParams;
  const requested = (params.category ?? "").trim().toLowerCase();
  const query = (params.q ?? "").trim().slice(0, 80);
  const [products, categories, whatsapp] = await Promise.all([listProducts(), listCategories(), getWhatsAppNumber()]);
  const active = requested && requested !== "all" ? categories.find((category) => category.slug === requested) ?? null : null;
  const unknown = Boolean(requested && requested !== "all" && !active);
  const inCategory = active ? products.filter((product) => product.categoryId === active.id) : unknown ? [] : products;
  const visible = query
    ? inCategory.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()))
    : inCategory;
  const cards = visible.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    priceKobo: product.priceKobo,
    imageUrl: product.imageUrl,
    categoryName: product.categoryName,
    askHref: product.priceKobo === null ? askForPriceUrl(whatsapp, product.name) : null,
  }));

  return (
    <main id="content" className="page shop-page">
      <div className="wrap">
        <h1>Shop</h1>
        <p className="lede">Prices in naira. Ask on WhatsApp if a price is not listed yet.</p>
        <p className="count">{query ? `${countLabel(cards.length)} for “${query}”` : countLabel(cards.length)}</p>
        {unknown ? (
          <EmptyState
            title="That category is not in the shop"
            detail="The link may be old. Choose All, or one of the categories at the bottom."
            action={{ href: "/shop", label: "See everything" }}
          />
        ) : cards.length === 0 && query ? (
          <EmptyState
            title="No matching products"
            detail={`Nothing in the shop matches “${query}”.`}
            action={{ href: "/shop", label: "Clear search" }}
          />
        ) : cards.length === 0 && active ? (
          <EmptyState
            title={`Nothing in ${active.name}`}
            detail="This category has no products yet. Try All, or another category at the bottom."
            action={{ href: "/shop", label: "See everything" }}
          />
        ) : cards.length === 0 ? (
          <EmptyState title="The shop is empty" detail="Nothing is listed yet. Please check back soon." />
        ) : (
          <ProductGrid products={cards} listKey={active?.slug ?? "all"} />
        )}
      </div>
      <CategoryChips categories={categories} activeSlug={active?.slug ?? null} />
    </main>
  );
}
