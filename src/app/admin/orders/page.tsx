import type { Metadata } from "next";
import { updateOrderStatus } from "@/app/admin/order-actions";
import { EmptyState } from "@/components/EmptyState";
import { OwnerNav } from "@/components/OwnerNav";
import { requireSection } from "@/lib/auth";
import { ORDER_STATUSES, listOrders, type OrderStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  done: "Done",
};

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
        <p className="lede">New checkouts land here. Mark each one pending, confirmed, or done.</p>
        {orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            detail="When a customer checks out, the order shows up here with their name, phone, and the total in naira."
          />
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
