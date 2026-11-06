import type { Metadata } from "next";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { updateOrderStatus } from "@/app/admin/order-actions";
import { EmptyState } from "@/components/EmptyState";
import { Glyph } from "@/components/Glyph";
import { requireSection } from "@/lib/auth";
import { ORDER_STATUSES, isOrderStatus, listOrders, type OrderStatus, type ShopOrder } from "@/lib/orders";
import { paymentProviderLabel } from "@/lib/payments/config";
import { chatUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Orders",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  done: "Done",
};

const EMPTY_FILTER: Record<OrderStatus, string> = {
  pending: "No pending orders. You are all caught up.",
  confirmed: "No confirmed orders waiting for delivery.",
  done: "No finished orders yet.",
};

function mapsUrl(order: ShopOrder): string {
  const where = [order.address, order.city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`;
}

function paymentLabel(order: ShopOrder): string {
  if (order.paymentStatus === "awaiting_payment") return "Awaiting payment";
  if (order.paymentStatus === "paid" && order.paymentProvider) {
    return `Paid · ${paymentProviderLabel(order.paymentProvider)}`;
  }
  return "Pay on delivery";
}

function customerMessage(order: ShopOrder): string {
  return `Hello ${order.customerName}, this is ChellsHub about your order ${order.code} (${order.totalLabel}).`;
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const access = await requireSection("orders");
  const { status: rawStatus } = await searchParams;
  const filter = rawStatus && isOrderStatus(rawStatus) ? rawStatus : null;
  const orders = await listOrders();
  const counts = Object.fromEntries(
    ORDER_STATUSES.map((status) => [status, orders.filter((order) => order.status === status).length]),
  ) as Record<OrderStatus, number>;
  const visible = filter ? orders.filter((order) => order.status === filter) : orders;

  return (
    <div className="console-page console-narrow">
      <h1>Orders</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Call or WhatsApp the customer, then tap Confirmed. Tap Done
        once it is delivered.
      </p>
      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          detail="When a customer checks out, the order shows up here with their name, phone, address, and the total in naira."
        />
      ) : (
        <>
          <nav className="shelf-filters order-filters" aria-label="Filter orders">
            <a href="/admin/orders" aria-current={filter === null ? "page" : undefined}>
              All <span className="nav-badge">{orders.length}</span>
            </a>
            {ORDER_STATUSES.map((status) => (
              <a key={status} href={`/admin/orders?status=${status}`} aria-current={filter === status ? "page" : undefined}>
                {STATUS_LABEL[status]}
                {counts[status] > 0 ? <span className="nav-badge">{counts[status]}</span> : null}
              </a>
            ))}
          </nav>
          {visible.length === 0 && filter ? (
            <p className="console-empty">{EMPTY_FILTER[filter]}</p>
          ) : (
            <ul className="order-list">
              {visible.map((order) => (
                <li key={order.id} className="order-card">
                  <div className="order-head">
                    <p className="order-code">
                      <strong>{order.code}</strong>
                      <span className={`pill pill-${order.status}`}>{STATUS_LABEL[order.status]}</span>
                      <span className={`pill pill-pay-${order.paymentStatus}`}>{paymentLabel(order)}</span>
                    </p>
                    <p className="hint">{order.whenLabel}</p>
                  </div>
                  <p>
                    <strong>{order.customerName}</strong>
                    {" · "}
                    <a href={`tel:${order.phone}`}>{order.phone}</a>
                  </p>
                  {order.address || order.city ? (
                    <div className="order-address">
                      <Glyph icon={MapPin} size={18} />
                      <div>
                        <p>{order.address}</p>
                        {order.city ? <p>{order.city}</p> : null}
                        <a href={mapsUrl(order)} target="_blank" rel="noopener noreferrer">
                          Open in Google Maps
                        </a>
                      </div>
                    </div>
                  ) : null}
                  {order.notes ? <p className="order-notes">{order.notes}</p> : null}
                  <div className="order-contact">
                    <a className="button button-secondary" href={`tel:${order.phone}`}>
                      <Glyph icon={Phone} size={16} />
                      Call
                    </a>
                    <a
                      className="button button-secondary"
                      href={chatUrl(order.phone, customerMessage(order))}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Glyph icon={MessageCircle} size={16} />
                      WhatsApp
                    </a>
                  </div>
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
        </>
      )}
    </div>
  );
}
