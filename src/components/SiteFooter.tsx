import { LayoutDashboard, LogIn, PackageSearch } from "lucide-react";
import { Glyph } from "@/components/Glyph";
import { LegalLinks } from "@/components/LegalLinks";
import type { ShopAccess } from "@/lib/access";

export function SiteFooter({ access }: { access: ShopAccess | null }) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p>ChellsHub · Prices in Nigerian naira (₦)</p>
        <a className="nav-link" href="/order">
          <Glyph icon={PackageSearch} />
          Track my order
        </a>
        {access ? (
          <a className="nav-link" href="/admin">
            <Glyph icon={LayoutDashboard} />
            Dashboard
          </a>
        ) : (
          <a className="nav-link" href="/admin/login">
            <Glyph icon={LogIn} />
            Sign in
          </a>
        )}
      </div>
      <div className="wrap">
        <LegalLinks className="footer-legal" label="Policies in the footer" />
      </div>
    </footer>
  );
}
