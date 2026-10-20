"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Home, LayoutDashboard, LogIn, LogOut, Menu, Search, Store, Users, X, ClipboardList, Package } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { CartLink } from "@/components/CartLink";
import { Glyph } from "@/components/Glyph";
import type { ShopAccess } from "@/lib/access";

export function SiteHeader({ access }: { access: ShopAccess | null }) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const products = access?.sections.includes("products") ?? false;
  const orders = access?.sections.includes("orders") ?? false;

  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(current);
    if (current) setSearchOpen(true);
  }, []);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <div className="wrap bar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          ChellsHub
        </a>
        <div className="bar-tools">
          <button
            type="button"
            className="icon-hit"
            aria-expanded={searchOpen}
            aria-controls="shop-search"
            onClick={() => setSearchOpen((value) => !value)}
          >
            <Glyph icon={Search} />
            <span className="sr-only">{searchOpen ? "Close search" : "Search products"}</span>
          </button>
          <CartLink compact />
          <button
            type="button"
            className="menu-button icon-hit"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <Glyph icon={open ? X : Menu} />
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
        <nav id="site-menu" className={open ? "nav is-open" : "nav"} aria-label="Main" onClick={() => setOpen(false)}>
          <a className="nav-link" href="/">
            <Glyph icon={Home} />
            Home
          </a>
          <a className="nav-link" href="/shop">
            <Glyph icon={Store} />
            Shop
          </a>
          <span className="menu-cart">
            <CartLink marked={false} />
          </span>
          {products ? (
            <a className="nav-link" href="/admin/products">
              <Glyph icon={Package} />
              Products
            </a>
          ) : null}
          {orders ? (
            <a className="nav-link" href="/admin/orders">
              <Glyph icon={ClipboardList} />
              Orders
            </a>
          ) : null}
          {access?.kind === "owner" ? (
            <a className="nav-link" href="/admin/helpers">
              <Glyph icon={Users} />
              Helpers
            </a>
          ) : null}
          {access ? (
            <a className="nav-link" href="/admin">
              <Glyph icon={LayoutDashboard} />
              Dashboard
            </a>
          ) : null}
          {access ? (
            <form action={logout}>
              <button className="link-button nav-link" type="submit">
                <Glyph icon={LogOut} />
                Sign out
              </button>
            </form>
          ) : (
            <a className="nav-link" href="/admin/login">
              <Glyph icon={LogIn} />
              Sign in
            </a>
          )}
        </nav>
      </div>
      {searchOpen ? (
        <form
          className="header-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const next = query.trim().slice(0, 80);
            router.push(next ? `/shop?q=${encodeURIComponent(next)}` : "/shop");
            setOpen(false);
          }}
        >
          <label className="sr-only" htmlFor="shop-search">
            Search products
          </label>
          <input
            id="shop-search"
            ref={searchRef}
            type="search"
            name="q"
            value={query}
            maxLength={80}
            placeholder="Search products"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button className="button" type="submit">
            Search
          </button>
        </form>
      ) : null}
    </header>
  );
}
