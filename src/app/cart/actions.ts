"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCustomer } from "@/lib/customer-auth";
import { publicOrigin } from "@/lib/google";
import { createOrder, deleteAwaitingOrder, parseCartLines } from "@/lib/orders";
import { isConfiguredProvider } from "@/lib/payments/config";
import { startFlutterwaveCheckout } from "@/lib/payments/flutterwave";
import { startPaystackCheckout } from "@/lib/payments/paystack";
import { parseCustomerName, parseNotes, parsePhone } from "@/lib/validate";

export type PlaceOrderResult = { ok: false; message: string };

function originFromHeaders(headerList: Headers): string {
  const host = headerList.get("x-forwarded-host")?.split(",")[0]?.trim() || headerList.get("host") || "localhost";
  const proto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  return publicOrigin({ url: `${proto}://${host}`, headers: headerList });
}

export async function placeOrder(_prev: PlaceOrderResult | null, formData: FormData): Promise<PlaceOrderResult> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Sign in with Google before you pay." };

  const provider = String(formData.get("provider") ?? "");
  if (!isConfiguredProvider(provider)) return { ok: false, message: "Choose a payment method that is set up." };

  const name = parseCustomerName(String(formData.get("name") ?? ""));
  if (!name) return { ok: false, message: "Type your name, up to 80 characters." };

  const phone = parsePhone(String(formData.get("phone") ?? ""));
  if (!phone) return { ok: false, message: "Type a phone number the shop can call, including the area code." };

  const notes = parseNotes(String(formData.get("notes") ?? ""));
  if (notes === null) return { ok: false, message: "Delivery notes must be 400 characters or fewer." };

  const lines = parseCartLines(String(formData.get("cart") ?? ""));
  if (!lines) return { ok: false, message: "Your cart is empty. Add something from the shop first." };

  const saved = await createOrder({
    customerName: name,
    phone,
    notes,
    customerEmail: customer.email,
    paymentProvider: provider,
    lines,
  });
  if (!saved.ok) return saved;

  const origin = originFromHeaders(await headers());
  const started =
    provider === "paystack"
      ? await startPaystackCheckout({
          email: customer.email,
          amountKobo: saved.totalKobo,
          reference: saved.code,
          callbackUrl: `${origin}/api/payments/paystack/callback`,
        })
      : await startFlutterwaveCheckout({
          email: customer.email,
          name,
          phone,
          amountKobo: saved.totalKobo,
          reference: saved.code,
          callbackUrl: `${origin}/api/payments/flutterwave/callback`,
        });

  if (!started.ok) {
    await deleteAwaitingOrder(saved.id);
    return started;
  }

  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
  redirect(started.url);
}
