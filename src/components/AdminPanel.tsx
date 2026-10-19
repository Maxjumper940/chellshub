"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteProduct, saveProduct } from "@/app/admin/actions";
import type { ActionResult } from "@/lib/action-result";
import { preparePhoto } from "@/lib/prepare-photo";
import type { Product } from "@/lib/products";

const initialState: ActionResult | null = null;

export function AdminPanel({ products }: { products: Product[] }) {
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const handled = useRef<ActionResult | null>(null);
  const fileRef = useRef<File | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [hideNotice, setHideNotice] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<ActionResult | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const [state, submit, pending] = useActionState(
    async (_prev: ActionResult | null, formData: FormData): Promise<ActionResult> => {
      const chosen = fileRef.current;
      if (!formData.get("id") && !chosen) {
        return {
          ok: false,
          message: "Add a photo. You can take one with the camera or choose one from your gallery.",
        };
      }
      if (chosen) {
        try {
          formData.set("photo", await preparePhoto(chosen));
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not read that photo. Please try a JPG or PNG.";
          return { ok: false, message };
        }
      } else {
        formData.delete("photo");
      }
      return saveProduct(null, formData);
    },
    initialState,
  );

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    setEditing(null);
    fileRef.current = null;
    setFile(null);
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setFormKey((key) => key + 1);
    router.refresh();
  }, [state, router]);

  function chooseFile(next: File | null) {
    fileRef.current = next;
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return next ? URL.createObjectURL(next) : null;
    });
    setFile(next);
    setHideNotice(false);
  }

  function resetPhotoInputs() {
    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
  }

  function startEdit(product: Product) {
    setEditing(product);
    fileRef.current = null;
    setFile(null);
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setHideNotice(true);
    setDeleteMessage(null);
    setFormKey((key) => key + 1);
    resetPhotoInputs();
    document.getElementById("product-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditing(null);
    fileRef.current = null;
    setFile(null);
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setFormKey((key) => key + 1);
    resetPhotoInputs();
  }

  function onDelete(product: Product) {
    const confirmed = window.confirm(`Delete ${product.name}? It will be removed from the shop.`);
    if (!confirmed) return;
    startDelete(async () => {
      const result = await deleteProduct(product.id);
      setDeleteMessage(result);
      if (!result.ok) return;
      if (editing?.id === product.id) cancelEdit();
      router.refresh();
    });
  }

  const showSamples = products.some((product) => product.isSample);
  const notice = hideNotice ? null : state;
  const currentPhoto = preview ?? (editing ? `/media/${editing.imageFile}` : null);

  return (
    <div className="admin">
      <form
        id="product-form"
        key={`${editing?.id ?? "new"}-${formKey}`}
        className="form-card"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setHideNotice(false);
          setDeleteMessage(null);
          startTransition(() => {
            submit(formData);
          });
        }}
      >
        <h2>{editing ? "Edit this product" : "Add a product"}</h2>
        {editing ? <p className="hint">You are editing {editing.name}.</p> : null}
        <input type="hidden" name="id" value={editing?.id ?? ""} />

        {notice ? (
          <p className={notice.ok ? "status" : "alert"} role={notice.ok ? "status" : "alert"}>
            {notice.message}
          </p>
        ) : null}

        <div className="field">
          <span>Photo</span>
          <p className="hint">
            On a phone, Take a photo opens the camera. Choose a photo opens your gallery.
            {editing ? " Leave this empty to keep the current photo." : ""}
          </p>
          {currentPhoto ? <img className="photo-preview" src={currentPhoto} alt="" /> : null}
          <div className="photo-actions">
            <button type="button" className="button button-secondary" onClick={() => cameraRef.current?.click()}>
              Take a photo
            </button>
            <button type="button" className="button button-secondary" onClick={() => galleryRef.current?.click()}>
              Choose a photo
            </button>
          </div>
          {file ? <p className="hint">Selected: {file.name}</p> : null}
          {/* Two inputs: capture opens the camera, and a plain file input keeps the gallery. */}
          <input
            ref={cameraRef}
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              chooseFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <input
            ref={galleryRef}
            className="sr-only"
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              chooseFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </div>

        <label className="field">
          Product name
          <input name="name" type="text" maxLength={80} required defaultValue={editing?.name ?? ""} />
        </label>

        <label className="field">
          Price in naira
          <span className="price-field">
            <span aria-hidden="true">₦</span>
            <input
              name="price"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="1500"
              required
              defaultValue={editing?.priceInput ?? ""}
            />
          </span>
        </label>

        <div className="form-actions">
          <button className="button" type="submit" disabled={pending || isDeleting}>
            {pending ? "Saving..." : editing ? "Save changes" : "Save product"}
          </button>
          {editing ? (
            <button className="button button-secondary" type="button" onClick={cancelEdit}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>

      <section className="shelf-admin" aria-labelledby="shelf-heading">
        <h2 id="shelf-heading">In the shop now</h2>
        {showSamples ? (
          <p className="notice">
            The products marked Sample are examples so the pages are not empty. Delete them when you no longer want
            them. Deleted samples do not come back.
          </p>
        ) : null}
        {deleteMessage ? (
          <p className={deleteMessage.ok ? "status" : "alert"} role={deleteMessage.ok ? "status" : "alert"}>
            {deleteMessage.message}
          </p>
        ) : null}
        {products.length === 0 ? (
          <p className="empty">You have no products yet. Add your first one above. It will show on the shop page right away.</p>
        ) : (
          <ul className="shelf-list">
            {products.map((product) => (
              <li key={product.id} className="shelf-item">
                <img className="thumb" src={`/media/${product.imageFile}`} alt="" />
                <div className="shelf-copy">
                  <p className="product-name">{product.name}</p>
                  <p className="product-price">{product.priceLabel}</p>
                  {product.isSample ? <span className="badge">Sample</span> : null}
                </div>
                <div className="row-actions">
                  <button type="button" className="button button-secondary" onClick={() => startEdit(product)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button button-danger"
                    onClick={() => onDelete(product)}
                    disabled={isDeleting || pending}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
