"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { AddToCartButton } from "@/components/AddToCartButton";
import { EmptyState } from "@/components/EmptyState";
import { Glyph } from "@/components/Glyph";
import { ProductReviews } from "@/components/ProductReviews";
import { formatShopPrice } from "@/lib/money";

export type ShopProduct = {
  id: string;
  name: string;
  description: string;
  priceKobo: number | null;
  imageUrl: string;
  categoryName?: string | null;
  askHref: string | null;
};

function PriceSlot({ product }: { product: ShopProduct }) {
  if (product.askHref) {
    return (
      <a className="product-ask" href={product.askHref} target="_blank" rel="noopener noreferrer">
        <Glyph icon={MessageCircle} size={14} />
        Ask for price
        <span className="sr-only"> of {product.name} on WhatsApp</span>
      </a>
    );
  }
  if (product.priceKobo === null) return <p className="product-price">Ask for price</p>;
  return <p className="product-price">{formatShopPrice(product.priceKobo)}</p>;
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
              <p className="product-category" {...(product.categoryName ? {} : { "aria-hidden": true })}>
                {product.categoryName ?? "\u00a0"}
              </p>
              <p className="product-name">{product.name}</p>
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
                    loading={index < 4 ? "eager" : "lazy"}
                    decoding="async"
                  />
                </span>
              </button>
              <div className="product-buy">
                <PriceSlot product={product} />
                {product.askHref || product.priceKobo === null ? null : (
                  <div className="product-actions">
                    <AddToCartButton productId={product.id} name={product.name} variant="icon" />
                  </div>
                )}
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
            <div className="lightbox-top">
              <button type="button" className="lightbox-close" onClick={() => setActive(null)}>
                <Glyph icon={X} />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <img src={active.imageUrl} alt={active.name} decoding="async" />
            <div className="lightbox-caption">
              {active.categoryName ? <p className="product-category">{active.categoryName}</p> : null}
              <p className="product-name">{active.name}</p>
              <PriceSlot product={active} />
            </div>
            {active.askHref || active.priceKobo === null ? null : (
              <div className="lightbox-actions">
                <AddToCartButton productId={active.id} name={active.name} />
              </div>
            )}
            <section className="product-section" aria-labelledby={`about-${active.id}`}>
              <h3 id={`about-${active.id}`}>Description</h3>
              {active.description ? (
                <p className="product-description">{active.description}</p>
              ) : (
                <p className="hint">The shop has not added a description yet.</p>
              )}
            </section>
            <ProductReviews key={active.id} productId={active.id} productName={active.name} />
          </>
        ) : null}
      </dialog>
    </>
  );
}
