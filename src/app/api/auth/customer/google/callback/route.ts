import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  CUSTOMER_NEXT_COOKIE,
  CUSTOMER_STATE_COOKIE,
  customerCookieOptions,
  customerRedirectUri,
  safeNextPath,
} from "@/lib/customer-auth";
import { fetchGoogleProfile, publicOrigin } from "@/lib/google";
import { CUSTOMER_COOKIE, hasSessionSecret, signCustomerSession } from "@/lib/session-token";

export const dynamic = "force-dynamic";

function statesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function fail(origin: string, code: string): NextResponse {
  const login = new URL("/account/login", origin);
  login.searchParams.set("error", code);
  const response = NextResponse.redirect(login);
  response.cookies.set(CUSTOMER_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const origin = publicOrigin(request);
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError === "access_denied") return fail(origin, "google_cancelled");
  if (oauthError) return fail(origin, "google_failed");
  if (!hasSessionSecret()) return fail(origin, "google_incomplete");

  const state = request.nextUrl.searchParams.get("state") ?? "";
  const saved = request.cookies.get(CUSTOMER_STATE_COOKIE)?.value ?? "";
  if (!statesMatch(state, saved)) return fail(origin, "google_failed");

  const code = request.nextUrl.searchParams.get("code") ?? "";
  const profile = await fetchGoogleProfile(code, customerRedirectUri(origin));
  if (!profile) return fail(origin, "google_failed");
  if (!profile.emailVerified) return fail(origin, "google_unverified");

  const token = await signCustomerSession({ email: profile.email, name: profile.name });
  const nextPath = safeNextPath(request.cookies.get(CUSTOMER_NEXT_COOKIE)?.value ?? null);
  const response = NextResponse.redirect(new URL(nextPath, origin));
  response.cookies.set(CUSTOMER_COOKIE, token, customerCookieOptions());
  response.cookies.set(CUSTOMER_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  response.cookies.set(CUSTOMER_NEXT_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
