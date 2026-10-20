import { cookies } from "next/headers";
import { cookieSecure } from "@/lib/auth";
import { CUSTOMER_COOKIE, readCustomerSession, type CustomerUser } from "@/lib/session-token";

export const CUSTOMER_STATE_COOKIE = "chellshub_customer_oauth_state";
export const CUSTOMER_NEXT_COOKIE = "chellshub_customer_next";

export function customerCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: cookieSecure(),
  };
}

export async function getCustomer(): Promise<CustomerUser | null> {
  try {
    const jar = await cookies();
    return readCustomerSession(jar.get(CUSTOMER_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function clearCustomerSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(CUSTOMER_COOKIE);
}

export function safeNextPath(value: string | null): string {
  if (!value) return "/cart";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/cart";
  if (value.startsWith("/admin") || value.startsWith("/api")) return "/cart";
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value) || value.length > 200) return "/cart";
  return value;
}

export function customerRedirectUri(origin: string): string {
  return `${origin.replace(/\/$/, "")}/api/auth/customer/google/callback`;
}
