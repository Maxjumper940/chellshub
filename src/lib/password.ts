import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";

const DUMMY_HASH = "$2a$12$H8ipIQoXMjOeeOS5JVKVX.R4gAm.nUPL8Iln0E1l8/o8s6cgNdpyO";

function cleanEnv(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

export function readPasswordHash(): string {
  const raw = cleanEnv(process.env.ADMIN_PASSWORD_HASH);
  if (raw.startsWith("$2")) return raw;
  if (!raw) return "";
  const decoded = Buffer.from(raw, "base64").toString("utf8");
  if (decoded.startsWith("$2")) return decoded;
  return "";
}

export function authConfigError(): string | null {
  const secret = cleanEnv(process.env.SESSION_SECRET);
  if (secret.length < 32) {
    return "Login is not set up yet. The person hosting the site needs to set SESSION_SECRET to a long random value.";
  }
  if (!/^\$2[aby]\$\d{2}\$/.test(readPasswordHash())) {
    return "Login is not set up yet. The person hosting the site needs to set ADMIN_PASSWORD_HASH. The README explains how.";
  }
  return null;
}

export function expectedUsername(): string {
  const name = cleanEnv(process.env.ADMIN_USERNAME);
  return name || "admin";
}

function safeEqual(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

export async function verifyPassword(username: string, password: string): Promise<boolean> {
  const userOk = safeEqual(username.trim(), expectedUsername());
  const configured = readPasswordHash();
  const hash = configured || DUMMY_HASH;
  let passwordOk = false;
  try {
    passwordOk = await bcrypt.compare(password, hash);
  } catch {
    passwordOk = false;
  }
  return userOk && passwordOk && Boolean(configured);
}
