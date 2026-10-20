import { formatNaira } from "@/lib/money";
import {
  isOrderStatus,
  newOrderCode,
  type CreateOrderInput,
  type OrderItem,
  type OrderResult,
  type ShopOrder,
} from "@/lib/orders";
import { isPaymentProvider, type PaymentProvider } from "@/lib/payments/assess";
import { supabaseAdmin } from "@/lib/supabase/client";
import { getProduct } from "@/lib/supabase/products";
import { seedSupabase } from "@/lib/supabase/seed";
import { isUuid } from "@/lib/validate";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asInt(value: unknown): number {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  throw new Error("An order could not be read.");
}

function mapItem(row: Record<string, unknown>): OrderItem {
  const unitPriceKobo = asInt(row.unit_price_kobo);
  const quantity = asInt(row.quantity);
  return {
    name: text(row.product_name),
    quantity,
    unitPriceKobo,
    unitPriceLabel: formatNaira(unitPriceKobo),
    lineLabel: formatNaira(unitPriceKobo * quantity),
  };
}

function mapOrder(row: Record<string, unknown>): ShopOrder {
  const status = text(row.status);
  const paymentStatus = text(row.payment_status);
  const provider = text(row.payment_provider);
  if (!isOrderStatus(status)) throw new Error("An order could not be read.");
  if (paymentStatus !== "awaiting_payment" && paymentStatus !== "paid") {
    throw new Error("An order could not be read.");
  }
  const items = Array.isArray(row.order_items)
    ? row.order_items.map((item) => mapItem(item as Record<string, unknown>))
    : [];
  const paymentProvider: "" | PaymentProvider = isPaymentProvider(provider) ? provider : "";
  return {
    id: text(row.id),
    code: text(row.code),
    customerName: text(row.customer_name),
    customerEmail: text(row.customer_email).toLowerCase(),
    phone: text(row.phone),
    notes: text(row.notes),
    status,
    paymentStatus,
    paymentProvider,
    paymentReference: text(row.payment_reference),
    totalKobo: asInt(row.total_kobo),
    totalLabel: formatNaira(asInt(row.total_kobo)),
    paidAt: text(row.paid_at),
    receiptSentAt: text(row.receipt_sent_at),
    createdAt: text(row.created_at),
    whenLabel: "",
    items,
  };
}

async function loadOrder(code: string): Promise<ShopOrder | null> {
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select("*, order_items(*)")
    .eq("code", code)
    .order("position", { foreignTable: "order_items", ascending: true })
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapOrder(data as Record<string, unknown>) : null;
}

export async function createOrder(input: CreateOrderInput): Promise<OrderResult> {
  await seedSupabase();
  if (input.lines.length === 0) return { ok: false, message: "Your cart is empty." };

  const priced = await Promise.all(
    input.lines.map(async (line) => {
      const product = await getProduct(line.productId);
      return product ? { product, quantity: line.quantity } : null;
    }),
  );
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

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = crypto.randomUUID();
    const code = newOrderCode();
    const { error } = await supabaseAdmin().rpc("create_customer_order", {
      p_id: id,
      p_code: code,
      p_customer_name: input.customerName,
      p_phone: input.phone,
      p_notes: input.notes,
      p_customer_email: input.customerEmail.trim().toLowerCase(),
      p_payment_provider: input.paymentProvider,
      p_total_kobo: totalKobo,
      p_items: ready.map((line, position) => ({
        id: crypto.randomUUID(),
        product_id: line.product.id,
        product_name: line.product.name,
        unit_price_kobo: line.product.priceKobo,
        quantity: line.quantity,
        position,
      })),
    });
    if (!error) return { ok: true, id, code, totalKobo };
    const duplicate = error.code === "23505" || /unique/i.test(error.message);
    if (duplicate && attempt < 4) continue;
    console.error("createOrder failed", error.message);
    return { ok: false, message: "The order could not be saved. Please try again." };
  }

  return { ok: false, message: "The order could not be saved. Please try again." };
}

export async function listOrders(): Promise<ShopOrder[]> {
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false })
    .order("position", { foreignTable: "order_items", ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapOrder(row as Record<string, unknown>));
}

export async function listOrdersForEmail(email: string): Promise<ShopOrder[]> {
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select("*, order_items(*)")
    .eq("customer_email", email)
    .order("created_at", { ascending: false })
    .order("position", { foreignTable: "order_items", ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapOrder(row as Record<string, unknown>));
}

export async function getOrderByCode(code: string): Promise<ShopOrder | null> {
  return loadOrder(code);
}

export async function setOrderStatus(id: string, status: ShopOrder["status"]): Promise<boolean> {
  if (!isUuid(id)) return false;
  const { error, count } = await supabaseAdmin()
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id)
    .eq("payment_status", "paid");
  if (error) throw new Error(error.message);
  return Boolean(count);
}

export async function markAwaitingPaid(
  reference: string,
  provider: PaymentProvider,
  amountKobo: number,
): Promise<ShopOrder | null> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .update({ payment_status: "paid", paid_at: now, updated_at: now })
    .eq("code", reference)
    .eq("payment_reference", reference)
    .eq("payment_provider", provider)
    .eq("payment_status", "awaiting_payment")
    .eq("total_kobo", amountKobo)
    .select("code");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return null;
  return loadOrder(reference);
}

export async function claimReceipt(id: string): Promise<ShopOrder | null> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .update({ receipt_sent_at: now, updated_at: now })
    .eq("id", id)
    .eq("payment_status", "paid")
    .is("receipt_sent_at", null)
    .select("code");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return null;
  const code = text((data[0] as { code?: unknown }).code);
  return code ? loadOrder(code) : null;
}

export async function releaseReceipt(id: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("orders")
    .update({ receipt_sent_at: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("payment_status", "paid");
  if (error) throw new Error(error.message);
}

export async function deleteAwaitingOrder(id: string): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select("id")
    .eq("id", id)
    .eq("payment_status", "awaiting_payment")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return;
  const items = await supabaseAdmin().from("order_items").delete().eq("order_id", id);
  if (items.error) throw new Error(items.error.message);
  const removed = await supabaseAdmin().from("orders").delete().eq("id", id).eq("payment_status", "awaiting_payment");
  if (removed.error) throw new Error(removed.error.message);
}
