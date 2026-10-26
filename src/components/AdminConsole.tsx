"use client";

import { useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  FileUp,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Moon,
  Package,
  Settings,
  Sun,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/app/admin/actions";
import { Glyph } from "@/components/Glyph";
import type { ConsoleItemId } from "@/lib/dashboard";

export type ConsoleLink = {
  id: ConsoleItemId;
  href: string;
  label: string;
  badge?: number;
};

const ICONS: Record<ConsoleItemId, LucideIcon> = {
  dashboard: LayoutDashboard,
  products: Package,
  categories: Tags,
  reviews: MessageSquareText,
  import: FileUp,
  orders: ClipboardList,
  helpers: Users,
  settings: Settings,
};

export function AdminConsole({
  email,
  role,
  links,
  children,
}: {
  email: string;
  role: "Owner" | "Helper";
  links: ConsoleLink[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useLayoutEffect(() => {
    const saved = window.localStorage.getItem("chellshub-admin-theme") === "dark" ? "dark" : "light";
    setTheme(saved);
    document.documentElement.dataset.adminTheme = saved;
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("chellshub-admin-theme", next);
    document.documentElement.dataset.adminTheme = next;
  }

  return (
    <div className="console" data-theme={theme}>
      <header className="console-top">
        <a className="console-brand" href="/admin">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span>
            <strong>ChellsHub</strong>
            <small>Admin console</small>
          </span>
        </a>
        <div className="console-top-actions">
          <p className="console-email">{email}</p>
          <span className={role === "Owner" ? "role-pill" : "role-pill role-pill-helper"}>{role}</span>
          <button type="button" className="icon-button" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <Glyph icon={theme === "dark" ? Sun : Moon} />
          </button>
          <form action={logout}>
            <button className="console-signout" type="submit">
              <Glyph icon={LogOut} size={16} />
              Sign out
            </button>
          </form>
        </div>
      </header>
      <div className="console-body">
        <nav className="console-side" aria-label="Admin">
          {links.map((link) => (
            <ConsoleAnchor key={link.id} link={link} current={isCurrent(pathname, link.href)} />
          ))}
        </nav>
        <main className="console-main" id="content">
          {children}
        </main>
      </div>
      <nav className="console-tabs" aria-label="Admin">
        {links.map((link) => (
          <ConsoleAnchor key={link.id} link={link} current={isCurrent(pathname, link.href)} compact />
        ))}
      </nav>
    </div>
  );
}

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ConsoleAnchor({ link, current, compact = false }: { link: ConsoleLink; current: boolean; compact?: boolean }) {
  const badge = link.badge && link.badge > 0 ? (link.badge > 99 ? "99+" : String(link.badge)) : null;
  return (
    <a className="console-link" href={link.href} aria-current={current ? "page" : undefined}>
      <span className="console-link-icon">
        <Glyph icon={ICONS[link.id]} size={compact ? 20 : 18} />
        {compact && badge ? <span className="tab-badge">{badge}</span> : null}
      </span>
      <span>{link.label}</span>
      {!compact && badge ? <span className="nav-badge">{badge}</span> : null}
    </a>
  );
}
