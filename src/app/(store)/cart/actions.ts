"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createOrder, deleteAwaitingOrder, parseCartLines } from "@/lib/orders";
import { configuredProviders, isConfiguredProvider, siteOrigin } from "@/lib/payments/config";
import { startFlutterwaveCheckout } from "@/lib/payments/flutterwave";
import { startPaystackCheckout } from "@/lib/payments/paystack";
import { parseAddress, parseCity, parseCustomerName, parseEmailAddress, parseNotes, parsePhone } from "@/lib/validate";

export type PlaceOrderResult =
  | { ok: true; message: string; code: string; redirectUrl?: string }
  | { ok: false; message: string };

function originFromHeaders(headerList: Headers): string {
  const host = headerList.get("x-forwarded-host")?.split(",")[0]?.trim() || headerList.get("host") || "localhost";
  const proto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  return siteOrigin({ url: `${proto}://${host}`, headers: headerList });
}

export async function placeOrder(_prev: PlaceOrderResult | null, formData: FormData): Promise<PlaceOrderResult> {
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

  const providerRaw = String(formData.get("provider") ?? "");
  if (providerRaw) {
    if (!isConfiguredProvider(providerRaw)) return { ok: false, message: "Choose a payment method that is set up." };
    const email = parseEmailAddress(String(formData.get("email") ?? ""));
    if (!email) return { ok: false, message: "Type an email address for the receipt." };

    const saved = await createOrder({
      customerName: name,
      phone,
      address,
      city,
      notes,
      customerEmail: email,
      paymentProvider: providerRaw,
      lines,
    });
    if (!saved.ok) return saved;

    const origin = originFromHeaders(await headers());
    const callbackUrl = `${origin}/api/payments/${providerRaw}/callback`;
    const started =
      providerRaw === "paystack"
        ? await startPaystackCheckout({
            email,
            amountKobo: saved.totalKobo,
            reference: saved.code,
            callbackUrl,
          })
        : await startFlutterwaveCheckout({
            email,
            name,
            phone,
            amountKobo: saved.totalKobo,
            reference: saved.code,
            callbackUrl,
          });

    if (!started.ok) {
      await deleteAwaitingOrder(saved.id);
      return started;
    }

    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return {
      ok: true,
      code: saved.code,
      redirectUrl: started.url,
      message: `Opening payment for ${saved.code}.`,
    };
  }

  if (configuredProviders().length > 0) {
    return { ok: false, message: "Choose a payment method to pay for this order." };
  }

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
