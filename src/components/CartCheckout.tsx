"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, type PlaceOrderResult } from "@/app/(store)/cart/actions";
import { Minus, Plus, Send, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Glyph } from "@/components/Glyph";
import { useCart } from "@/components/CartProvider";
import { NETWORK_ERROR } from "@/lib/messages";
import { formatNaira } from "@/lib/money";
import { parseCustomerName, parseNotes, parsePhone } from "@/lib/validate";

export type CartProduct = {
  id: string;
  name: string;
  priceKobo: number | null;
  priceLabel: string;
  imageUrl: string;
};

export function CartCheckout({ products }: { products: CartProduct[] }) {
  const router = useRouter();
  const { ready, lines, setQuantity, remove, clear } = useCart();
  const [state, action, pending] = useActionState(placeOrder, null as PlaceOrderResult | null);
  const [clientMessage, setClientMessage] = useState<string | null>(null);
  const moved = useRef(false);
  const catalog = new Map(products.map((product) => [product.id, product]));

  useEffect(() => {
    if (!state?.ok || moved.current) return;
    moved.current = true;
    clear();
    router.push(`/order/${state.code}`);
  }, [state, clear, router]);

  if (!ready) {
    return (
      <div className="skeleton-stack" aria-hidden="true">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-card" />
      </div>
    );
  }

  if (state?.ok) {
    return <p className="empty">Order {state.code} is in. Taking you to the confirmation…</p>;
  }

  if (lines.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        detail="Add something from the shop. It stays on this phone until you place the order or remove it."
        action={{ href: "/shop", label: "Browse the shop" }}
      />
    );
  }

  const rows = lines.map((line) => {
    const product = catalog.get(line.productId);
    return { line, product };
  });
  const priced = rows.flatMap((row) =>
    row.product && row.product.priceKobo !== null ? [{ ...row, product: row.product }] : [],
  );
  const blocked = rows.some((row) => !row.product || row.product.priceKobo === null);
  const totalKobo = priced.reduce((sum, row) => sum + (row.product.priceKobo ?? 0) * row.line.quantity, 0);

  return (
    <div className="cart-layout">
      <ul className="cart-list">
        {rows.map(({ line, product }) => (
          <li key={line.productId} className="cart-item">
            {product ? (
              <img className="cart-photo" src={product.imageUrl} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className="cart-photo cart-photo-missing" />
            )}
            <div className="cart-copy">
              <p className="product-name">{product ? product.name : "No longer in the shop"}</p>
              {product ? <p className="product-price">{product.priceLabel}</p> : null}
              {product ? (
                <div className="qty" aria-label={`Quantity for ${product.name}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.productId, line.quantity - 1)}
                    aria-label={`Decrease ${product.name}`}
                  >
                    <Glyph icon={Minus} size={16} />
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.productId, line.quantity + 1)}
                    aria-label={`Increase ${product.name}`}
                    disabled={line.quantity >= 99}
                  >
                    <Glyph icon={Plus} size={16} />
                  </button>
                </div>
              ) : null}
              <button type="button" className="link-button nav-link" onClick={() => remove(line.productId)}>
                <Glyph icon={Trash2} size={16} />
                Remove
              </button>
              {product && product.priceKobo !== null ? (
                <p className="cart-line-total">{formatNaira(product.priceKobo * line.quantity)}</p>
              ) : (
                <p className="hint">
                  {product
                    ? "This item has no price yet. Remove it, or ask the shop for the price."
                    : "Remove this item before you check out."}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="cart-total">
        <span>Total</span>
        <strong>{formatNaira(totalKobo)}</strong>
      </p>
      <p className="hint">Prices are in Nigerian naira. You do not pay on this page. The shop will contact you.</p>

      <form
        className="form-card"
        onSubmit={(event) => {
          event.preventDefault();
          if (blocked) {
            setClientMessage("Remove items that have no price before you place the order.");
            return;
          }
          const formData = new FormData(event.currentTarget);
          if (!parseCustomerName(String(formData.get("name") ?? ""))) {
            setClientMessage("Type your name, up to 80 characters.");
            return;
          }
          if (!parsePhone(String(formData.get("phone") ?? ""))) {
            setClientMessage("Type a phone number the shop can call, including the area code.");
            return;
          }
          if (parseNotes(String(formData.get("notes") ?? "")) === null) {
            setClientMessage("Delivery notes must be 400 characters or fewer.");
            return;
          }
          setClientMessage(null);
          startTransition(() => {
            void Promise.resolve(action(formData)).catch(() => setClientMessage(NETWORK_ERROR));
          });
        }}
      >
        <h2>Checkout</h2>
        {clientMessage || (state && !state.ok) ? (
          <p className="alert" role="alert">
            {clientMessage || state?.message}
          </p>
        ) : null}
        <input type="hidden" name="cart" value={JSON.stringify(lines)} />
        <label className="field">
          Your name
          <input name="name" type="text" autoComplete="name" required maxLength={80} />
        </label>
        <label className="field">
          Phone
          <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="0803 000 0000" />
        </label>
        <label className="field">
          Delivery notes
          <textarea name="notes" rows={3} maxLength={400} placeholder="Landmark, gate, or when to call. Optional." />
        </label>
        <button className="button" type="submit" disabled={pending || blocked}>
          <Glyph icon={Send} />
          {pending ? "Placing order…" : "Place order"}
        </button>
      </form>
    </div>
  );
}
