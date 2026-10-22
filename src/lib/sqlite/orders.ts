import { getDb } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { newOrderCode, quoteLines, type NewOrderInput, type OrderItem, type ShopOrder } from "@/lib/orders";
import { getProduct } from "@/lib/sqlite/products";
import { isOrderStatus } from "@/lib/orders";
import { isUuid } from "@/lib/validate";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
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
    address: text(row.address),
    city: text(row.city),
    notes: text(row.notes),
    status,
    totalKobo,
    totalLabel: formatNaira(totalKobo),
    createdAt,
    whenLabel: "",
    items: itemsFor(id),
  };
}

export function createOrder(
  input: NewOrderInput,
): { ok: true; code: string; totalKobo: number } | { ok: false; message: string } {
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
  const quote = quoteLines(ready.map((line) => ({ priceKobo: line.product.priceKobo, quantity: line.quantity })));
  if (!quote.ok) return quote;
  const totalKobo = quote.totalKobo;

  const database = getDb();
  const insertOrder = database.prepare(
    `INSERT INTO orders (id, code, customer_name, phone, address, city, notes, status, total_kobo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
  );
  const insertItem = database.prepare(
    `INSERT INTO order_items (id, order_id, product_id, product_name, unit_price_kobo, quantity)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = crypto.randomUUID();
    const code = newOrderCode();
    const now = new Date().toISOString();
    database.exec("BEGIN");
    try {
      insertOrder.run(
        id,
        code,
        input.customerName,
        input.phone,
        input.address,
        input.city,
        input.notes,
        totalKobo,
        now,
        now,
      );
      for (const line of ready) {
        insertItem.run(
          crypto.randomUUID(),
          id,
          line.product.id,
          line.product.name,
          line.product.priceKobo ?? 0,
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
  const row = getDb().prepare("SELECT code FROM orders WHERE code = ?").get(code);
  return Boolean(row);
}

export function orderStatusByCode(code: string): ShopOrder["status"] | null {
  const row = getDb().prepare("SELECT status FROM orders WHERE code = ?").get(code);
  const status = text(row?.status);
  return isOrderStatus(status) ? status : null;
}

export function setOrderStatus(id: string, status: ShopOrder["status"]): boolean {
  if (!isUuid(id)) return false;
  const now = new Date().toISOString();
  const result = getDb()
    .prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?")
    .run(status, now, id);
  return Number(result.changes) > 0;
}
