"use client";

import { startTransition, useActionState, useState } from "react";
import { LogIn } from "lucide-react";
import { login } from "@/app/admin/actions";
import { Glyph } from "@/components/Glyph";
import type { ActionResult } from "@/lib/action-result";
import { NETWORK_ERROR } from "@/lib/messages";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null as ActionResult | null);
  const [local, setLocal] = useState<string | null>(null);

  return (
    <form
      className="login-form"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const username = String(formData.get("username") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        if (!username || !password) {
          setLocal("Type the username and password.");
          return;
        }
        setLocal(null);
        startTransition(() => {
          void Promise.resolve(action(formData)).catch(() => setLocal(NETWORK_ERROR));
        });
      }}
    >
      {local || (state && !state.ok) ? (
        <p className="alert" role="alert">
          {local || state?.message}
        </p>
      ) : null}
      {/* Honeypot: hidden from people and screen readers; bots that fill every field get refused. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Leave this empty
          <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <label className="field">
        Username
        <input name="username" type="text" autoComplete="username" required />
      </label>
      <label className="field">
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <button className="button" type="submit" disabled={pending}>
        <Glyph icon={LogIn} />
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
