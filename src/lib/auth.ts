import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ShopAccess } from "@/lib/access";
import { accessFromIdentity, sectionAllowed } from "@/lib/access";
import type { ActionResult } from "@/lib/action-result";
import { getHelperByEmail } from "@/lib/helpers";
import { sectionHome, type SectionId } from "@/lib/sections";
import { SESSION_COOKIE, readGoogleIdentity, readSession, signSession, type SessionUser } from "@/lib/session-token";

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
  jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
}

export async function getAccess(): Promise<ShopAccess | null> {
  let token: string | undefined;
  try {
    const jar = await cookies();
    token = jar.get(SESSION_COOKIE)?.value;
  } catch {
    return null;
  }

  const session = await readSession(token);
  if (session) return accessFromIdentity(session, null, null);

  const google = await readGoogleIdentity(token);
  if (!google) return null;
  const helper = await getHelperByEmail(google.email);
  return accessFromIdentity(null, google, helper);
}

export async function requireSection(section: SectionId): Promise<ShopAccess> {
  const access = await getAccess();
  if (!access) redirect("/admin/login");
  if (!sectionAllowed(access, section)) redirect(sectionHome(access.sections));
  return access;
}

export async function requireOwner(): Promise<ShopAccess> {
  const access = await getAccess();
  if (!access) redirect("/admin/login");
  if (access.kind !== "owner") redirect(sectionHome(access.sections));
  return access;
}

export async function denyUnless(section: SectionId): Promise<ActionResult | null> {
  const access = await getAccess();
  if (!access) return { ok: false, message: "Please sign in again." };
  if (!sectionAllowed(access, section)) {
    return { ok: false, message: "You cannot open that part of the shop." };
  }
  return null;
}

export async function denyUnlessOwner(): Promise<ActionResult | null> {
  const access = await getAccess();
  if (!access) return { ok: false, message: "Please sign in again." };
  if (access.kind !== "owner") return { ok: false, message: "Only the owner can change helpers." };
  return null;
}
