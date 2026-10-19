import { logout } from "@/app/admin/actions";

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
          {owner ? <a href="/admin">Products</a> : null}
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
