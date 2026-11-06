import { publicOrigin } from "@/lib/google";
import { isPaymentProvider, type PaymentProvider } from "@/lib/payments/assess";

function clean(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

export function paystackSecret(): string {
  return clean(process.env.PAYSTACK_SECRET_KEY);
}

export function paystackPublicKey(): string {
  return clean(process.env.PAYSTACK_PUBLIC_KEY);
}

export function flutterwaveSecret(): string {
  return clean(process.env.FLUTTERWAVE_SECRET_KEY);
}

export function flutterwavePublicKey(): string {
  return clean(process.env.FLUTTERWAVE_PUBLIC_KEY);
}

export function flutterwaveWebhookHash(): string {
  return clean(process.env.FLUTTERWAVE_WEBHOOK_HASH);
}

/** Flutterwave first. A button is shown only when that provider's secret key is set. */
export function configuredProviders(): PaymentProvider[] {
  const providers: PaymentProvider[] = [];
  if (flutterwaveSecret()) providers.push("flutterwave");
  if (paystackSecret()) providers.push("paystack");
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

/** Payment return URLs. PUBLIC_SITE_URL wins so Flutterwave always sends the customer back to the live shop. */
export function siteOrigin(request: { url: string; headers: Headers }): string {
  const configured = clean(process.env.PUBLIC_SITE_URL);
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      // A bad PUBLIC_SITE_URL falls through to the request host.
    }
  }
  return publicOrigin(request);
}
