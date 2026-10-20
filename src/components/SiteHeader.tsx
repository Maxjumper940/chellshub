"use client";

import { useEffect, useState } from "react";
import { Home, LayoutDashboard, LogIn, LogOut, Menu, Store, Users, X, ClipboardList, Package } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { CartLink } from "@/components/CartLink";
import { Glyph } from "@/components/Glyph";
import type { ShopAccess } from "@/lib/access";

export function SiteHeader({ access }: { access: ShopAccess | null }) {
  const [open, setOpen] = useState(false);
  const products = access?.sections.includes("products") ?? false;
  const orders = access?.sections.includes("orders") ?? false;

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
          <CartLink />
          <button
            type="button"
            className="menu-button"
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
    </header>
  );
}
