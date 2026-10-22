import type { Metadata } from "next";
import { CartCheckout } from "@/components/CartCheckout";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review your ChellsHub cart and send the shop your delivery address.",
};

export default async function CartPage() {
  const products = (await listProducts()).map((product) => ({
    id: product.id,
    name: product.name,
    priceKobo: product.priceKobo,
    priceLabel: product.priceLabel,
    imageUrl: product.imageUrl,
  }));

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>Your cart</h1>
        <p className="lede">Check the items, add your delivery address, then confirm. The shop calls you to arrange payment.</p>
        <CartCheckout products={products} />
      </div>
    </main>
  );
}
