"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";

export function CartLink() {
  const { count, ready, bump } = useCart();
  const shown = ready ? count : 0;
  const [pop, setPop] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (!ready) return;
    if (first.current) {
      first.current = false;
      return;
    }
    setPop(true);
    const timer = window.setTimeout(() => setPop(false), 380);
    return () => window.clearTimeout(timer);
  }, [bump, ready]);

  return (
    <a className="cart-link" id="cart-target" href="/cart">
      Cart
      {shown > 0 ? (
        <span className={pop ? "cart-count is-bump" : "cart-count"}>{shown > 99 ? "99+" : shown}</span>
      ) : null}
      <span className="sr-only">{shown === 1 ? ", 1 item" : `, ${shown} items`}</span>
    </a>
  );
}
