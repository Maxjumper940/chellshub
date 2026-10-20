import type { Metadata } from "next";
import { updateOrderStatus } from "@/app/admin/order-actions";
import { OwnerNav } from "@/components/OwnerNav";
import { requireSection } from "@/lib/auth";
import { ORDER_STATUSES, listOrders, type OrderStatus, type ShopOrder } from "@/lib/orders";
import { paymentProviderLabel } from "@/lib/payments/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  done: "Done",
};

function paymentLine(order: ShopOrder): string {
  if (order.paymentStatus !== "paid") return "Awaiting payment";
  const provider = order.paymentProvider ? paymentProviderLabel(order.paymentProvider) : "Paid";
  return `Paid · ${provider} · ${order.paymentReference || order.code}`;
}

export default async function OrdersPage() {
  const access = await requireSection("orders");
  const orders = await listOrders();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">{access.kind === "owner" ? "Shop owner" : "Helper"}</p>
        <h1>Orders</h1>
        <p className="hint">Signed in as {access.email ?? access.username}</p>
        <OwnerNav current="orders" sections={access.sections} showHelpers={access.kind === "owner"} />
        <p className="lede">
          Paid orders can be marked pending, confirmed, or done. An order stays here as awaiting payment until Paystack
          or Flutterwave confirms it.
        </p>
        {orders.length === 0 ? (
          <p className="empty">No orders yet. When a customer checks out, the order shows up here.</p>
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
                  {order.customerName}
                  {" · "}
                  <a href={`tel:${order.phone}`}>{order.phone}</a>
                </p>
                {order.customerEmail ? <p>{order.customerEmail}</p> : null}
                {order.notes ? <p className="order-notes">{order.notes}</p> : null}
                <ul className="order-items">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${index}`}>
                      {item.quantity} × {item.name}
                      <span>
                        {item.unitPriceLabel} · {item.lineLabel}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="cart-total">
                  <span>Total</span>
                  <strong>{order.totalLabel}</strong>
                </p>
                <p>
                  <strong>{paymentLine(order)}</strong>
                </p>
                {order.paymentStatus === "paid" ? (
                  <div className="status-row">
                    {ORDER_STATUSES.map((status) => (
                      <form key={status} action={updateOrderStatus}>
                        <input type="hidden" name="id" value={order.id} />
                        <input type="hidden" name="status" value={status} />
                        <button
                          className={status === order.status ? "button" : "button button-secondary"}
                          type="submit"
                          aria-pressed={status === order.status}
                        >
                          {STATUS_LABEL[status]}
                        </button>
                      </form>
                    ))}
                  </div>
                ) : (
                  <p className="hint">Status stays pending until the payment is in.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
