"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, type PlaceOrderResult } from "@/app/cart/actions";
import { useCart } from "@/components/CartProvider";
import { formatNaira } from "@/lib/money";

export type CartProduct = {
  id: string;
  name: string;
  priceKobo: number;
  priceLabel: string;
  imageFile: string;
};

export function CartCheckout({ products }: { products: CartProduct[] }) {
  const router = useRouter();
  const { ready, lines, setQuantity, remove, clear } = useCart();
  const [state, action, pending] = useActionState(placeOrder, null as PlaceOrderResult | null);
  const moved = useRef(false);
  const catalog = new Map(products.map((product) => [product.id, product]));

  useEffect(() => {
    if (!state?.ok || moved.current) return;
    moved.current = true;
    clear();
    router.push(`/order/${state.code}`);
  }, [state, clear, router]);

  if (!ready) {
    return <p className="empty">Loading your cart…</p>;
  }

  if (state?.ok) {
    return <p className="empty">Order {state.code} is in. Taking you to the confirmation…</p>;
  }

  if (lines.length === 0) {
    return (
      <div className="empty-cart">
        <p className="empty">Your cart is empty.</p>
        <a className="button" href="/shop">
          Browse the shop
        </a>
      </div>
    );
  }

  const rows = lines.map((line) => {
    const product = catalog.get(line.productId);
    return { line, product };
  });
  const available = rows.flatMap((row) => (row.product ? [{ ...row, product: row.product }] : []));
  const totalKobo = available.reduce((sum, row) => sum + row.product.priceKobo * row.line.quantity, 0);

  return (
    <div className="cart-layout">
      <ul className="cart-list">
        {rows.map(({ line, product }) => (
          <li key={line.productId} className="cart-item">
            {product ? (
              <img className="cart-photo" src={`/media/${product.imageFile}`} alt="" />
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
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.productId, line.quantity + 1)}
                    aria-label={`Increase ${product.name}`}
                    disabled={line.quantity >= 99}
                  >
                    +
                  </button>
                </div>
              ) : null}
              <button type="button" className="link-button" onClick={() => remove(line.productId)}>
                Remove
              </button>
              {product ? (
                <p className="cart-line-total">{formatNaira(product.priceKobo * line.quantity)}</p>
              ) : (
                <p className="hint">Remove this item before you check out.</p>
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
          const formData = new FormData(event.currentTarget);
          startTransition(() => {
            action(formData);
          });
        }}
      >
        <h2>Checkout</h2>
        {state && !state.ok ? (
          <p className="alert" role="alert">
            {state.message}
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
        <button className="button" type="submit" disabled={pending}>
          {pending ? "Placing order…" : "Place order"}
        </button>
      </form>
    </div>
  );
}
