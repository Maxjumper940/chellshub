import { randomInt } from "node:crypto";
import { formatLagosTime as formatLagosClock } from "@/lib/orders-format";
import { assessPayment, isPaymentProvider, type ChargeCheck, type PaymentProvider } from "@/lib/payments/assess";
import { storageMode } from "@/lib/supabase/env";
import { parseEmailAddress } from "@/lib/validate";

export const ORDER_STATUSES = ["pending", "confirmed", "done"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_STATUSES = ["offline", "awaiting_payment", "paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type { PaymentProvider };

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
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider: "" | PaymentProvider;
  paymentReference: string;
  totalKobo: number;
  totalLabel: string;
  paidAt: string;
  receiptSentAt: string;
  createdAt: string;
  whenLabel: string;
  items: OrderItem[];
};

export type OrderResult = { ok: true; id: string; code: string; totalKobo: number } | { ok: false; message: string };

export type MarkPaidResult =
  | { ok: true; order: ShopOrder; alreadyPaid: boolean }
  | { ok: false; reason: "missing" | "reference" | "provider" | "currency" | "amount" };

export function readPaymentStatus(value: string): PaymentStatus {
  if (value === "awaiting_payment" || value === "paid" || value === "offline") return value;
  if (!value) return "offline";
  throw new Error("An order could not be read.");
}

export function readPaymentProvider(value: string): "" | PaymentProvider {
  return isPaymentProvider(value) ? value : "";
}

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
  customerEmail?: string;
  paymentProvider?: PaymentProvider;
};

async function store() {
  if (storageMode() === "supabase") return import("@/lib/supabase/orders");
  return import("@/lib/sqlite/orders");
}

export async function createOrder(input: NewOrderInput): Promise<OrderResult> {
  const paymentProvider = input.paymentProvider;
  const typedEmail = (input.customerEmail ?? "").trim().toLowerCase();
  if (paymentProvider) {
    if (!isPaymentProvider(paymentProvider)) return { ok: false, message: "Choose Paystack or Flutterwave." };
    if (!parseEmailAddress(typedEmail)) return { ok: false, message: "Type an email address for the receipt." };
  }
  const customerEmail = paymentProvider ? typedEmail : parseEmailAddress(typedEmail) ?? "";
  return (await store()).createOrder({ ...input, customerEmail, paymentProvider });
}

export async function listOrders(): Promise<ShopOrder[]> {
  return (await (await store()).listOrders()).map(withWhen);
}

export async function listOrdersForEmail(email: string): Promise<ShopOrder[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  return (await (await store()).listOrdersForEmail(normalized)).map(withWhen);
}

export async function getOrderByCode(code: string): Promise<ShopOrder | null> {
  if (!isOrderCode(code)) return null;
  const order = await (await store()).getOrderByCode(code);
  return order ? withWhen(order) : null;
}

export async function orderCodeExists(code: string): Promise<boolean> {
  return (await getOrderByCode(code)) !== null;
}

export async function orderStatusByCode(code: string): Promise<OrderStatus | null> {
  return (await getOrderByCode(code))?.status ?? null;
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<boolean> {
  return (await store()).setOrderStatus(id, status);
}

export async function deleteAwaitingOrder(id: string): Promise<void> {
  await (await store()).deleteAwaitingOrder(id);
}

export async function markOrderPaid(charge: ChargeCheck): Promise<MarkPaidResult> {
  const orders = await store();
  const existing = await orders.getOrderByCode(charge.reference);
  const decision = assessPayment(existing, charge);
  if (!decision.ok) return decision;
  if (!existing) return { ok: false, reason: "missing" };
  if (decision.alreadyPaid) return { ok: true, order: withWhen(existing), alreadyPaid: true };

  const updated = await orders.markAwaitingPaid(charge.reference, charge.provider, charge.amountKobo);
  if (updated) return { ok: true, order: withWhen(updated), alreadyPaid: false };

  const again = await orders.getOrderByCode(charge.reference);
  const second = assessPayment(again, charge);
  if (second.ok && second.alreadyPaid && again) return { ok: true, order: withWhen(again), alreadyPaid: true };
  return { ok: false, reason: second.ok ? "missing" : second.reason };
}

export async function claimReceipt(id: string): Promise<ShopOrder | null> {
  const order = await (await store()).claimReceipt(id);
  return order ? withWhen(order) : null;
}

export async function releaseReceipt(id: string): Promise<void> {
  await (await store()).releaseReceipt(id);
}
