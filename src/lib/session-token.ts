import { SignJWT, jwtVerify } from "jose";
import { isAdminGoogleEmail } from "@/lib/google";

export const SESSION_COOKIE = "chellshub_session";

export type SessionUser = {
  username: string;
  provider: "password" | "google";
  email?: string;
};

function secretKey(): Uint8Array | null {
  const secret = (process.env.SESSION_SECRET ?? "").trim();
  if (secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

export function hasSessionSecret(): boolean {
  return secretKey() !== null;
}

export function passwordVersion(): string {
  return (process.env.ADMIN_PASSWORD_HASH ?? "").trim().slice(-16);
}

export async function signSession(usernameOrClaims: string | SessionUser): Promise<string> {
  const key = secretKey();
  if (!key) throw new Error("SESSION_SECRET is not set");

  const claims: SessionUser =
    typeof usernameOrClaims === "string"
      ? { username: usernameOrClaims, provider: "password" }
      : usernameOrClaims;

  const payload: Record<string, string> = {
    role: "admin",
    username: claims.username,
    provider: claims.provider,
  };

  if (claims.provider === "google") {
    payload.email = (claims.email ?? "").trim().toLowerCase();
  } else {
    payload.v = passwordVersion();
  }

  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const key = secretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (payload.role !== "admin") return null;
    if (typeof payload.username !== "string" || payload.username.length === 0) return null;

    if (payload.provider === "password") {
      if (payload.v !== passwordVersion()) return null;
      return { username: payload.username, provider: "password" };
    }

    if (payload.provider === "google") {
      if (typeof payload.email !== "string") return null;
      const email = payload.email.trim().toLowerCase();
      if (!isAdminGoogleEmail(email)) return null;
      return { username: payload.username, provider: "google", email };
    }

    return null;
  } catch {
    return null;
  }
}
