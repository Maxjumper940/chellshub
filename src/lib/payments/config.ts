import { isPaymentProvider, type PaymentProvider } from "@/lib/payments/assess";

function clean(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

export function paystackSecret(): string {
  return clean(process.env.PAYSTACK_SECRET_KEY);
}

export function flutterwaveSecret(): string {
  return clean(process.env.FLUTTERWAVE_SECRET_KEY);
}

export function flutterwaveWebhookHash(): string {
  return clean(process.env.FLUTTERWAVE_WEBHOOK_HASH);
}

export function configuredProviders(): PaymentProvider[] {
  const providers: PaymentProvider[] = [];
  if (paystackSecret()) providers.push("paystack");
  if (flutterwaveSecret()) providers.push("flutterwave");
  return providers;
}

export function isConfiguredProvider(value: string): value is PaymentProvider {
  return isPaymentProvider(value) && configuredProviders().includes(value);
}

export function paymentProviderLabel(provider: string): string {
  if (provider === "paystack") return "Paystack";
  if (provider === "flutterwave") return "Flutterwave";
  return "Payment";
}

export function emailConfigured(): boolean {
  return Boolean(clean(process.env.RESEND_API_KEY) && clean(process.env.EMAIL_FROM));
}
