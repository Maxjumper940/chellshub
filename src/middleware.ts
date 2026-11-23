import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, HSTS_HEADER, SECURITY_HEADERS, SVG_MEDIA_CSP } from "@/lib/security-headers";
import { SESSION_COOKIE, readGoogleIdentity, readSession } from "@/lib/session-token";

function requestIsHttps(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "https") return true;
  if (forwarded === "http") return false;
  return request.nextUrl.protocol === "https:";
}

function policyFor(request: NextRequest, nonce: string): string {
  if (request.nextUrl.pathname.toLowerCase().endsWith(".svg")) {
    return SVG_MEDIA_CSP;
  }
  return contentSecurityPolicy(nonce, process.env.NODE_ENV !== "production", requestIsHttps(request));
}

function withSecurity(request: NextRequest, response: NextResponse, nonce: string): NextResponse {
  const https = requestIsHttps(request);
  const csp = policyFor(request, nonce);
  response.headers.set("Content-Security-Policy", csp);
  for (const header of SECURITY_HEADERS) response.headers.set(header.key, header.value);
  if (https) response.headers.set("Strict-Transport-Security", HSTS_HEADER);
  return response;
}

async function adminGate(request: NextRequest, pathname: string): Promise<NextResponse | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await readSession(token);

  if (pathname === "/admin/login") {
    if (session) return NextResponse.redirect(new URL("/admin", request.url));
    return null;
  }

  if (session) return null;
  // A signed Google cookie can belong to a helper. The database check happens
  // in the node page, because this edge layer cannot open SQLite or Supabase.
  const identity = await readGoogleIdentity(token);
  if (identity) return null;

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ ok: false, message: "Please sign in again." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export async function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policyFor(request, nonce));

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const gated = await adminGate(request, pathname);
    if (gated) return withSecurity(request, gated, nonce);
  }

  return withSecurity(request, NextResponse.next({ request: { headers: requestHeaders } }), nonce);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
