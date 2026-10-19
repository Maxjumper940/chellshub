import { cookies } from "next/headers";
import { SESSION_COOKIE, readSession, signSession, type SessionUser } from "@/lib/session-token";

export function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: cookieSecure(),
  };
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const jar = await cookies();
    return readSession(jar.get(SESSION_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function createSession(usernameOrClaims: string | SessionUser): Promise<void> {
  const token = await signSession(usernameOrClaims);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
