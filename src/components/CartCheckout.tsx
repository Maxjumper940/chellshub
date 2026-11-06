"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, type PlaceOrderResult } from "@/app/(store)/cart/actions";
import { ArrowLeft, ArrowRight, CircleCheck, Mail, MapPin, Minus, Pencil, Phone, Plus, Trash2, User } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Glyph } from "@/components/Glyph";
import { useCart } from "@/components/CartProvider";
import { NETWORK_ERROR } from "@/lib/messages";
import { formatNaira } from "@/lib/money";
import type { PaymentProvider } from "@/lib/payments/assess";
import { parseAddress, parseCity, parseCustomerName, parseEmailAddress, parseNotes, parsePhone } from "@/lib/validate";

export type CartProduct = {
  id: string;
  name: string;
  priceKobo: number | null;
  priceLabel: string;
  imageUrl: string;
};

type Details = { name: string; phone: string; address: string; city: string; notes: string; email: string };

const EMPTY_DETAILS: Details = { name: "", phone: "", address: "", city: "", notes: "", email: "" };
const PAY_LABEL: Record<PaymentProvider, string> = {
  flutterwave: "Pay with Flutterwave",
  paystack: "Pay with Paystack",
};
const DETAILS_KEY = "chellshub-details";

function loadDetails(): Details | null {
  try {
    const raw = window.localStorage.getItem(DETAILS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Details>;
    return {
      name: String(parsed.name ?? ""),
      phone: String(parsed.phone ?? ""),
      address: String(parsed.address ?? ""),
      city: String(parsed.city ?? ""),
      notes: "",
      email: String(parsed.email ?? ""),
    };
  } catch {
    return null;
  }
}

function storeDetails(details: Details | null): void {
  try {
    if (details) {
      const { name, phone, address, city, email } = details;
      window.localStorage.setItem(DETAILS_KEY, JSON.stringify({ name, phone, address, city, email }));
    } else {
      window.localStorage.removeItem(DETAILS_KEY);
    }
  } catch {
    // Private windows can block storage. Checkout still works.
  }
}

function checkDetails(details: Details, requireEmail: boolean): string | null {
  if (!parseCustomerName(details.name)) return "Type your name, up to 80 characters.";
  if (!parsePhone(details.phone)) return "Type a phone number the shop can call, including the area code.";
  if (!parseAddress(details.address)) return "Type your delivery address: house number and street.";
  if (!parseCity(details.city)) return "Type your area or city, such as Lekki, Lagos.";
  if (parseNotes(details.notes) === null) return "Delivery notes must be 400 characters or fewer.";
  if (requireEmail && !parseEmailAddress(details.email)) return "Type an email address for the receipt.";
  return null;
}

export function CartCheckout({ products, providers }: { products: CartProduct[]; providers: PaymentProvider[] }) {
  const router = useRouter();
  const { ready, lines, setQuantity, remove, clear } = useCart();
  const [state, action, pending] = useActionState(placeOrder, null as PlaceOrderResult | null);
  const [clientMessage, setClientMessage] = useState<string | null>(null);
  const [details, setDetails] = useState<Details>(EMPTY_DETAILS);
  const [remember, setRemember] = useState(true);
  const [step, setStep] = useState<"details" | "review">("details");
  const moved = useRef(false);
  const reviewRef = useRef<HTMLElement>(null);
  const catalog = new Map(products.map((product) => [product.id, product]));

  useEffect(() => {
    const saved = loadDetails();
    if (saved) setDetails(saved);
  }, []);

  useEffect(() => {
    if (!state?.ok || moved.current) return;
    moved.current = true;
    clear();
    if (state.redirectUrl?.startsWith("https://")) {
      window.location.assign(state.redirectUrl);
      return;
    }
    router.push(`/order/${state.code}`);
  }, [state, clear, router]);

  useEffect(() => {
    if (step === "review") reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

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
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const serverMessage = state && !state.ok ? state.message : null;

  function update(field: keyof Details, value: string) {
    setDetails((current) => ({ ...current, [field]: value }));
  }

  function goToReview() {
    if (blocked) {
      setClientMessage("Remove items that have no price before you place the order.");
      return;
    }
    const problem = checkDetails(details, providers.length > 0);
    if (problem) {
      setClientMessage(problem);
      return;
    }
    setClientMessage(null);
    storeDetails(remember ? details : null);
    setStep("review");
  }

  function submitOrder(provider?: PaymentProvider) {
    const problem = blocked
      ? "Remove items that have no price before you place the order."
      : checkDetails(details, providers.length > 0);
    if (problem) {
      setClientMessage(problem);
      setStep("details");
      return;
    }
    setClientMessage(null);
    const formData = new FormData();
    formData.set("name", details.name);
    formData.set("phone", details.phone);
    formData.set("address", details.address);
    formData.set("city", details.city);
    formData.set("notes", details.notes);
    formData.set("cart", JSON.stringify(lines));
    if (provider) {
      formData.set("provider", provider);
      formData.set("email", details.email);
    }
    startTransition(() => {
      void Promise.resolve(action(formData)).catch(() => setClientMessage(NETWORK_ERROR));
    });
  }

  return (
    <div className="cart-layout">
      <ol className="checkout-steps" aria-label="Checkout steps">
        <li className="is-done">Cart</li>
        <li className={step === "details" ? "is-current" : "is-done"} aria-current={step === "details" ? "step" : undefined}>
          Delivery
        </li>
        <li className={step === "review" ? "is-current" : ""} aria-current={step === "review" ? "step" : undefined}>
          Confirm
        </li>
      </ol>

      {step === "details" ? (
        <>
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
            <span>
              Total <span className="hint">({itemCount} {itemCount === 1 ? "item" : "items"})</span>
            </span>
            <strong>{formatNaira(totalKobo)}</strong>
          </p>
          <p className="hint">
            {providers.length > 0
              ? "Prices are in Nigerian naira. You pay this total on the next step."
              : "Prices are in Nigerian naira. You do not pay on this page. The shop will contact you."}
          </p>

          <form
            className="form-card"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              goToReview();
            }}
          >
            <h2>Delivery details</h2>
            <p className="hint form-intro">Where should the shop bring your order?</p>
            {clientMessage || serverMessage ? (
              <p className="alert" role="alert">
                {clientMessage || serverMessage}
              </p>
            ) : null}
            <label className="field">
              Your name
              <input
                name="name"
                type="text"
                autoComplete="name"
                required
                maxLength={80}
                value={details.name}
                onChange={(event) => update("name", event.target.value)}
              />
            </label>
            <label className="field">
              Phone
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                required
                placeholder="0803 000 0000"
                value={details.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </label>
            <label className="field">
              Delivery address
              <input
                name="address"
                type="text"
                autoComplete="street-address"
                required
                maxLength={200}
                placeholder="House number and street"
                value={details.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </label>
            <label className="field">
              Area or city
              <input
                name="city"
                type="text"
                autoComplete="address-level2"
                required
                maxLength={80}
                placeholder="Lekki, Lagos"
                value={details.city}
                onChange={(event) => update("city", event.target.value)}
              />
            </label>
            {providers.length > 0 ? (
              <label className="field">
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  maxLength={254}
                  placeholder="you@gmail.com"
                  value={details.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </label>
            ) : null}
            <label className="field">
              Delivery notes
              <textarea
                name="notes"
                rows={3}
                maxLength={400}
                placeholder="Landmark, gate colour, or when to call. Optional."
                value={details.notes}
                onChange={(event) => update("notes", event.target.value)}
              />
            </label>
            <label className="check-row">
              <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              Remember my details on this phone
            </label>
            <button className="button button-wide" type="submit" disabled={blocked}>
              Review order
              <Glyph icon={ArrowRight} />
            </button>
          </form>
        </>
      ) : (
        <section ref={reviewRef} className="form-card review-card" aria-labelledby="review-heading">
          <h2 id="review-heading">Check your order</h2>
          <p className="hint form-intro">Make sure everything is right, then confirm.</p>
          {clientMessage || serverMessage ? (
            <p className="alert" role="alert">
              {clientMessage || serverMessage}
            </p>
          ) : null}

          <div className="review-block">
            <div className="review-head">
              <h3>Deliver to</h3>
              <button type="button" className="link-button" onClick={() => setStep("details")}>
                <Glyph icon={Pencil} size={14} />
                Change
              </button>
            </div>
            <p className="review-line">
              <Glyph icon={User} size={16} />
              {details.name.trim()}
            </p>
            <p className="review-line">
              <Glyph icon={Phone} size={16} />
              {details.phone.trim()}
            </p>
            <p className="review-line">
              <Glyph icon={MapPin} size={16} />
              <span>
                {details.address.trim()}
                <br />
                {details.city.trim()}
              </span>
            </p>
            {providers.length > 0 ? (
              <p className="review-line">
                <Glyph icon={Mail} size={16} />
                {details.email.trim()}
              </p>
            ) : null}
            {details.notes.trim() ? <p className="order-notes">{details.notes.trim()}</p> : null}
          </div>

          <div className="review-block">
            <div className="review-head">
              <h3>Items</h3>
              <button type="button" className="link-button" onClick={() => setStep("details")}>
                <Glyph icon={Pencil} size={14} />
                Change
              </button>
            </div>
            <ul className="order-items">
              {priced.map(({ line, product }) => (
                <li key={line.productId}>
                  {line.quantity} × {product.name}
                  <span>{formatNaira((product.priceKobo ?? 0) * line.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="cart-total">
              <span>Total</span>
              <strong>{formatNaira(totalKobo)}</strong>
            </p>
          </div>

          <p className="hint">
            {providers.length > 0
              ? "You pay the shop price on a secure page. The order is paid only after that payment is confirmed."
              : "You do not pay on this page. The shop will call to confirm payment and delivery."}
          </p>

          <div className="form-actions review-actions">
            {providers.length > 0 ? (
              providers.map((provider) => (
                <button
                  key={provider}
                  className={provider === providers[0] ? "button button-wide" : "button button-secondary button-wide"}
                  type="button"
                  onClick={() => submitOrder(provider)}
                  disabled={pending}
                >
                  {pending ? "Opening the payment page…" : PAY_LABEL[provider]}
                </button>
              ))
            ) : (
              <button className="button button-wide" type="button" onClick={() => submitOrder()} disabled={pending}>
                <Glyph icon={CircleCheck} />
                {pending ? "Placing order…" : "Confirm and place order"}
              </button>
            )}
            <button className="button button-secondary" type="button" onClick={() => setStep("details")} disabled={pending}>
              <Glyph icon={ArrowLeft} />
              Back
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
