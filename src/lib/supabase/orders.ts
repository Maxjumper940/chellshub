import { formatNaira } from "@/lib/money";
import {
  isOrderStatus,
  newOrderCode,
  quoteLines,
  type NewOrderInput,
  type OrderItem,
  type OrderResult,
  type ShopOrder,
} from "@/lib/orders";
import { getProduct } from "@/lib/supabase/products";
import { seedSupabase } from "@/lib/supabase/seed";
import { supabaseAdmin } from "@/lib/supabase/client";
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
  if (!isOrderStatus(status)) throw new Error("An order could not be read.");
  const items = Array.isArray(row.order_items) ? row.order_items.map((item) => mapItem(item as Record<string, unknown>)) : [];
  const createdAt = text(row.created_at);
  return {
    id: text(row.id),
    code: text(row.code),
    customerName: text(row.customer_name),
    phone: text(row.phone),
    address: text(row.address),
    city: text(row.city),
    notes: text(row.notes),
    status,
    totalKobo: asInt(row.total_kobo),
    totalLabel: formatNaira(asInt(row.total_kobo)),
    createdAt,
    whenLabel: "",
    items,
  };
}

// Before the order_address migration runs, create_shop_order_v2 does not exist.
// The old function still saves the order, with the address at the top of the notes.
function missingFunction(error: { code?: string; message: string }): boolean {
  return error.code === "PGRST202" || /could not find the function/i.test(error.message);
}

function notesWithAddress(input: NewOrderInput): string {
  const where = [input.address, input.city].filter(Boolean).join(", ");
  return [where ? `Address: ${where}` : "", input.notes].filter(Boolean).join("\n");
}

export async function createOrder(input: NewOrderInput): Promise<OrderResult> {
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
  const quote = quoteLines(ready.map((line) => ({ priceKobo: line.product.priceKobo, quantity: line.quantity })));
  if (!quote.ok) return quote;
  const totalKobo = quote.totalKobo;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = crypto.randomUUID();
    const code = newOrderCode();
    const shared = {
      p_id: id,
      p_code: code,
      p_customer_name: input.customerName,
      p_phone: input.phone,
      p_total_kobo: totalKobo,
      p_items: ready.map((line, position) => ({
        id: crypto.randomUUID(),
        product_id: line.product.id,
        product_name: line.product.name,
        unit_price_kobo: line.product.priceKobo ?? 0,
        quantity: line.quantity,
        position,
      })),
    };
    let { error } = await supabaseAdmin().rpc("create_shop_order_v2", {
      ...shared,
      p_address: input.address,
      p_city: input.city,
      p_notes: input.notes,
    });
    if (error && missingFunction(error)) {
      ({ error } = await supabaseAdmin().rpc("create_shop_order", { ...shared, p_notes: notesWithAddress(input) }));
    }
    if (!error) return { ok: true, code, totalKobo };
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

export async function orderCodeExists(code: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin().from("orders").select("code").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function orderStatusByCode(code: string): Promise<ShopOrder["status"] | null> {
  const { data, error } = await supabaseAdmin().from("orders").select("status").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  const status = text(data?.status);
  return isOrderStatus(status) ? status : null;
}

export async function setOrderStatus(id: string, status: ShopOrder["status"]): Promise<boolean> {
  if (!isUuid(id)) return false;
  const { error, count } = await supabaseAdmin()
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return Boolean(count);
}
