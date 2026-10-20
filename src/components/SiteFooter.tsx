import type { ShopAccess } from "@/lib/access";
import { sectionHome } from "@/lib/sections";

export function SiteFooter({ access }: { access: ShopAccess | null }) {
  const href = access ? sectionHome(access.sections) : "/admin/login";
  const label = access ? (access.kind === "owner" ? "Your products" : "Your tasks") : "Owner login";
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>ChellsHub · Prices in Nigerian naira (₦)</p>
        <a href={href}>{label}</a>
      </div>
    </footer>
  );
}
