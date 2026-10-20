import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getAccess } from "@/lib/auth";
import { googleErrorMessage, googleSetup } from "@/lib/google";
import { authConfigError } from "@/lib/password";
import { sectionHome } from "@/lib/sections";
import { hasSessionSecret } from "@/lib/session-token";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner login",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const access = await getAccess();
  if (access) redirect(sectionHome(access.sections));

  const params = await searchParams;
  const google = googleSetup();
  const secretReady = hasSessionSecret();
  const passwordReady = authConfigError() === null;
  const googleReady = google === "ready" && secretReady;
  const googleError = googleErrorMessage(params.error);

  let setupMessage: string | null = null;
  if (!googleReady && !passwordReady) {
    if (!secretReady) {
      setupMessage =
        "Login is not set up yet. The person hosting the site needs to set SESSION_SECRET to a long random value.";
    } else if (google === "partial") {
      setupMessage =
        "Google sign-in is not finished. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and ADMIN_GOOGLE_EMAILS. The README explains how.";
    } else {
      setupMessage =
        "Login is not set up yet. Set ADMIN_PASSWORD_HASH, or set up Google sign-in. The README explains how.";
    }
  }

  return (
    <main id="content" className="page login-page">
      <div className="login-card">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          ChellsHub
        </a>
        <p className="eyebrow">Shop owner</p>
        <h1>Sign in</h1>
        <p className="lede">
          Customers shop without an account. The owner signs in here. Helpers the owner has added use the Google button
          too.
        </p>

        {googleError ? (
          <p className="alert" role="alert">
            {googleError}
          </p>
        ) : null}
        {setupMessage ? (
          <p className="alert" role="alert">
            {setupMessage}
          </p>
        ) : null}
        {google === "partial" && secretReady && passwordReady ? (
          <p className="notice">
            Google sign-in is only partly set up, so the Google button is hidden. The README lists GOOGLE_CLIENT_ID,
            GOOGLE_CLIENT_SECRET, and ADMIN_GOOGLE_EMAILS.
          </p>
        ) : null}

        {googleReady ? (
          <a className="google-button" href="/api/auth/google">
            <GoogleMark />
            Continue with Google
          </a>
        ) : null}

        {googleReady && passwordReady ? <p className="login-or">or</p> : null}
        {passwordReady ? <LoginForm /> : null}
      </div>
    </main>
  );
}
