import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "chellshub_session";

function secretKey(): Uint8Array | null {
  const secret = (process.env.SESSION_SECRET ?? "").trim();
  if (secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

export function passwordVersion(): string {
  return (process.env.ADMIN_PASSWORD_HASH ?? "").trim().slice(-16);
}

export async function signSession(username: string): Promise<string> {
  const key = secretKey();
  if (!key) throw new Error("SESSION_SECRET is not set");
  return new SignJWT({ role: "admin", username, v: passwordVersion() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function readSession(token: string | undefined): Promise<{ username: string } | null> {
  if (!token) return null;
  const key = secretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (payload.role !== "admin" || payload.v !== passwordVersion()) return null;
    if (typeof payload.username !== "string" || payload.username.length === 0) return null;
    return { username: payload.username };
  } catch {
    return null;
  }
}
