import { LEGAL_LINKS } from "@/lib/shop-info";

export function LegalLinks({
  className = "legal-links",
  label = "Policies",
}: {
  className?: string;
  /** Accessible name, so two policy menus on one page are told apart by screen readers. */
  label?: string;
}) {
  return (
    <nav className={className} aria-label={label}>
      {LEGAL_LINKS.map((link) => (
        <a key={link.href} href={link.href}>
          {link.label}
        </a>
      ))}
    </nav>
  );
}
