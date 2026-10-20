import { SignJWT, jwtVerify } from "jose";
import { isAdminGoogleEmail } from "@/lib/google";

export const SESSION_COOKIE = "chellshub_session";
export const CUSTOMER_COOKIE = "chellshub_customer";

export type CustomerUser = {
  email: string;
  name: string;
};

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

type VerifiedSession =
  | { kind: "password"; username: string; version: string }
  | { kind: "google"; username: string; email: string };

async function verifySession(token: string | undefined): Promise<VerifiedSession | null> {
  if (!token) return null;
  const key = secretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (payload.role !== "admin") return null;
    if (typeof payload.username !== "string" || payload.username.length === 0) return null;

    if (payload.provider === "password") {
      return {
        kind: "password",
        username: payload.username,
        version: typeof payload.v === "string" ? payload.v : "",
      };
    }

    if (payload.provider === "google") {
      if (typeof payload.email !== "string") return null;
      const email = payload.email.trim().toLowerCase();
      if (!email.includes("@")) return null;
      return { kind: "google", username: payload.username, email };
    }

    return null;
  } catch {
    return null;
  }
}

export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  const verified = await verifySession(token);
  if (!verified) return null;

  if (verified.kind === "password") {
    if (verified.version !== passwordVersion()) return null;
    return { username: verified.username, provider: "password" };
  }

  if (!isAdminGoogleEmail(verified.email)) return null;
  return { username: verified.username, provider: "google", email: verified.email };
}

export async function readGoogleIdentity(
  token: string | undefined,
): Promise<{ username: string; email: string } | null> {
  const verified = await verifySession(token);
  if (!verified || verified.kind !== "google") return null;
  return { username: verified.username, email: verified.email };
}

export async function signCustomerSession(user: CustomerUser): Promise<string> {
  const key = secretKey();
  if (!key) throw new Error("SESSION_SECRET is not set");
  const email = user.email.trim().toLowerCase();
  const name = user.name.replace(/\s+/g, " ").trim().slice(0, 80);
  return new SignJWT({ role: "customer", provider: "google", email, name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function readCustomerSession(token: string | undefined): Promise<CustomerUser | null> {
  if (!token) return null;
  const key = secretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (payload.role !== "customer" || payload.provider !== "google") return null;
    if (typeof payload.email !== "string") return null;
    const email = payload.email.trim().toLowerCase();
    if (!email.includes("@")) return null;
    const name = typeof payload.name === "string" ? payload.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
    return { email, name };
  } catch {
    return null;
  }
}
