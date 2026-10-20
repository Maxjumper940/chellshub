"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addHelper, deleteHelper, pauseHelper, saveHelper } from "@/app/admin/helper-actions";
import type { ActionResult } from "@/lib/action-result";
import type { Helper } from "@/lib/helpers";
import { SECTIONS, type SectionId } from "@/lib/sections";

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
        startTransition(() => {
          submit(formData);
        });
      }}
    >
      <h2>Add a helper</h2>
      <p className="hint">They sign in with Google, using this address. They only see the sections you tick.</p>
      {state ? (
        <p className={state.ok ? "status" : "alert"} role={state.ok ? "status" : "alert"}>
          {state.message}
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

  const notice = message;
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
          startTransition(() => {
            submit(formData);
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
            {pending ? "Saving..." : "Save"}
          </button>
          <button className="button button-secondary" type="button" onClick={onPause} disabled={pending || pendingExtra}>
            {helper.paused ? "Turn back on" : "Pause"}
          </button>
          <button className="button button-danger" type="button" onClick={onRemove} disabled={pending || pendingExtra}>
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
          <p className="empty">No helpers yet. Add a Gmail address above and tick what they may open.</p>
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
