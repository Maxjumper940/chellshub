import { Store } from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { ProductGrid } from "@/components/ProductGrid";
import { listProducts } from "@/lib/products";
import { getWhatsAppNumber } from "@/lib/settings";
import { askForPriceUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listed, whatsapp] = await Promise.all([listProducts(), getWhatsAppNumber()]);
  const products = listed.slice(0, 4).map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    priceKobo: product.priceKobo,
    imageUrl: product.imageUrl,
    categoryName: product.categoryName,
    askHref: product.priceKobo === null ? askForPriceUrl(whatsapp, product.name) : null,
  }));

  return (
    <main id="content" className="page">
      <div className="wrap">
        <section className="hero">
          <p className="eyebrow">A small shop</p>
          <h1>ChellsHub</h1>
          <p className="lede">
            Welcome. Have a look at what we have in the shop. Every item has a photo. Prices are in Nigerian naira,
            and items without a price yet say Ask for price. Add what you want to the cart, and the shop will confirm
            your order.
          </p>
          <a className="button" href="/shop">
            <Glyph icon={Store} />
            See the shop
          </a>
        </section>

        <div className="section-head">
          <h2>In the shop</h2>
          <a href="/shop">See all</a>
        </div>
        <ProductGrid products={products} />
      </div>
    </main>
  );
}
