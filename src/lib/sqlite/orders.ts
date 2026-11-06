import { getDb } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import {
  isOrderStatus,
  newOrderCode,
  quoteLines,
  readPaymentProvider,
  readPaymentStatus,
  type NewOrderInput,
  type OrderItem,
  type OrderResult,
  type ShopOrder,
} from "@/lib/orders";
import type { PaymentProvider } from "@/lib/payments/assess";
import { getProduct } from "@/lib/sqlite/products";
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
    customerEmail: text(row.customer_email).toLowerCase(),
    phone: text(row.phone),
    address: text(row.address),
    city: text(row.city),
    notes: text(row.notes),
    status,
    paymentStatus: readPaymentStatus(text(row.payment_status)),
    paymentProvider: readPaymentProvider(text(row.payment_provider)),
    paymentReference: text(row.payment_reference),
    totalKobo,
    totalLabel: formatNaira(totalKobo),
    paidAt: text(row.paid_at),
    receiptSentAt: text(row.receipt_sent_at),
    createdAt,
    whenLabel: "",
    items: itemsFor(id),
  };
}

export function createOrder(input: NewOrderInput): OrderResult {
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
  const provider = input.paymentProvider === "paystack" || input.paymentProvider === "flutterwave" ? input.paymentProvider : "";
  const insertOrder = database.prepare(
    `INSERT INTO orders (
       id, code, customer_name, phone, address, city, notes, customer_email, status, payment_status,
       payment_provider, payment_reference, total_kobo, paid_at, receipt_sent_at, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, '', '', ?, ?)`,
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
        input.customerEmail ?? "",
        provider ? "awaiting_payment" : "offline",
        provider,
        provider ? code : "",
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
      return { ok: true, id, code, totalKobo };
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

export function listOrdersForEmail(email: string): ShopOrder[] {
  const rows = getDb()
    .prepare("SELECT * FROM orders WHERE customer_email = ? ORDER BY created_at DESC, code ASC")
    .all(email);
  return rows.map(mapOrder);
}

export function getOrderByCode(code: string): ShopOrder | null {
  const row = getDb().prepare("SELECT * FROM orders WHERE code = ?").get(code);
  return row ? mapOrder(row) : null;
}

export function orderCodeExists(code: string): boolean {
  return getOrderByCode(code) !== null;
}

export function orderStatusByCode(code: string): ShopOrder["status"] | null {
  return getOrderByCode(code)?.status ?? null;
}

export function setOrderStatus(id: string, status: ShopOrder["status"]): boolean {
  if (!isUuid(id)) return false;
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      "UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND payment_status IN ('paid', 'offline')",
    )
    .run(status, now, id);
  return Number(result.changes) > 0;
}

export function markAwaitingPaid(reference: string, provider: PaymentProvider, amountKobo: number): ShopOrder | null {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      `UPDATE orders
       SET payment_status = 'paid', paid_at = ?, updated_at = ?
       WHERE code = ? AND payment_reference = ? AND payment_provider = ?
         AND payment_status = 'awaiting_payment' AND total_kobo = ?`,
    )
    .run(now, now, reference, reference, provider, amountKobo);
  if (Number(result.changes) < 1) return null;
  return getOrderByCode(reference);
}

export function claimReceipt(id: string): ShopOrder | null {
  const now = new Date().toISOString();
  const result = getDb()
    .prepare(
      `UPDATE orders SET receipt_sent_at = ?, updated_at = ?
       WHERE id = ? AND payment_status = 'paid' AND receipt_sent_at = ''`,
    )
    .run(now, now, id);
  if (Number(result.changes) < 1) return null;
  const row = getDb().prepare("SELECT * FROM orders WHERE id = ?").get(id);
  return row ? mapOrder(row) : null;
}

export function releaseReceipt(id: string): void {
  getDb()
    .prepare("UPDATE orders SET receipt_sent_at = '', updated_at = ? WHERE id = ? AND payment_status = 'paid'")
    .run(new Date().toISOString(), id);
}

export function deleteAwaitingOrder(id: string): void {
  if (!isUuid(id)) return;
  const database = getDb();
  database.exec("BEGIN");
  try {
    const row = database.prepare("SELECT id FROM orders WHERE id = ? AND payment_status = 'awaiting_payment'").get(id);
    if (!row) {
      database.exec("ROLLBACK");
      return;
    }
    database.prepare("DELETE FROM order_items WHERE order_id = ?").run(id);
    database.prepare("DELETE FROM orders WHERE id = ? AND payment_status = 'awaiting_payment'").run(id);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
