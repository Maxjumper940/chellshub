"use client";

import { useCart } from "@/components/CartProvider";

export function CartLink() {
  const { count, ready } = useCart();
  const shown = ready ? count : 0;

  return (
    <a className="cart-link" href="/cart">
      Cart
      {shown > 0 ? <span className="cart-count">{shown > 99 ? "99+" : shown}</span> : null}
      <span className="sr-only">{shown === 1 ? ", 1 item" : `, ${shown} items`}</span>
    </a>
  );
}
