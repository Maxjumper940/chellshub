"use client";

import { useEffect, useRef, useState } from "react";
import { AddToCartButton } from "@/components/AddToCartButton";

export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  imageFile: string;
};

export function ProductGrid({ products }: { products: ShopProduct[] }) {
  const [active, setActive] = useState<ShopProduct | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (active && !dialog.open) dialog.showModal();
    if (!active && dialog.open) dialog.close();
  }, [active]);

  if (products.length === 0) {
    return <p className="empty">Nothing is listed yet. Please check back soon.</p>;
  }

  return (
    <>
      <ul className="product-grid">
        {products.map((product) => (
          <li key={product.id}>
            <article className="product-card">
              <button
                type="button"
                className="product-photo-button"
                onClick={() => setActive(product)}
                aria-label={`View ${product.name}`}
              >
                <span className="product-photo">
                  <img src={`/media/${product.imageFile}`} alt="" />
                </span>
              </button>
              <div className="product-body">
                <p className="product-name">{product.name}</p>
                <p className="product-price">{product.priceLabel}</p>
              </div>
              <div className="product-actions">
                <AddToCartButton productId={product.id} name={product.name} />
              </div>
            </article>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label={active ? active.name : "Product photo"}
        onClose={() => setActive(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setActive(null);
        }}
      >
        {active ? (
          <>
            <img src={`/media/${active.imageFile}`} alt={active.name} />
            <div className="lightbox-caption">
              <p className="product-name">{active.name}</p>
              <p className="product-price">{active.priceLabel}</p>
            </div>
            <div className="lightbox-actions">
              <AddToCartButton productId={active.id} name={active.name} />
              <button type="button" className="button button-secondary" onClick={() => setActive(null)}>
                Close
              </button>
            </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}
