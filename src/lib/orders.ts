import { randomInt } from "node:crypto";
import { getDb } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { getProduct } from "@/lib/products";
import { isUuid } from "@/lib/validate";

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
  notes: string;
  status: OrderStatus;
  totalKobo: number;
  totalLabel: string;
  createdAt: string;
  whenLabel: string;
  items: OrderItem[];
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function isOrderCode(value: string): boolean {
  return /^CH-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(value);
}

export function formatLagosTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const shifted = new Date(date.getTime() + 60 * 60 * 1000);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = shifted.getUTCDate();
  const month = months[shifted.getUTCMonth()];
  const year = shifted.getUTCFullYear();
  const hours = String(shifted.getUTCHours()).padStart(2, "0");
  const minutes = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

function orderCode(): string {
  let code = "CH-";
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function mapItem(row: Record<string, unknown>): OrderItem {
  const unitPriceKobo = row.unit_price_kobo;
  const quantity = row.quantity;
  if (typeof unitPriceKobo !== "number" || typeof quantity !== "number") {
    throw new Error("An order item could not be read.");
  }
  return {
    name: text(row.product_name),
    quantity,
    unitPriceKobo,
    unitPriceLabel: formatNaira(unitPriceKobo),
    lineLabel: formatNaira(unitPriceKobo * quantity),
  };
}

function itemsFor(orderId: string): OrderItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid ASC")
    .all(orderId);
  return rows.map(mapItem);
}

function mapOrder(row: Record<string, unknown>): ShopOrder {
  const totalKobo = row.total_kobo;
  const status = text(row.status);
  if (typeof totalKobo !== "number" || !isOrderStatus(status)) {
    throw new Error("An order could not be read.");
  }
  const id = text(row.id);
  const createdAt = text(row.created_at);
  return {
    id,
    code: text(row.code),
    customerName: text(row.customer_name),
    phone: text(row.phone),
    notes: text(row.notes),
    status,
    totalKobo,
    totalLabel: formatNaira(totalKobo),
    createdAt,
    whenLabel: formatLagosTime(createdAt),
    items: itemsFor(id),
  };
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
    if (!isUuid(productId) || seen.has(productId)) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    seen.add(productId);
    lines.push({ productId, quantity });
  }
  return lines;
}

export function createOrder(input: {
  customerName: string;
  phone: string;
  notes: string;
  lines: OrderLineInput[];
}): { ok: true; code: string; totalKobo: number } | { ok: false; message: string } {
  if (input.lines.length === 0) {
    return { ok: false, message: "Your cart is empty." };
  }

  const priced = input.lines.map((line) => {
    const product = getProduct(line.productId);
    return product ? { product, quantity: line.quantity } : null;
  });
  if (priced.some((line) => line === null)) {
    return {
      ok: false,
      message: "One item is no longer in the shop. Remove it from the cart and try again.",
    };
  }

  const ready = priced.flatMap((line) => (line ? [line] : []));
  const totalKobo = ready.reduce((sum, line) => sum + line.product.priceKobo * line.quantity, 0);
  if (!Number.isSafeInteger(totalKobo)) {
    return { ok: false, message: "That order is too large. Remove a few items and try again." };
  }

  const database = getDb();
  const insertOrder = database.prepare(
    `INSERT INTO orders (id, code, customer_name, phone, notes, status, total_kobo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
  );
  const insertItem = database.prepare(
    `INSERT INTO order_items (id, order_id, product_id, product_name, unit_price_kobo, quantity)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = crypto.randomUUID();
    const code = orderCode();
    const now = new Date().toISOString();
    database.exec("BEGIN");
    try {
      insertOrder.run(id, code, input.customerName, input.phone, input.notes, totalKobo, now, now);
      for (const line of ready) {
        insertItem.run(
          crypto.randomUUID(),
          id,
          line.product.id,
          line.product.name,
          line.product.priceKobo,
          line.quantity,
        );
      }
      database.exec("COMMIT");
      return { ok: true, code, totalKobo };
    } catch (error) {
      database.exec("ROLLBACK");
      const message = error instanceof Error ? error.message : "";
      if (message.includes("UNIQUE") && attempt < 4) continue;
      console.error("createOrder failed", error);
      return { ok: false, message: "The order could not be saved. Please try again." };
    }
  }

  return { ok: false, message: "The order could not be saved. Please try again." };
}

export function listOrders(): ShopOrder[] {
  const rows = getDb().prepare("SELECT * FROM orders ORDER BY created_at DESC, code ASC").all();
  return rows.map(mapOrder);
}

export function orderCodeExists(code: string): boolean {
  if (!isOrderCode(code)) return false;
  const row = getDb().prepare("SELECT code FROM orders WHERE code = ?").get(code);
  return Boolean(row);
}

export function setOrderStatus(id: string, status: OrderStatus): boolean {
  if (!isUuid(id)) return false;
  const now = new Date().toISOString();
  const result = getDb()
    .prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?")
    .run(status, now, id);
  return Number(result.changes) > 0;
}
