import { paystackSecret } from "@/lib/payments/config";
import type { ChargeCheck } from "@/lib/payments/assess";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function koboAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  return null;
}

export function readPaystackCharge(payload: unknown, reference: string): ChargeCheck | null {
  const body = asRecord(payload);
  const data = asRecord(body?.data);
  if (!data) return null;
  if (data.status !== "success") return null;
  const amountKobo = koboAmount(data.amount);
  const currency = typeof data.currency === "string" ? data.currency.toUpperCase() : "";
  const returned = typeof data.reference === "string" ? data.reference : "";
  if (amountKobo === null || !returned || returned !== reference) return null;
  return { provider: "paystack", reference: returned, amountKobo, currency };
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("https://")) return null;
  return value;
}

export async function startPaystackCheckout(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
}): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const secret = paystackSecret();
  if (!secret) return { ok: false, message: "Paystack is not set up yet." };

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: { order_code: input.reference },
    }),
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  const data = asRecord(asRecord(payload)?.data);
  const url = httpsUrl(data?.authorization_url);
  if (!response.ok || !url) {
    console.error("Paystack initialize failed", response.status);
    return { ok: false, message: "Paystack could not start the payment. Please try again." };
  }
  return { ok: true, url };
}

export async function verifyPaystackCharge(reference: string): Promise<ChargeCheck | null> {
  const secret = paystackSecret();
  if (!secret || !reference) return null;
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    console.error("Paystack verify failed", response.status);
    return null;
  }
  return readPaystackCharge(payload, reference);
}
