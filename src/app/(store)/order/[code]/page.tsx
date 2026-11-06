import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageCircle, ShoppingBag } from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { ORDER_STATUSES, getOrderByCode, type OrderStatus, type ShopOrder } from "@/lib/orders";
import { paymentProviderLabel } from "@/lib/payments/config";
import { getWhatsAppNumber } from "@/lib/settings";
import { orderQuestionUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
};

const STEP_LABEL: Record<OrderStatus, string> = {
  pending: "Received",
  confirmed: "Confirmed",
  done: "Delivered",
};

const STATUS_LEDE: Record<OrderStatus, string> = {
  pending: "Your order is with the shop. They will call you soon to confirm payment and delivery.",
  confirmed: "The shop has confirmed your order and is getting it ready.",
  done: "This order is complete. Thank you for shopping with ChellsHub.",
};

function paymentLede(order: ShopOrder, payment: string | undefined): string {
  if (order.paymentStatus === "paid" && order.paymentProvider) {
    const who = paymentProviderLabel(order.paymentProvider);
    if (order.status === "pending") return `Payment received with ${who}. The shop will call you about delivery.`;
    return STATUS_LEDE[order.status];
  }
  if (order.paymentStatus === "awaiting_payment") {
    if (payment === "rejected") return "That payment did not match this order, so it was not marked paid.";
    return "This order is not paid yet. If the payment page closed, you can place the order again from your cart.";
  }
  return STATUS_LEDE[order.status];
}

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { code } = await params;
  const { payment } = await searchParams;
  const order = await getOrderByCode(code);
  if (!order) notFound();
  const status = order.status;
  const whatsApp = await getWhatsAppNumber();
  const reached = ORDER_STATUSES.indexOf(status);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>{status === "pending" ? "Thank you" : "Your order"}</h1>
        <p className="lede">{paymentLede(order, payment)}</p>
        <p className="order-code">
          Order code <strong>{code}</strong>
        </p>
        <p className="hint">Keep this code, or bookmark this page to check on your order later.</p>
        <ol className="order-track" aria-label="Order progress">
          {ORDER_STATUSES.map((step, index) => (
            <li
              key={step}
              className={index <= reached ? "is-reached" : ""}
              aria-current={step === status ? "step" : undefined}
            >
              {STEP_LABEL[step]}
            </li>
          ))}
        </ol>
        <p className="hint">
          {order.paymentStatus === "paid" && order.paymentProvider
            ? `Payment is confirmed with ${paymentProviderLabel(order.paymentProvider)}.`
            : order.paymentStatus === "awaiting_payment"
              ? "Payment is not confirmed yet."
              : "Payment is arranged with the shop, not on this website."}
        </p>
        <div className="order-actions">
          <a className="button button-whatsapp" href={orderQuestionUrl(whatsApp, code)} target="_blank" rel="noopener noreferrer">
            <Glyph icon={MessageCircle} />
            Message the shop on WhatsApp
          </a>
          <a className="button button-secondary" href="/shop">
            <Glyph icon={ShoppingBag} />
            Back to the shop
          </a>
        </div>
      </div>
    </main>
  );
}
