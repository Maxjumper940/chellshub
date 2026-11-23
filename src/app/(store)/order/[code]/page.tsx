import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { MessageCircle, ShoppingBag } from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { OrderLookupNotice } from "@/components/OrderLookupNotice";
import { ORDER_STATUSES, orderStatusByCode, type OrderStatus } from "@/lib/orders";
import { addressKeys, LOOKUP_LIMIT_MESSAGE, hit, overLimit } from "@/lib/throttle";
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

export default async function OrderConfirmationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const keys = addressKeys(await headers(), "order");
  if (await overLimit([keys.ipKey], 60, keys.globalKey, 400)) {
    return <OrderLookupNotice title="Please wait" message={LOOKUP_LIMIT_MESSAGE} />;
  }
  await hit([keys.ipKey, keys.globalKey]);
  const status = await orderStatusByCode(code);
  if (!status) notFound();
  const whatsApp = await getWhatsAppNumber();
  const reached = ORDER_STATUSES.indexOf(status);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">ChellsHub</p>
        <h1>{status === "pending" ? "Thank you" : "Your order"}</h1>
        <p className="lede">{STATUS_LEDE[status]}</p>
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
        <p className="hint">Payment is arranged with the shop, not on this website.</p>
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
