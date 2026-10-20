export type PaymentProvider = "paystack" | "flutterwave";

export type ChargeCheck = {
  provider: PaymentProvider;
  reference: string;
  amountKobo: number;
  currency: string;
};

export type OrderPayment = {
  code: string;
  totalKobo: number;
  paymentProvider: string;
  paymentStatus: string;
};

export type PaymentAssessment =
  | { ok: true; alreadyPaid: boolean }
  | { ok: false; reason: "missing" | "reference" | "provider" | "currency" | "amount" };

export function isPaymentProvider(value: string): value is PaymentProvider {
  return value === "paystack" || value === "flutterwave";
}

export function assessPayment(order: OrderPayment | null, charge: ChargeCheck): PaymentAssessment {
  if (!order) return { ok: false, reason: "missing" };
  if (charge.reference !== order.code) return { ok: false, reason: "reference" };
  if (charge.provider !== order.paymentProvider) return { ok: false, reason: "provider" };
  if (charge.currency !== "NGN") return { ok: false, reason: "currency" };
  if (!Number.isSafeInteger(charge.amountKobo) || charge.amountKobo !== order.totalKobo) {
    return { ok: false, reason: "amount" };
  }
  if (order.paymentStatus === "paid") return { ok: true, alreadyPaid: true };
  if (order.paymentStatus !== "awaiting_payment") return { ok: false, reason: "missing" };
  return { ok: true, alreadyPaid: false };
}

export function nairaAmountToKobo(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0) return null;
  const kobo = Math.round(amount * 100);
  if (!Number.isSafeInteger(kobo)) return null;
  if (Math.abs(amount * 100 - kobo) > 0.001) return null;
  return kobo;
}

export function koboToNairaString(kobo: number): string {
  const whole = Math.floor(Math.abs(kobo) / 100);
  const frac = Math.abs(kobo) % 100;
  return `${whole}.${String(frac).padStart(2, "0")}`;
}
