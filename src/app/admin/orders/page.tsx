import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { updateOrderStatus } from "@/app/admin/order-actions";
import { OwnerNav } from "@/components/OwnerNav";
import { getSession } from "@/lib/auth";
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
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const orders = await listOrders();

  return (
    <main id="content" className="page">
      <div className="narrow">
        <p className="eyebrow">Shop owner</p>
        <h1>Orders</h1>
        {session.email ? <p className="hint">Signed in as {session.email}</p> : null}
        <OwnerNav current="orders" />
        <p className="lede">New checkouts land here. Mark each one pending, confirmed, or done.</p>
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
