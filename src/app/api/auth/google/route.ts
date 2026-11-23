import { NextResponse, type NextRequest } from "next/server";
import { cookieSecure } from "@/lib/auth";
import {
  OAUTH_STATE_COOKIE,
  googleClientId,
  googleRedirectUri,
  googleSetup,
  publicOrigin,
} from "@/lib/google";
import { hasSessionSecret } from "@/lib/session-token";
import { addressKeys, hit, overLimit } from "@/lib/throttle";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = publicOrigin(request);
  const login = new URL("/admin/login", origin);
  const keys = addressKeys(request.headers, "oauth");
  if (await overLimit([keys.ipKey], 30, keys.globalKey, 120)) {
    login.searchParams.set("error", "google_limited");
    return NextResponse.redirect(login);
  }
  await hit([keys.ipKey, keys.globalKey]);

  if (!hasSessionSecret() || googleSetup() !== "ready") {
    login.searchParams.set("error", "google_incomplete");
    return NextResponse.redirect(login);
  }

  const state = crypto.randomUUID() + crypto.randomUUID();
  const redirectUri = googleRedirectUri(origin);
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", googleClientId());
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 60 * 10,
  });
  return response;
}
