import { logout } from "@/app/admin/actions";
import { customerLogout } from "@/app/account/actions";
import { CartLink } from "@/components/CartLink";
import type { ShopAccess } from "@/lib/access";
import { SECTIONS } from "@/lib/sections";

export function SiteHeader({
  access,
  customerEmail,
}: {
  access: ShopAccess | null;
  customerEmail: string | null;
}) {
  const allowed = new Set<string>(access?.sections ?? []);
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
        <nav className="nav" aria-label="Main">
          <a href="/">Home</a>
          <a href="/shop">Shop</a>
          <CartLink />
          {customerEmail ? <a href="/account/orders">My orders</a> : null}
          {!customerEmail && !access ? <a href="/account/login">Sign in</a> : null}
          {access
            ? SECTIONS.filter((section) => allowed.has(section.id)).map((section) => (
                <a key={section.id} href={section.href}>
                  {section.label}
                </a>
              ))
            : null}
          {access?.kind === "owner" ? <a href="/admin/helpers">Helpers</a> : null}
          {access ? (
            <form action={logout}>
              <button className="link-button" type="submit">
                Log out
              </button>
            </form>
          ) : customerEmail ? (
            <form action={customerLogout}>
              <button className="link-button" type="submit">
                Log out
              </button>
            </form>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
