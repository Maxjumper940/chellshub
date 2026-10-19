import { logout } from "@/app/admin/actions";
import { CartLink } from "@/components/CartLink";

export function SiteHeader({ owner }: { owner: boolean }) {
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
          {owner ? <a href="/admin">Products</a> : null}
          {owner ? <a href="/admin/orders">Orders</a> : null}
          {owner ? (
            <form action={logout}>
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
