"use server";

import { revalidatePath } from "next/cache";
import { createOrder, parseCartLines } from "@/lib/orders";
import { parseCustomerName, parseNotes, parsePhone } from "@/lib/validate";

export type PlaceOrderResult = { ok: true; message: string; code: string } | { ok: false; message: string };

export async function placeOrder(_prev: PlaceOrderResult | null, formData: FormData): Promise<PlaceOrderResult> {
  const name = parseCustomerName(String(formData.get("name") ?? ""));
  if (!name) return { ok: false, message: "Type your name, up to 80 characters." };

  const phone = parsePhone(String(formData.get("phone") ?? ""));
  if (!phone) return { ok: false, message: "Type a phone number the shop can call, including the area code." };

  const notes = parseNotes(String(formData.get("notes") ?? ""));
  if (notes === null) return { ok: false, message: "Delivery notes must be 400 characters or fewer." };

  const lines = parseCartLines(String(formData.get("cart") ?? ""));
  if (!lines) return { ok: false, message: "Your cart is empty. Add something from the shop first." };

  const saved = await createOrder({ customerName: name, phone, notes, lines });
  if (!saved.ok) return saved;

  revalidatePath("/admin/orders");
  return {
    ok: true,
    code: saved.code,
    message: `Order ${saved.code} is with the shop.`,
  };
}
