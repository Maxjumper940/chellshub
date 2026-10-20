"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from "lucide-react";
import { addCategory, removeCategory, saveCategoryName, shiftCategory } from "@/app/admin/category-actions";
import { Glyph } from "@/components/Glyph";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/categories";
import { NETWORK_ERROR } from "@/lib/messages";
import { parseCategoryName } from "@/lib/validate";

function noticeClass(result: ActionResult | null): string {
  return result?.ok ? "status" : "alert";
}

export function CategoryPanel({ categories }: { categories: Category[] }) {
  return (
    <section className="shelf-admin" aria-labelledby="categories-heading">
      <h2 id="categories-heading">Categories</h2>
      <p className="hint">
        Optional labels for the shop. Products without one stay Uncategorised. Deleting a category keeps its products.
      </p>
      <AddCategoryForm />
      {categories.length === 0 ? (
        <p className="empty">No categories yet. Add one, then choose it when you save a product.</p>
      ) : (
        <ul className="category-admin">
          {categories.map((category, index) => (
            <CategoryRow
              key={category.id}
              category={category}
              first={index === 0}
              last={index === categories.length - 1}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function AddCategoryForm() {
  const router = useRouter();
  const handled = useRef<ActionResult | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [local, setLocal] = useState<ActionResult | null>(null);
  const [state, submit, pending] = useActionState(addCategory, null as ActionResult | null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    setFormKey((key) => key + 1);
    router.refresh();
  }, [state, router]);

  const notice = local ?? state;

  return (
    <form
      key={formKey}
      className="form-card"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (!parseCategoryName(String(formData.get("name") ?? ""))) {
          setLocal({ ok: false, message: "Type a category name, up to 40 characters." });
          return;
        }
        setLocal(null);
        startTransition(() => {
          void Promise.resolve(submit(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
        });
      }}
    >
      <h2>Add a category</h2>
      {notice ? (
        <p className={noticeClass(notice)} role={notice.ok ? "status" : "alert"}>
          {notice.message}
        </p>
      ) : null}
      <label className="field">
        Category name
        <input name="name" type="text" maxLength={40} required placeholder="Bags" />
      </label>
      <button className="button" type="submit" disabled={pending}>
        <Glyph icon={Plus} />
        {pending ? "Adding…" : "Add category"}
      </button>
    </form>
  );
}

function CategoryRow({ category, first, last }: { category: Category; first: boolean; last: boolean }) {
  const router = useRouter();
  const handled = useRef<ActionResult | null>(null);
  const [local, setLocal] = useState<ActionResult | null>(null);
  const [state, submit, pending] = useActionState(saveCategoryName, null as ActionResult | null);
  const [shiftState, shift, shifting] = useActionState(shiftCategory, null as ActionResult | null);
  const [removeState, remove, removing] = useActionState(removeCategory, null as ActionResult | null);
  const busy = pending || shifting || removing;
  const notice = local ?? removeState ?? shiftState ?? state;

  useEffect(() => {
    const latest = removeState ?? shiftState ?? state;
    if (!latest?.ok || handled.current === latest) return;
    handled.current = latest;
    router.refresh();
  }, [state, shiftState, removeState, router]);

  return (
    <li className="form-card category-row-card">
      {notice ? (
        <p className={noticeClass(notice)} role={notice.ok ? "status" : "alert"}>
          {notice.message}
        </p>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          if (!parseCategoryName(String(formData.get("name") ?? ""))) {
            setLocal({ ok: false, message: "Type a category name, up to 40 characters." });
            return;
          }
          setLocal(null);
          startTransition(() => {
            void Promise.resolve(submit(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
          });
        }}
      >
        <input type="hidden" name="id" value={category.id} />
        <label className="field">
          Name
          <input name="name" type="text" maxLength={40} required defaultValue={category.name} />
        </label>
        <p className="hint">Shop link: /shop?category={category.slug}</p>
        <div className="form-actions">
          <button className="button" type="submit" disabled={busy}>
            <Glyph icon={Pencil} size={16} />
            {pending ? "Saving…" : "Rename"}
          </button>
          <button
            className="button button-secondary"
            type="button"
            disabled={busy || first}
            onClick={() => {
              const formData = new FormData();
              formData.set("id", category.id);
              formData.set("direction", "up");
              setLocal(null);
              startTransition(() => {
                void Promise.resolve(shift(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
              });
            }}
          >
            <Glyph icon={ChevronUp} size={16} />
            Up
          </button>
          <button
            className="button button-secondary"
            type="button"
            disabled={busy || last}
            onClick={() => {
              const formData = new FormData();
              formData.set("id", category.id);
              formData.set("direction", "down");
              setLocal(null);
              startTransition(() => {
                void Promise.resolve(shift(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
              });
            }}
          >
            <Glyph icon={ChevronDown} size={16} />
            Down
          </button>
          <button
            className="button button-danger"
            type="button"
            disabled={busy}
            onClick={() => {
              if (!window.confirm(`Delete ${category.name}? Products in it stay in the shop.`)) return;
              const formData = new FormData();
              formData.set("id", category.id);
              setLocal(null);
              startTransition(() => {
                void Promise.resolve(remove(formData)).catch(() => setLocal({ ok: false, message: NETWORK_ERROR }));
              });
            }}
          >
            <Glyph icon={Trash2} size={16} />
            {removing ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </li>
  );
}
