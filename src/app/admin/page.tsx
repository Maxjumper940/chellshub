import type { Metadata } from "next";
import {
  Banknote,
  CalendarDays,
  CircleCheck,
  CircleHelp,
  ClipboardList,
  Clock3,
  Package,
  Plus,
  Tags,
  UserPlus,
  Users,
} from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { getAccess } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import {
  dashboardActions,
  dashboardCards,
  dashboardPanels,
  summarizeDashboard,
  welcomeName,
  type DashboardCardId,
} from "@/lib/dashboard";
import { formatNaira } from "@/lib/money";
import { listOrders, type OrderStatus } from "@/lib/orders";
import { listHelpers } from "@/lib/helpers";
import { listProducts } from "@/lib/products";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  done: "Done",
};

const CARDS: Record<
  DashboardCardId,
  { href: string; label: string; icon: typeof Package; tone: string }
> = {
  products: { href: "/admin/products", label: "Products", icon: Package, tone: "blue" },
  needsPrice: { href: "/admin/products?price=missing", label: "Needs price", icon: CircleHelp, tone: "red" },
  categories: { href: "/admin/categories", label: "Categories", icon: Tags, tone: "purple" },
  ordersToday: { href: "/admin/orders", label: "Orders today", icon: CalendarDays, tone: "amber" },
  pending: { href: "/admin/orders?status=pending", label: "Pending orders", icon: Clock3, tone: "red" },
  completed: { href: "/admin/orders?status=done", label: "Completed orders", icon: CircleCheck, tone: "green" },
  revenue: { href: "/admin/orders", label: "Revenue this week", icon: Banknote, tone: "gold" },
  helpers: { href: "/admin/helpers", label: "Helpers", icon: Users, tone: "indigo" },
};

export default async function DashboardPage() {
  const access = await getAccess();
  if (!access) redirect("/admin/login");

  const cards = dashboardCards(access);
  const actions = dashboardActions(access);
  const panels = dashboardPanels(access);
  const canProducts = access.sections.includes("products");
  const canOrders = access.sections.includes("orders");
  const [products, categories, orders, helpers] = await Promise.all([
    canProducts ? listProducts() : Promise.resolve([]),
    canProducts ? listCategories() : Promise.resolve([]),
    canOrders ? listOrders() : Promise.resolve([]),
    access.kind === "owner" ? listHelpers() : Promise.resolve([]),
  ]);
  const summary = summarizeDashboard({
    now: new Date(),
    productCount: products.length,
    categoryCount: categories.length,
    orders,
    helperCount: helpers.length,
  });
  const needsPrice = products.filter((product) => product.priceKobo === null).length;
  const numbers: Record<DashboardCardId, string> = {
    products: String(summary.products),
    needsPrice: String(needsPrice),
    categories: String(summary.categories),
    ordersToday: String(summary.ordersToday),
    pending: String(summary.pending),
    completed: String(summary.completed),
    revenue: formatNaira(summary.revenueKobo),
    helpers: String(summary.helpers),
  };
  const latestOrders = orders.slice(0, 5);
  const newestProducts = [...products].sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 5);

  return (
    <div className="console-page">
      <h1>Welcome back, {welcomeName(access)}</h1>
      <p className="console-sub">Everything at a glance. Tap a card to open it.</p>

      <div className="stat-grid">
        {cards.map((id) => {
          const card = CARDS[id];
          return (
            <a key={id} className="stat-card" href={card.href}>
              <span className={`stat-icon stat-icon-${card.tone}`}>
                <Glyph icon={card.icon} />
              </span>
              <span className="stat-value">{numbers[id]}</span>
              <span className="stat-label">{card.label}</span>
            </a>
          );
        })}
      </div>

      {actions.length > 0 ? (
        <section className="console-panel" aria-labelledby="quick-actions-heading">
          <h2 id="quick-actions-heading">Quick actions</h2>
          <div className="quick-row">
            {actions.includes("addProduct") ? (
              <a className="quick-action quick-action-primary" href="/admin/products">
                <Glyph icon={Plus} />
                Add product
              </a>
            ) : null}
            {actions.includes("setPrices") ? (
              <a className="quick-action" href="/admin/products?price=missing">
                <Glyph icon={CircleHelp} />
                Set prices
                {needsPrice > 0 ? <span className="nav-badge">{needsPrice > 99 ? "99+" : needsPrice}</span> : null}
              </a>
            ) : null}
            {actions.includes("viewOrders") ? (
              <a className="quick-action" href="/admin/orders?status=pending">
                <Glyph icon={ClipboardList} />
                View new orders
                {summary.pending > 0 ? <span className="nav-badge">{summary.pending > 99 ? "99+" : summary.pending}</span> : null}
              </a>
            ) : null}
            {actions.includes("addCategory") ? (
              <a className="quick-action" href="/admin/categories">
                <Glyph icon={Tags} />
                Add category
              </a>
            ) : null}
            {actions.includes("addHelper") ? (
              <a className="quick-action" href="/admin/helpers">
                <Glyph icon={UserPlus} />
                Add a helper
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="panel-grid">
        {panels.includes("orders") ? (
          <section className="console-panel" aria-labelledby="latest-orders-heading">
            <div className="panel-head">
              <h2 id="latest-orders-heading">Latest orders</h2>
              <a className="see-all" href="/admin/orders">
                See all
              </a>
            </div>
            {latestOrders.length === 0 ? (
              <p className="console-empty">No orders yet. New checkouts show up here.</p>
            ) : (
              <ul className="feed">
                {latestOrders.map((order) => (
                  <li key={order.id}>
                    <div>
                      <p className="feed-title">{order.code}</p>
                      <p className="feed-meta">
                        {order.customerName} · {order.whenLabel}
                      </p>
                    </div>
                    <span className={`pill pill-${order.status}`}>{STATUS_LABEL[order.status]}</span>
                    {order.paymentStatus === "awaiting_payment" ? (
                      <span className="pill pill-pay-awaiting_payment">Awaiting payment</span>
                    ) : null}
                    {order.paymentStatus === "paid" && order.paymentProvider ? (
                      <span className="pill pill-pay-paid">Paid</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
        {panels.includes("products") ? (
          <section className="console-panel" aria-labelledby="newest-products-heading">
            <div className="panel-head">
              <h2 id="newest-products-heading">Newest products</h2>
              <a className="see-all" href="/admin/products">
                See all
              </a>
            </div>
            {newestProducts.length === 0 ? (
              <p className="console-empty">No products yet. Add the first one from Products.</p>
            ) : (
              <ul className="feed">
                {newestProducts.map((product) => (
                  <li key={product.id}>
                    <div>
                      <p className="feed-title">{product.name}</p>
                      <p className="feed-meta">{product.categoryName ?? "Uncategorised"}</p>
                    </div>
                    <span className="pill pill-price">{product.priceLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
