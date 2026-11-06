import { koboToNairaString, nairaAmountToKobo, type ChargeCheck } from "@/lib/payments/assess";
import { flutterwaveSecret } from "@/lib/payments/config";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function readFlutterwaveCharge(payload: unknown, reference: string): ChargeCheck | null {
  const body = asRecord(payload);
  const data = asRecord(body?.data);
  if (!data) return null;
  if (data.status !== "successful") return null;
  const amountKobo = nairaAmountToKobo(data.amount);
  const currency = typeof data.currency === "string" ? data.currency.toUpperCase() : "";
  const returned = typeof data.tx_ref === "string" ? data.tx_ref : "";
  if (amountKobo === null || !returned || returned !== reference) return null;
  return { provider: "flutterwave", reference: returned, amountKobo, currency };
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("https://")) return null;
  return value;
}

export async function startFlutterwaveCheckout(input: {
  email: string;
  name: string;
  phone: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
}): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const secret = flutterwaveSecret();
  if (!secret) return { ok: false, message: "Flutterwave is not set up yet." };

  const response = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: input.reference,
      amount: koboToNairaString(input.amountKobo),
      currency: "NGN",
      redirect_url: input.callbackUrl,
      customer: {
        email: input.email,
        name: input.name,
        phonenumber: input.phone,
      },
      customizations: {
        title: "ChellsHub",
        description: `Order ${input.reference}`,
      },
    }),
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  const data = asRecord(asRecord(payload)?.data);
  const url = httpsUrl(data?.link);
  if (!response.ok || !url) {
    console.error("Flutterwave initialize failed", response.status);
    return { ok: false, message: "Flutterwave could not start the payment. Please try again." };
  }
  return { ok: true, url };
}

export async function verifyFlutterwaveCharge(reference: string): Promise<ChargeCheck | null> {
  const secret = flutterwaveSecret();
  if (!secret || !reference) return null;
  const url = new URL("https://api.flutterwave.com/v3/transactions/verify_by_reference");
  url.searchParams.set("tx_ref", reference);
  const response = await fetch(url, { headers: { Authorization: `Bearer ${secret}` } });
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    console.error("Flutterwave verify failed", response.status);
    return null;
  }
  return readFlutterwaveCharge(payload, reference);
}
