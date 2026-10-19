"use client";

import { useState } from "react";
import { useCart } from "@/components/CartProvider";

export function AddToCartButton({ productId, name }: { productId: string; name: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);

  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        add(productId);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1200);
      }}
    >
      <span className="sr-only">{added ? `${name} added to cart` : `Add ${name} to cart`}</span>
      <span aria-hidden="true">{added ? "Added" : "Add to cart"}</span>
    </button>
  );
}
