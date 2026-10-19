import type { Metadata } from "next";
import { ProductGrid } from "@/components/ProductGrid";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop",
  description: "Everything currently for sale at ChellsHub, with prices in Nigerian naira.",
};

function countLabel(count: number): string {
  if (count === 0) return "No products yet";
  if (count === 1) return "1 product";
  return `${count} products`;
}

export default async function ShopPage() {
  const products = await listProducts();

  return (
    <main id="content" className="page">
      <div className="wrap">
        <p className="eyebrow">ChellsHub</p>
        <h1>Shop</h1>
        <p className="lede">
          Everything currently for sale. Prices are in Nigerian naira (₦). Add items to your cart, then leave your name
          and phone. Payment is arranged with the shop, not on this site.
        </p>
        <p className="count">{countLabel(products.length)}</p>
        <ProductGrid products={products} />
      </div>
    </main>
  );
}
