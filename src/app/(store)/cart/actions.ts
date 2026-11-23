"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createOrder, parseCartLines } from "@/lib/orders";
import { addressKeys, CHECKOUT_LIMIT_MESSAGE, hit, overLimit } from "@/lib/throttle";
import { parseAddress, parseCity, parseCustomerName, parseNotes, parsePhone } from "@/lib/validate";

export type PlaceOrderResult = { ok: true; message: string; code: string } | { ok: false; message: string };

export async function placeOrder(_prev: PlaceOrderResult | null, formData: FormData): Promise<PlaceOrderResult> {
  const keys = addressKeys(await headers(), "checkout");
  if (await overLimit([keys.ipKey], 20, keys.globalKey, 120)) {
    return { ok: false, message: CHECKOUT_LIMIT_MESSAGE };
  }
  await hit([keys.ipKey, keys.globalKey]);

  const name = parseCustomerName(String(formData.get("name") ?? ""));
  if (!name) return { ok: false, message: "Type your name, up to 80 characters." };

  const phone = parsePhone(String(formData.get("phone") ?? ""));
  if (!phone) return { ok: false, message: "Type a phone number the shop can call, including the area code." };

  const address = parseAddress(String(formData.get("address") ?? ""));
  if (!address) return { ok: false, message: "Type your delivery address: house number and street." };

  const city = parseCity(String(formData.get("city") ?? ""));
  if (!city) return { ok: false, message: "Type your area or city, such as Lekki, Lagos." };

  const notes = parseNotes(String(formData.get("notes") ?? ""));
  if (notes === null) return { ok: false, message: "Delivery notes must be 400 characters or fewer." };

  const lines = parseCartLines(String(formData.get("cart") ?? ""));
  if (!lines) return { ok: false, message: "Your cart is empty. Add something from the shop first." };

  const saved = await createOrder({ customerName: name, phone, address, city, notes, lines });
  if (!saved.ok) return saved;

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return {
    ok: true,
    code: saved.code,
    message: `Order ${saved.code} is with the shop.`,
  };
}
