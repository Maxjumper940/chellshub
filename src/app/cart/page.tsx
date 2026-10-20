import type { Metadata } from "next";
import { CartCheckout } from "@/components/CartCheckout";
import { getCustomer } from "@/lib/customer-auth";
import { customerGoogleReady } from "@/lib/google";
import { configuredProviders } from "@/lib/payments/config";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review your ChellsHub cart, sign in, and pay in Nigerian naira.",
};

export default async function CartPage() {
  const [products, customer] = await Promise.all([listProducts(), getCustomer()]);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>Your cart</h1>
        <p className="lede">
          Check the items, sign in, and pay with Paystack or Flutterwave. Your name and email come from Google. The shop
          still needs a phone number.
        </p>
        <CartCheckout
          products={products.map((product) => ({
            id: product.id,
            name: product.name,
            priceKobo: product.priceKobo,
            priceLabel: product.priceLabel,
            imageUrl: product.imageUrl,
          }))}
          customer={customer}
          providers={configuredProviders()}
          googleReady={customerGoogleReady()}
        />
      </div>
    </main>
  );
}
