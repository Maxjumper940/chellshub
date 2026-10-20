"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/components/CartProvider";

export function ClearCart() {
  const { ready, clear } = useCart();
  const done = useRef(false);

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    clear();
  }, [ready, clear]);

  return null;
}
