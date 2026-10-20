"use client";

import { startTransition, useActionState } from "react";
import { placeOrder, type PlaceOrderResult } from "@/app/cart/actions";
import { useCart } from "@/components/CartProvider";
import { formatNaira } from "@/lib/money";
import type { PaymentProvider } from "@/lib/payments/assess";

export type CartProduct = {
  id: string;
  name: string;
  priceKobo: number;
  priceLabel: string;
  imageUrl: string;
};

export type CheckoutCustomer = {
  name: string;
  email: string;
};

const PROVIDER_LABEL: Record<PaymentProvider, string> = {
  paystack: "Pay with Paystack",
  flutterwave: "Pay with Flutterwave",
};

export function CartCheckout({
  products,
  customer,
  providers,
  googleReady,
}: {
  products: CartProduct[];
  customer: CheckoutCustomer | null;
  providers: PaymentProvider[];
  googleReady: boolean;
}) {
  const { ready, lines, setQuantity, remove } = useCart();
  const [state, action, pending] = useActionState(placeOrder, null as PlaceOrderResult | null);
  const catalog = new Map(products.map((product) => [product.id, product]));

  if (!ready) {
    return <p className="empty">Loading your cart…</p>;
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
  const cartReady = available.length === rows.length;

  return (
    <div className="cart-layout">
      <ul className="cart-list">
        {rows.map(({ line, product }) => (
          <li key={line.productId} className="cart-item">
            {product ? (
              <img className="cart-photo" src={product.imageUrl} alt="" />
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
      <p className="hint">Prices are in Nigerian naira. The shop charges the prices saved on the shelf, in naira.</p>

      {customer ? (
        <form
          className="form-card"
          onSubmit={(event) => {
            event.preventDefault();
            const submitter = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null;
            const formData = new FormData(event.currentTarget, submitter);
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
          <p className="account-email">{customer.email}</p>
          <label className="field">
            Your name
            <input name="name" type="text" autoComplete="name" required maxLength={80} defaultValue={customer.name} />
          </label>
          <label className="field">
            Phone
            <input name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="0803 000 0000" />
          </label>
          <label className="field">
            Delivery notes
            <textarea name="notes" rows={3} maxLength={400} placeholder="Landmark, gate, or when to call. Optional." />
          </label>
          {providers.length === 0 ? (
            <p className="notice">Online payment is not set up on this shop yet.</p>
          ) : (
            <div className="pay-actions">
              {pending ? <p className="hint">Opening the payment page…</p> : null}
              {providers.map((provider) => (
                <button
                  key={provider}
                  className="button"
                  type="submit"
                  name="provider"
                  value={provider}
                  disabled={pending || !cartReady}
                >
                  {PROVIDER_LABEL[provider]}
                </button>
              ))}
            </div>
          )}
        </form>
      ) : (
        <div className="form-card">
          <h2>Sign in to pay</h2>
          <p className="lede">Sign in with Google before you place an order. This does not open the shop’s admin pages.</p>
          {googleReady ? (
            <a className="google-button" href="/api/auth/customer/google?next=%2Fcart">
              Continue with Google
            </a>
          ) : (
            <p className="notice">The Google button is hidden until the host finishes Google sign-in.</p>
          )}
        </div>
      )}
    </div>
  );
}
