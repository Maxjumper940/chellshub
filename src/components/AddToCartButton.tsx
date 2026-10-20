"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { flyToCart } from "@/components/fly-to-cart";

type Phase = "idle" | "adding" | "added";

export function AddToCartButton({ productId, name }: { productId: string; name: string }) {
  const { add, notify } = useCart();
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer);
    };
  }, []);

  function onClick(event: React.MouseEvent<HTMLButtonElement>) {
    const accepted = add(productId);
    if (!accepted) {
      notify(`${name} is already at 99 in the cart.`);
      return;
    }

    const root = event.currentTarget.closest("article, dialog");
    const image = root?.querySelector("img");
    if (image instanceof HTMLImageElement) flyToCart(image, image.currentSrc || image.src);
    notify(`${name} added to cart`);

    for (const timer of timers.current) window.clearTimeout(timer);
    setPhase("adding");
    timers.current = [
      window.setTimeout(() => setPhase("added"), 220),
      window.setTimeout(() => setPhase("idle"), 1400),
    ];
  }

  const label = phase === "adding" ? "Adding…" : phase === "added" ? "✓ Added" : "Add to cart";

  return (
    <button type="button" className={phase === "added" ? "button button-added" : "button"} onClick={onClick}>
      <span className="sr-only">{phase === "idle" ? `Add ${name} to cart` : `${name} added to cart`}</span>
      <span aria-hidden="true">{label}</span>
    </button>
  );
}
