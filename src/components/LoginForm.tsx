"use client";

import { startTransition, useActionState } from "react";
import { login } from "@/app/admin/actions";
import type { ActionResult } from "@/lib/action-result";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null as ActionResult | null);

  return (
    <form
      className="login-form"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => {
          action(formData);
        });
      }}
    >
      {state && !state.ok ? (
        <p className="alert" role="alert">
          {state.message}
        </p>
      ) : null}
      <label className="field">
        Username
        <input name="username" type="text" autoComplete="username" required />
      </label>
      <label className="field">
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
