import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { decideGoogleLogin } from "@/lib/access";
import { cookieSecure, sessionCookieOptions } from "@/lib/auth";
import { getHelperByEmail } from "@/lib/helpers";
import {
  OAUTH_STATE_COOKIE,
  fetchGoogleProfile,
  googleRedirectUri,
  googleSetup,
  isAdminGoogleEmail,
  publicOrigin,
} from "@/lib/google";
import { SESSION_COOKIE, hasSessionSecret, signSession } from "@/lib/session-token";
import { addressKeys, hit, overLimit } from "@/lib/throttle";

export const dynamic = "force-dynamic";

function statesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function fail(origin: string, code: string): NextResponse {
  const login = new URL("/admin/login", origin);
  login.searchParams.set("error", code);
  const response = NextResponse.redirect(login);
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const origin = publicOrigin(request);
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError === "access_denied") return fail(origin, "google_cancelled");
  if (oauthError) return fail(origin, "google_failed");

  const keys = addressKeys(request.headers, "oauth-callback");
  if (await overLimit([keys.ipKey], 30, keys.globalKey, 120)) return fail(origin, "google_limited");
  await hit([keys.ipKey, keys.globalKey]);

  if (!hasSessionSecret() || googleSetup() !== "ready") return fail(origin, "google_incomplete");

  const state = request.nextUrl.searchParams.get("state") ?? "";
  const saved = request.cookies.get(OAUTH_STATE_COOKIE)?.value ?? "";
  if (!statesMatch(state, saved)) return fail(origin, "google_failed");

  const code = request.nextUrl.searchParams.get("code") ?? "";
  const profile = await fetchGoogleProfile(code, googleRedirectUri(origin));
  if (!profile) return fail(origin, "google_failed");
  if (!profile.emailVerified) return fail(origin, "google_unverified");

  let helper = null;
  if (!isAdminGoogleEmail(profile.email)) {
    try {
      helper = await getHelperByEmail(profile.email);
    } catch (error) {
      console.error("helper lookup failed", error);
      return fail(origin, "google_failed");
    }
  }
  const decision = decideGoogleLogin(profile.email, helper);
  if (!decision.ok) return fail(origin, decision.error);

  const token = await signSession({
    username: profile.email,
    provider: "google",
    email: profile.email,
  });
  const response = NextResponse.redirect(new URL(decision.redirectTo, origin));
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  });
  return response;
}
