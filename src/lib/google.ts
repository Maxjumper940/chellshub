export const OAUTH_STATE_COOKIE = "chellshub_oauth_state";

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export function adminGoogleEmails(): string[] {
  return clean(process.env.ADMIN_GOOGLE_EMAILS)
    .split(/[,;\s]+/)
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.includes("@"));
}

export function isAdminGoogleEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return adminGoogleEmails().includes(normalized);
}

export type GoogleSetup = "ready" | "partial" | "off";

export function googleSetup(): GoogleSetup {
  const id = Boolean(clean(process.env.GOOGLE_CLIENT_ID));
  const secret = Boolean(clean(process.env.GOOGLE_CLIENT_SECRET));
  const emails = adminGoogleEmails().length > 0;
  if (id && secret && emails) return "ready";
  if (id || secret || emails) return "partial";
  return "off";
}

export function googleClientId(): string {
  return clean(process.env.GOOGLE_CLIENT_ID);
}

export function googleClientSecret(): string {
  return clean(process.env.GOOGLE_CLIENT_SECRET);
}

export function googleRedirectUri(origin: string): string {
  const explicit = clean(process.env.GOOGLE_REDIRECT_URI);
  if (explicit) return explicit;
  return `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
}

export function publicOrigin(request: { url: string; headers: Headers }): string {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host")?.trim();
  if (forwardedProto && forwardedHost && /^https?$/.test(forwardedProto)) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export function googleErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case "google_denied":
      return "That Google account cannot open the shop tools.";
    case "google_paused":
      return "That helper is paused. Ask the owner to turn them back on.";
    case "google_unverified":
      return "Google did not confirm that email address. Try a different account.";
    case "google_cancelled":
      return "Google sign-in was cancelled.";
    case "google_incomplete":
      return "Google sign-in is not finished yet. The host still needs the client ID, secret, and owner email list.";
    case "google_failed":
      return "Google sign-in did not finish. Please try again.";
    default:
      return null;
  }
}

export type GoogleProfile = {
  email: string;
  emailVerified: boolean;
  name: string;
};

export async function fetchGoogleProfile(code: string, redirectUri: string): Promise<GoogleProfile | null> {
  const clientId = googleClientId();
  const clientSecret = googleClientSecret();
  if (!clientId || !clientSecret || !code) return null;

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return null;

  const tokenJson = (await tokenResponse.json()) as { access_token?: unknown };
  if (typeof tokenJson.access_token !== "string" || tokenJson.access_token.length === 0) return null;

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!profileResponse.ok) return null;

  const profile = (await profileResponse.json()) as { email?: unknown; email_verified?: unknown; name?: unknown };
  if (typeof profile.email !== "string" || !profile.email.includes("@")) return null;
  const name = typeof profile.name === "string" ? profile.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  return {
    email: profile.email.trim().toLowerCase(),
    emailVerified: profile.email_verified === true,
    name,
  };
}

export function customerGoogleReady(): boolean {
  return Boolean(googleClientId() && googleClientSecret() && hasSessionSecretSafe());
}

function hasSessionSecretSafe(): boolean {
  return clean(process.env.SESSION_SECRET).length >= 32;
}
