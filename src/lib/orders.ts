import { randomInt } from "node:crypto";
import { storageMode } from "@/lib/supabase/env";
import { formatLagosTime as formatLagosClock } from "@/lib/orders-format";

export const ORDER_STATUSES = ["pending", "confirmed", "done"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type OrderLineInput = {
  productId: string;
  quantity: number;
};

export type OrderItem = {
  name: string;
  quantity: number;
  unitPriceKobo: number;
  unitPriceLabel: string;
  lineLabel: string;
};

export type ShopOrder = {
  id: string;
  code: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  status: OrderStatus;
  totalKobo: number;
  totalLabel: string;
  createdAt: string;
  whenLabel: string;
  items: OrderItem[];
};

export type OrderResult = { ok: true; code: string; totalKobo: number } | { ok: false; message: string };

export const UNPRICED_ORDER_MESSAGE =
  "One item has no price yet. Remove it from the cart and ask the shop for the price.";

export function quoteLines(
  lines: readonly { priceKobo: number | null; quantity: number }[],
): { ok: true; totalKobo: number } | { ok: false; message: string } {
  if (lines.some((line) => line.priceKobo === null)) {
    return { ok: false, message: UNPRICED_ORDER_MESSAGE };
  }
  const totalKobo = lines.reduce((sum, line) => sum + (line.priceKobo ?? 0) * line.quantity, 0);
  if (!Number.isSafeInteger(totalKobo)) {
    return { ok: false, message: "That order is too large. Remove a few items and try again." };
  }
  return { ok: true, totalKobo };
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function isOrderCode(value: string): boolean {
  return /^CH-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(value);
}

export function formatLagosTime(iso: string): string {
  return formatLagosClock(iso);
}

export function newOrderCode(): string {
  let code = "CH-";
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

export function parseCartLines(raw: string): OrderLineInput[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 50) return null;

  const lines: OrderLineInput[] = [];
  const seen = new Set<string>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") return null;
    const productId = "productId" in item ? String(item.productId) : "";
    const quantity = "quantity" in item ? Number(item.quantity) : Number.NaN;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
      return null;
    }
    if (seen.has(productId)) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    seen.add(productId);
    lines.push({ productId, quantity });
  }
  return lines;
}

function withWhen(order: ShopOrder): ShopOrder {
  return { ...order, whenLabel: formatLagosClock(order.createdAt) };
}

export type NewOrderInput = {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  lines: OrderLineInput[];
};

export async function createOrder(input: NewOrderInput): Promise<OrderResult> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/orders");
    return store.createOrder(input);
  }
  const store = await import("@/lib/sqlite/orders");
  return store.createOrder(input);
}

export async function listOrders(): Promise<ShopOrder[]> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/orders");
    return (await store.listOrders()).map(withWhen);
  }
  const store = await import("@/lib/sqlite/orders");
  return store.listOrders().map(withWhen);
}

export async function orderCodeExists(code: string): Promise<boolean> {
  if (!isOrderCode(code)) return false;
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/orders");
    return store.orderCodeExists(code);
  }
  const store = await import("@/lib/sqlite/orders");
  return store.orderCodeExists(code);
}

export async function orderStatusByCode(code: string): Promise<OrderStatus | null> {
  if (!isOrderCode(code)) return null;
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/orders");
    return store.orderStatusByCode(code);
  }
  const store = await import("@/lib/sqlite/orders");
  return store.orderStatusByCode(code);
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<boolean> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/orders");
    return store.setOrderStatus(id, status);
  }
  const store = await import("@/lib/sqlite/orders");
  return store.setOrderStatus(id, status);
}
