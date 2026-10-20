"use client";

import { useEffect, useRef, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Glyph } from "@/components/Glyph";

export function CartLink({ marked = true, compact = false }: { marked?: boolean; compact?: boolean }) {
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
    <a
      className={compact ? "cart-link cart-link-compact icon-hit" : "cart-link nav-link"}
      {...(marked ? { id: "cart-target" } : {})}
      href="/cart"
    >
      <Glyph icon={ShoppingCart} />
      {compact ? <span className="sr-only">Cart</span> : "Cart"}
      {shown > 0 ? (
        <span className={pop ? "cart-count is-bump" : "cart-count"}>{shown > 99 ? "99+" : shown}</span>
      ) : null}
      <span className="sr-only">{shown === 1 ? ", 1 item" : `, ${shown} items`}</span>
    </a>
  );
}
