"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const STORAGE_KEY = "chellshub-cart";
const MAX_QUANTITY = 99;

export type CartLine = {
  productId: string;
  quantity: number;
};

type CartValue = {
  ready: boolean;
  lines: CartLine[];
  count: number;
  bump: number;
  toast: string | null;
  add: (productId: string) => boolean;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  notify: (message: string) => void;
};

const CartContext = createContext<CartValue | null>(null);

function readStoredCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const lines: CartLine[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const productId = "productId" in item ? String(item.productId) : "";
      const quantity = "quantity" in item ? Number(item.quantity) : Number.NaN;
      if (!/^[0-9a-f-]{36}$/i.test(productId) || seen.has(productId)) continue;
      if (!Number.isInteger(quantity) || quantity < 1) continue;
      seen.add(productId);
      lines.push({ productId, quantity: Math.min(MAX_QUANTITY, quantity) });
    }
    return lines;
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setLines(readStoredCart());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Private windows can block storage. The cart still works until the page closes.
    }
  }, [lines, ready]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((message: string) => {
    setBump((value) => value + 1);
    setToast(message);
  }, []);

  // React may run the setLines updater later, so the 99 limit is checked against the latest lines here.
  const latest = useRef(lines);
  latest.current = lines;

  const add = useCallback((productId: string) => {
    const already = latest.current.find((line) => line.productId === productId);
    if (already && already.quantity >= MAX_QUANTITY) return false;
    setLines((current) => {
      const existing = current.find((line) => line.productId === productId);
      if (existing && existing.quantity >= MAX_QUANTITY) return current;
      if (!existing) return [...current, { productId, quantity: 1 }];
      return current.map((line) =>
        line.productId === productId ? { ...line, quantity: Math.min(MAX_QUANTITY, line.quantity + 1) } : line,
      );
    });
    return true;
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setLines((current) => {
      if (!Number.isInteger(quantity) || quantity < 1) {
        return current.filter((line) => line.productId !== productId);
      }
      return current.map((line) =>
        line.productId === productId ? { ...line, quantity: Math.min(MAX_QUANTITY, quantity) } : line,
      );
    });
  }, []);

  const remove = useCallback((productId: string) => {
    setLines((current) => current.filter((line) => line.productId !== productId));
  }, []);

  const clear = useCallback(() => {
    setLines([]);
  }, []);

  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const value = useMemo(
    () => ({ ready, lines, count, bump, toast, add, setQuantity, remove, clear, notify }),
    [ready, lines, count, bump, toast, add, setQuantity, remove, clear, notify],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {toast ? (
        <p className="toast" role="status">
          {toast}
        </p>
      ) : null}
    </CartContext.Provider>
  );
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("Cart is not available on this page.");
  return value;
}
