"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, ShoppingCart } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Glyph } from "@/components/Glyph";
import { flyToCart } from "@/components/fly-to-cart";

type Phase = "idle" | "adding" | "added";

export function AddToCartButton({
  productId,
  name,
  variant = "text",
}: {
  productId: string;
  name: string;
  variant?: "text" | "icon";
}) {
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

  const label = phase === "adding" ? "Adding…" : phase === "added" ? "Added" : "Add to cart";
  const icon = phase === "adding" ? LoaderCircle : phase === "added" ? Check : ShoppingCart;
  const accessible = phase === "idle" ? `Add ${name} to cart` : `Added ${name} to cart`;

  if (variant === "icon") {
    return (
      <button
        type="button"
        className={phase === "added" ? "cart-icon-button is-added" : "cart-icon-button"}
        onClick={onClick}
      >
        <span className="sr-only">{accessible}</span>
        <Glyph icon={icon} />
      </button>
    );
  }

  return (
    <button type="button" className={phase === "added" ? "button button-added" : "button"} onClick={onClick}>
      <span className="sr-only">{accessible}</span>
      <span aria-hidden="true" className="button-label">
        <Glyph icon={icon} />
        {label}
      </span>
    </button>
  );
}
