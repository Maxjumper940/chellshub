export function OwnerNav({ current }: { current: "products" | "orders" }) {
  return (
    <nav className="owner-nav" aria-label="Owner">
      <a href="/admin" aria-current={current === "products" ? "page" : undefined}>
        Products
      </a>
      <a href="/admin/orders" aria-current={current === "orders" ? "page" : undefined}>
        Orders
      </a>
    </nav>
  );
}
