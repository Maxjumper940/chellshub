import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/customer-auth";
import { listOrdersForEmail, type ShopOrder } from "@/lib/orders";
import { paymentProviderLabel } from "@/lib/payments/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My orders",
  robots: { index: false, follow: false },
};

function statusLabel(order: ShopOrder): string {
  if (order.paymentStatus !== "paid") return "Awaiting payment";
  if (order.status === "confirmed") return "Confirmed";
  if (order.status === "done") return "Done";
  return "Pending";
}

export default async function MyOrdersPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/account/login?next=/account/orders");
  const orders = await listOrdersForEmail(customer.email);

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">Your account</p>
        <h1>My orders</h1>
        <p className="hint">Signed in as {customer.email}</p>
        {orders.length === 0 ? (
          <p className="empty">You have no orders yet. Add something from the shop, then pay at checkout.</p>
        ) : (
          <ul className="order-list">
            {orders.map((order) => (
              <li key={order.id} className="order-card">
                <div className="order-head">
                  <p className="order-code">
                    <strong>{order.code}</strong>
                  </p>
                  <p className="hint">{order.whenLabel}</p>
                </div>
                <p>
                  <strong>{statusLabel(order)}</strong>
                  {order.paymentStatus === "paid" && order.paymentProvider
                    ? ` · Paid with ${paymentProviderLabel(order.paymentProvider)}`
                    : ""}
                </p>
                <ul className="order-items">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${index}`}>
                      {item.quantity} × {item.name}
                      <span>{item.lineLabel}</span>
                    </li>
                  ))}
                </ul>
                <p className="cart-total">
                  <span>Total</span>
                  <strong>{order.totalLabel}</strong>
                </p>
              </li>
            ))}
          </ul>
        )}
        <a className="button" href="/shop">
          Back to the shop
        </a>
      </div>
    </main>
  );
}
