"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";
import { deleteProduct, saveProduct, setProductPrice } from "@/app/admin/actions";
import { Glyph } from "@/components/Glyph";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/categories";
import { NETWORK_ERROR } from "@/lib/messages";
import { nairaToKobo } from "@/lib/money";
import { preparePhoto } from "@/lib/prepare-photo";
import type { Product } from "@/lib/products";
import { parseProductName } from "@/lib/validate";

const initialState: ActionResult | null = null;

export function AdminPanel({
  products,
  categories,
  startUnpriced = false,
}: {
  products: Product[];
  categories: Category[];
  startUnpriced?: boolean;
}) {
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
  const [clientMessage, setClientMessage] = useState<ActionResult | null>(null);
  const [askPrice, setAskPrice] = useState(false);
  const [priceFilter, setPriceFilter] = useState<"all" | "missing">(startUnpriced ? "missing" : "all");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [priceMessage, setPriceMessage] = useState<ActionResult | null>(null);
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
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
    setAskPrice(product.priceKobo === null);
    setHideNotice(true);
    setDeleteMessage(null);
    setFormKey((key) => key + 1);
    resetPhotoInputs();
    document.getElementById("product-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditing(null);
    setAskPrice(false);
    fileRef.current = null;
    setFile(null);
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setFormKey((key) => key + 1);
    resetPhotoInputs();
  }

  function saveInlinePrice(product: Product) {
    const price = priceDrafts[product.id] ?? "";
    setSavingPriceId(product.id);
    setPriceMessage(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", product.id);
      formData.set("price", price);
      try {
        const result = await setProductPrice(null, formData);
        setPriceMessage(result);
        if (result.ok) {
          setPriceDrafts((current) => {
            const next = { ...current };
            delete next[product.id];
            return next;
          });
          router.refresh();
        }
      } catch {
        setPriceMessage({ ok: false, message: NETWORK_ERROR });
      } finally {
        setSavingPriceId(null);
      }
    });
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
  const visibleProducts = priceFilter === "missing" ? products.filter((product) => product.priceKobo === null) : products;
  const notice = hideNotice ? null : state;
  const currentPhoto = preview ?? (editing ? editing.imageUrl : null);

  return (
    <div className="admin">
      <form
        id="product-form"
        key={`${editing?.id ?? "new"}-${formKey}`}
        className="form-card"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          const name = parseProductName(String(formData.get("name") ?? ""));
          const unpriced = formData.get("unpriced") === "on";
          const price = nairaToKobo(String(formData.get("price") ?? ""));
          if (!name) {
            setClientMessage({ ok: false, message: "Type a product name, up to 80 characters." });
            return;
          }
          if (!unpriced && price === null) {
            setClientMessage({ ok: false, message: "Type a price in naira, such as 1500 or 1500.50, or tick No price yet." });
            return;
          }
          if (!formData.get("id") && !fileRef.current) {
            setClientMessage({
              ok: false,
              message: "Add a photo. You can take one with the camera or choose one from your gallery.",
            });
            return;
          }
          setClientMessage(null);
          setHideNotice(false);
          setDeleteMessage(null);
          startTransition(() => {
            void Promise.resolve(submit(formData)).catch(() =>
              setClientMessage({ ok: false, message: NETWORK_ERROR }),
            );
          });
        }}
      >
        <h2>{editing ? "Edit this product" : "Add a product"}</h2>
        {editing ? <p className="hint">You are editing {editing.name}.</p> : null}
        <input type="hidden" name="id" value={editing?.id ?? ""} />

        {clientMessage ?? notice ? (
          <p className={(clientMessage ?? notice)?.ok ? "status" : "alert"} role={(clientMessage ?? notice)?.ok ? "status" : "alert"}>
            {(clientMessage ?? notice)?.message}
          </p>
        ) : null}

        <div className="field">
          <span>Photo</span>
          <p className="hint">
            On a phone, Take a photo opens the camera. Choose a photo opens your gallery.
            {editing ? " Leave this empty to keep the current photo." : ""}
          </p>
          {currentPhoto ? <img className="photo-preview" src={currentPhoto} alt="" decoding="async" /> : null}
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
          Description (optional)
          <textarea
            name="description"
            maxLength={1000}
            placeholder="Size, material, how to use it, or anything a customer should know."
            defaultValue={editing?.description ?? ""}
          />
          <span className="hint">Shown when a customer taps the product. Up to 1000 characters.</span>
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            name="unpriced"
            checked={askPrice}
            onChange={(event) => setAskPrice(event.target.checked)}
          />
          No price yet (Ask for price)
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
              required={!askPrice}
              disabled={askPrice}
              defaultValue={editing?.priceInput ?? ""}
            />
          </span>
        </label>

        <label className="field">
          Category
          <select name="category" defaultValue={editing?.categoryId ?? ""}>
            <option value="">Uncategorised</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <div className="form-actions">
          <button className="button" type="submit" disabled={pending || isDeleting}>
            <Glyph icon={editing ? Save : Plus} />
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
        <div className="shelf-filters">
          <button type="button" aria-pressed={priceFilter === "all"} onClick={() => setPriceFilter("all")}>
            All
          </button>
          <button type="button" aria-pressed={priceFilter === "missing"} onClick={() => setPriceFilter("missing")}>
            No price
            {products.some((product) => product.priceKobo === null) ? (
              <span className="nav-badge">{products.filter((product) => product.priceKobo === null).length}</span>
            ) : null}
          </button>
        </div>
        {priceMessage ? (
          <p className={priceMessage.ok ? "status" : "alert"} role={priceMessage.ok ? "status" : "alert"}>
            {priceMessage.message}
          </p>
        ) : null}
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
        ) : visibleProducts.length === 0 ? (
          <p className="empty">Every product has a price. Choose All to see the full list.</p>
        ) : (
          <ul className="shelf-list">
            {visibleProducts.map((product) => (
              <li key={product.id} className="shelf-item">
                <img className="thumb" src={product.imageUrl} alt="" loading="lazy" decoding="async" />
                <div className="shelf-copy">
                  <p className="product-name">{product.name}</p>
                  <p className="product-price">{product.priceLabel}</p>
                  <p className="hint">{product.categoryName ?? "Uncategorised"}</p>
                  {product.priceKobo === null ? <span className="badge badge-alert">No price</span> : null}
                  {product.isSample ? <span className="badge">Sample</span> : null}
                  <form
                      className="price-inline"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveInlinePrice(product);
                      }}
                    >
                      <label>
                        <span className="sr-only">Price in naira for {product.name}</span>
                        <span className="price-field">
                          <span aria-hidden="true">₦</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder={product.priceInput || "1500"}
                            value={priceDrafts[product.id] ?? ""}
                            onChange={(event) =>
                              setPriceDrafts((current) => ({ ...current, [product.id]: event.target.value }))
                            }
                          />
                        </span>
                      </label>
                      <button
                        className={product.priceKobo === null ? "button" : "button button-secondary"}
                        type="submit"
                        disabled={savingPriceId === product.id || !(priceDrafts[product.id] ?? "").trim()}
                      >
                        <Glyph icon={Save} size={16} />
                        {savingPriceId === product.id
                          ? "Saving..."
                          : product.priceKobo === null
                            ? "Save price"
                            : "Change price"}
                      </button>
                    </form>
                </div>
                <div className="row-actions">
                  <button type="button" className="button button-secondary" onClick={() => startEdit(product)}>
                    <Glyph icon={Pencil} size={16} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button button-danger"
                    onClick={() => onDelete(product)}
                    disabled={isDeleting || pending}
                  >
                    <Glyph icon={Trash2} size={16} />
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
