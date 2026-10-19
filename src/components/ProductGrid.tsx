"use client";

import { useEffect, useRef, useState } from "react";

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
            <button type="button" className="product-card" onClick={() => setActive(product)}>
              <span className="product-photo">
                <img src={`/media/${product.imageFile}`} alt="" />
              </span>
              <span className="product-body">
                <span className="product-name">{product.name}</span>
                <span className="product-price">{product.priceLabel}</span>
              </span>
            </button>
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
            <button type="button" className="button" onClick={() => setActive(null)}>
              Close
            </button>
          </>
        ) : null}
      </dialog>
    </>
  );
}
