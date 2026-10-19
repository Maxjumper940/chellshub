import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isOrderCode, orderCodeExists } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order placed",
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isOrderCode(code) || !(await orderCodeExists(code))) notFound();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>Thank you</h1>
        <p className="lede">Your order is with the shop. Keep this code. The shop will contact you to confirm.</p>
        <p className="order-code">
          Order code <strong>{code}</strong>
        </p>
        <p className="hint">Payment is arranged with the shop, not on this page.</p>
        <a className="button" href="/shop">
          Back to the shop
        </a>
      </div>
    </main>
  );
}
