"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { AddToCartButton } from "@/components/AddToCartButton";
import { EmptyState } from "@/components/EmptyState";
import { Glyph } from "@/components/Glyph";

export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  imageUrl: string;
  categoryName?: string | null;
  askHref: string | null;
};

function BuyOrAsk({ product }: { product: ShopProduct }) {
  if (product.askHref) {
    return (
      <a className="button" href={product.askHref} target="_blank" rel="noopener noreferrer">
        <Glyph icon={MessageCircle} />
        Ask for price
      </a>
    );
  }
  return <AddToCartButton productId={product.id} name={product.name} />;
}

export function ProductGrid({ products, listKey = "all" }: { products: ShopProduct[]; listKey?: string }) {
  const [active, setActive] = useState<ShopProduct | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (active && !dialog.open) dialog.showModal();
    if (!active && dialog.open) dialog.close();
  }, [active]);

  if (products.length === 0) {
    return (
      <EmptyState
        title="Nothing is listed yet"
        detail="The shelf is empty for now. Please check back soon."
      />
    );
  }

  return (
    <>
      <ul className="product-grid" key={listKey}>
        {products.map((product, index) => (
          <li key={product.id}>
            <article className="product-card">
              <button
                type="button"
                className="product-photo-button"
                onClick={() => setActive(product)}
                aria-label={`View ${product.name}`}
              >
                <span className="product-photo">
                  <img
                    src={product.imageUrl}
                    alt=""
                    loading={index < 2 ? "eager" : "lazy"}
                    decoding="async"
                  />
                </span>
              </button>
              <div className="product-body">
                <p className="product-name">{product.name}</p>
                <p className="product-price">{product.priceLabel}</p>
                {product.categoryName ? <p className="product-category">{product.categoryName}</p> : null}
              </div>
              <div className="product-actions">
                <BuyOrAsk product={product} />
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
            <img src={active.imageUrl} alt={active.name} decoding="async" />
            <div className="lightbox-caption">
              <p className="product-name">{active.name}</p>
              <p className="product-price">{active.priceLabel}</p>
            </div>
            <div className="lightbox-actions">
              <BuyOrAsk product={active} />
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
