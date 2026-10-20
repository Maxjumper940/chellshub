import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readGoogleIdentity, readSession } from "@/lib/session-token";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await readSession(token);

  if (pathname === "/admin/login") {
    if (session) return NextResponse.redirect(new URL("/admin", request.url));
    return NextResponse.next();
  }

  if (session) return NextResponse.next();
  // A signed Google cookie can belong to a helper. The database check happens
  // in the node page, because this edge layer cannot open SQLite or Supabase.
  const identity = await readGoogleIdentity(token);
  if (identity) return NextResponse.next();
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: ["/admin/:path*"],
};
