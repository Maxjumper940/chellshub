"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { saveShopWhatsApp } from "@/app/admin/settings-actions";
import { Glyph } from "@/components/Glyph";
import type { ActionResult } from "@/lib/action-result";

export function SettingsForm({ number }: { number: string }) {
  const [state, action, pending] = useActionState(saveShopWhatsApp, null as ActionResult | null);

  return (
    <form className="form-card" action={action}>
      <h2>WhatsApp number</h2>
      <p className="hint">
        Items with no price show an Ask for price button. It opens WhatsApp with this number and the product name.
      </p>
      {state ? (
        <p className={state.ok ? "status" : "alert"} role={state.ok ? "status" : "alert"}>
          {state.message}
        </p>
      ) : null}
      <label className="field">
        WhatsApp number
        <input name="whatsapp" type="tel" required defaultValue={number} autoComplete="tel" placeholder="+2349067998885" />
      </label>
      <button className="button" type="submit" disabled={pending}>
        <Glyph icon={Save} />
        {pending ? "Saving..." : "Save number"}
      </button>
    </form>
  );
}
