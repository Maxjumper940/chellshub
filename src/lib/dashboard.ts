import type { ShopAccess } from "@/lib/access";
import type { SectionId } from "@/lib/sections";

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export type DashboardCardId =
  | "products"
  | "needsPrice"
  | "categories"
  | "ordersToday"
  | "pending"
  | "completed"
  | "revenue"
  | "helpers";

export type DashboardActionId = "addProduct" | "setPrices" | "viewOrders" | "addCategory" | "addHelper";

export type DashboardPanelId = "orders" | "products";

type AccessShape = {
  kind: ShopAccess["kind"];
  sections: readonly SectionId[];
};

export type DashboardOrder = {
  status: "pending" | "confirmed" | "done";
  totalKobo: number;
  createdAt: string;
  paymentStatus?: "offline" | "awaiting_payment" | "paid";
};

export type DashboardSummary = {
  products: number;
  categories: number;
  ordersToday: number;
  pending: number;
  completed: number;
  revenueKobo: number;
  helpers: number;
};

export function welcomeName(access: Pick<ShopAccess, "name" | "email" | "username">): string {
  const named = access.name.trim();
  if (named) return named;
  const email = access.email?.trim() ?? "";
  if (email.includes("@")) return email.slice(0, email.indexOf("@"));
  return access.username;
}

export function dashboardCards(access: AccessShape): DashboardCardId[] {
  const cards: DashboardCardId[] = [];
  if (access.sections.includes("products")) cards.push("products", "needsPrice", "categories");
  if (access.sections.includes("orders")) cards.push("ordersToday", "pending", "completed", "revenue");
  if (access.kind === "owner") cards.push("helpers");
  return cards;
}

export function dashboardActions(access: AccessShape): DashboardActionId[] {
  const actions: DashboardActionId[] = [];
  if (access.sections.includes("products")) actions.push("addProduct", "setPrices");
  if (access.sections.includes("orders")) actions.push("viewOrders");
  if (access.sections.includes("products")) actions.push("addCategory");
  if (access.kind === "owner") actions.push("addHelper");
  return actions;
}

export type ConsoleItemId =
  | "dashboard"
  | "products"
  | "categories"
  | "reviews"
  | "import"
  | "orders"
  | "helpers"
  | "settings";

export function consoleItems(access: AccessShape): { id: ConsoleItemId; href: string; label: string }[] {
  const items: { id: ConsoleItemId; href: string; label: string }[] = [
    { id: "dashboard", href: "/admin", label: "Dashboard" },
  ];
  if (access.sections.includes("products")) {
    items.push(
      { id: "products", href: "/admin/products", label: "Products" },
      { id: "categories", href: "/admin/categories", label: "Categories" },
      { id: "reviews", href: "/admin/reviews", label: "Reviews" },
    );
  }
  if (access.kind === "owner") {
    items.push({ id: "import", href: "/admin/import", label: "Import" });
  }
  if (access.sections.includes("orders")) {
    items.push({ id: "orders", href: "/admin/orders", label: "Orders" });
  }
  if (access.kind === "owner") {
    items.push({ id: "helpers", href: "/admin/helpers", label: "Helpers" });
    items.push({ id: "settings", href: "/admin/settings", label: "Settings" });
  }
  return items;
}

export function dashboardPanels(access: AccessShape): DashboardPanelId[] {
  const panels: DashboardPanelId[] = [];
  if (access.sections.includes("orders")) panels.push("orders");
  if (access.sections.includes("products")) panels.push("products");
  return panels;
}

function lagosParts(instant: Date): { year: number; month: number; day: number; weekday: number } | null {
  const time = instant.getTime();
  if (Number.isNaN(time)) return null;
  const shifted = new Date(time + LAGOS_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

function dateKey(parts: { year: number; month: number; day: number }): string {
  const month = String(parts.month + 1).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

export function lagosDateKey(iso: string): string | null {
  const parts = lagosParts(new Date(iso));
  return parts ? dateKey(parts) : null;
}

export function lagosWeekStartKey(now: Date): string | null {
  const parts = lagosParts(now);
  if (!parts) return null;
  const mondayOffset = parts.weekday === 0 ? 6 : parts.weekday - 1;
  const start = new Date(Date.UTC(parts.year, parts.month, parts.day));
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  return dateKey({ year: start.getUTCFullYear(), month: start.getUTCMonth(), day: start.getUTCDate() });
}

export function summarizeDashboard(input: {
  now: Date;
  productCount: number;
  categoryCount: number;
  orders: readonly DashboardOrder[];
  helperCount: number;
}): DashboardSummary {
  const today = lagosDateKey(input.now.toISOString());
  const weekStart = lagosWeekStartKey(input.now);
  let ordersToday = 0;
  let pending = 0;
  let completed = 0;
  let revenueKobo = 0;

  for (const order of input.orders) {
    if (order.paymentStatus === "awaiting_payment") continue;
    if (order.status === "pending") pending += 1;
    if (order.status === "done") completed += 1;
    const key = lagosDateKey(order.createdAt);
    if (key && today && key === today) ordersToday += 1;
    if (key && weekStart && key >= weekStart) revenueKobo += order.totalKobo;
  }

  return {
    products: input.productCount,
    categories: input.categoryCount,
    ordersToday,
    pending,
    completed,
    revenueKobo,
    helpers: input.helperCount,
  };
}
