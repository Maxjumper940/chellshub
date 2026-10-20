"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, Save, UserMinus, UserPlus } from "lucide-react";
import { addHelper, deleteHelper, pauseHelper, saveHelper } from "@/app/admin/helper-actions";
import { Glyph } from "@/components/Glyph";
import { EmptyState } from "@/components/EmptyState";
import type { ActionResult } from "@/lib/action-result";
import type { Helper } from "@/lib/helpers";
import { NETWORK_ERROR } from "@/lib/messages";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { parseEmailAddress, parseHelperName } from "@/lib/validate";

export type HelperCard = Helper & { ownerAccount: boolean };

function SectionTicks({ selected }: { selected: readonly SectionId[] }) {
  return (
    <fieldset className="check-list">
      <legend>What they may open</legend>
      {SECTIONS.map((section) => (
        <label className="check-row" key={section.id}>
          <input
            type="checkbox"
            name="sections"
            value={section.id}
            defaultChecked={selected.includes(section.id)}
          />
          <span>
            <strong>{section.label}</strong>
            <span className="hint">{section.detail}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function AddHelperForm() {
  const router = useRouter();
  const handled = useRef<ActionResult | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [state, submit, pending] = useActionState(addHelper, null as ActionResult | null);
  const [local, setLocal] = useState<ActionResult | null>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    setFormKey((key) => key + 1);
    router.refresh();
  }, [state, router]);

  return (
    <form
      key={formKey}
      className="form-card"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (!parseEmailAddress(String(formData.get("email") ?? ""))) {
          setLocal({ ok: false, message: "Type a full email address, such as ada@gmail.com." });
          return;
        }
        if (parseHelperName(String(formData.get("name") ?? "")) === null) {
          setLocal({ ok: false, message: "The name must be 80 characters or fewer." });
          return;
        }
        if (formData.getAll("sections").length === 0) {
          setLocal({ ok: false, message: "Tick at least one section." });
          return;
        }
        setLocal(null);
        startTransition(() => {
          void Promise.resolve(submit(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
        });
      }}
    >
      <h2>Add a helper</h2>
      <p className="hint">They sign in with Google, using this address. They only see the sections you tick.</p>
      {local ?? state ? (
        <p className={(local ?? state)?.ok ? "status" : "alert"} role={(local ?? state)?.ok ? "status" : "alert"}>
          {(local ?? state)?.message}
        </p>
      ) : null}
      <label className="field">
        Gmail address
        <input name="email" type="email" autoComplete="off" inputMode="email" required maxLength={254} />
      </label>
      <label className="field">
        Name
        <input name="name" type="text" autoComplete="name" maxLength={80} placeholder="Optional" />
      </label>
      <SectionTicks selected={[]} />
      <div className="form-actions">
        <button className="button" type="submit" disabled={pending}>
          <Glyph icon={UserPlus} />
          {pending ? "Adding..." : "Add helper"}
        </button>
      </div>
    </form>
  );
}

function HelperEditor({ helper }: { helper: HelperCard }) {
  const router = useRouter();
  const handled = useRef<ActionResult | null>(null);
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [pendingExtra, startExtra] = useTransition();
  const [state, submit, pending] = useActionState(saveHelper, null as ActionResult | null);
  const [local, setLocal] = useState<ActionResult | null>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    setMessage(state);
    if (state.ok) router.refresh();
  }, [state, router]);

  function onPause() {
    startExtra(async () => {
      const result = await pauseHelper(helper.id, !helper.paused);
      setMessage(result);
      if (result.ok) router.refresh();
    });
  }

  function onRemove() {
    const who = helper.name || helper.email;
    if (!window.confirm(`Remove ${who}? They will not be able to sign in.`)) return;
    startExtra(async () => {
      const result = await deleteHelper(helper.id);
      setMessage(result);
      if (result.ok) router.refresh();
    });
  }

  const notice = local ?? message;
  return (
    <li className="form-card helper-card">
      <div className="order-head">
        <h2>{helper.name || helper.email}</h2>
        {helper.paused ? <span className="badge">Paused</span> : null}
      </div>
      {helper.name ? <p className="hint">{helper.email}</p> : null}
      {helper.ownerAccount ? (
        <p className="notice">This Gmail is an owner, so they can already open every section.</p>
      ) : null}
      {helper.paused ? (
        <p className="notice">Paused. They cannot open the dashboard until you turn them back on.</p>
      ) : null}
      {!helper.paused && helper.sections.length === 0 ? (
        <p className="notice">No sections ticked. They cannot open the dashboard until you tick one and save.</p>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          if (parseHelperName(String(formData.get("name") ?? "")) === null) {
            setLocal({ ok: false, message: "The name must be 80 characters or fewer." });
            return;
          }
          if (formData.getAll("sections").length === 0) {
            setLocal({ ok: false, message: "Tick at least one section." });
            return;
          }
          setLocal(null);
          startTransition(() => {
            void Promise.resolve(submit(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
          });
        }}
      >
        <input type="hidden" name="id" value={helper.id} />
        {notice ? (
          <p className={notice.ok ? "status" : "alert"} role={notice.ok ? "status" : "alert"}>
            {notice.message}
          </p>
        ) : null}
        <label className="field">
          Name
          <input name="name" type="text" maxLength={80} defaultValue={helper.name} placeholder="Optional" />
        </label>
        <SectionTicks selected={helper.sections} />
        <div className="form-actions">
          <button className="button" type="submit" disabled={pending || pendingExtra}>
            <Glyph icon={Save} size={16} />
            {pending ? "Saving..." : "Save"}
          </button>
          <button className="button button-secondary" type="button" onClick={onPause} disabled={pending || pendingExtra}>
            <Glyph icon={helper.paused ? Play : Pause} size={16} />
            {helper.paused ? "Turn back on" : "Pause"}
          </button>
          <button className="button button-danger" type="button" onClick={onRemove} disabled={pending || pendingExtra}>
            <Glyph icon={UserMinus} size={16} />
            Remove
          </button>
        </div>
      </form>
    </li>
  );
}

export function HelpersPanel({ helpers }: { helpers: HelperCard[] }) {
  return (
    <div className="admin">
      <AddHelperForm />
      <section className="shelf-admin" aria-labelledby="helpers-heading">
        <h2 id="helpers-heading">Helpers</h2>
        {helpers.length === 0 ? (
          <EmptyState
            title="No helpers yet"
            detail="Add a Gmail address above and tick what they may open. They sign in with Google."
          />
        ) : (
          <ul className="helper-list">
            {helpers.map((helper) => (
              <HelperEditor key={helper.id} helper={helper} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
