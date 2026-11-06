import { createHmac, timingSafeEqual } from "node:crypto";

export function safeEqualText(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function paystackSignature(rawBody: string, secret: string): string {
  return createHmac("sha512", secret).update(rawBody).digest("hex");
}

export function paystackSignatureMatches(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  return safeEqualText(paystackSignature(rawBody, secret), header.trim().toLowerCase());
}

export function flutterwaveHashMatches(header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  return safeEqualText(header.trim(), secret.trim());
}
