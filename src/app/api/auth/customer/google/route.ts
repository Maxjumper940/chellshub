import { NextResponse, type NextRequest } from "next/server";
import { cookieSecure } from "@/lib/auth";
import {
  CUSTOMER_NEXT_COOKIE,
  CUSTOMER_STATE_COOKIE,
  customerRedirectUri,
  safeNextPath,
} from "@/lib/customer-auth";
import { customerGoogleReady, googleClientId, publicOrigin } from "@/lib/google";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const origin = publicOrigin(request);
  const login = new URL("/account/login", origin);

  if (!customerGoogleReady()) {
    login.searchParams.set("error", "google_incomplete");
    return NextResponse.redirect(login);
  }

  const state = crypto.randomUUID() + crypto.randomUUID();
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", googleClientId());
  authUrl.searchParams.set("redirect_uri", customerRedirectUri(origin));
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authUrl);
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(),
    path: "/",
  };
  response.cookies.set(CUSTOMER_STATE_COOKIE, state, { ...cookie, maxAge: 60 * 10 });
  response.cookies.set(CUSTOMER_NEXT_COOKIE, safeNextPath(request.nextUrl.searchParams.get("next")), {
    ...cookie,
    maxAge: 60 * 10,
  });
  return response;
}
