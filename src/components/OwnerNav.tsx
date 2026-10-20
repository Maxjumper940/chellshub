import { SECTIONS, type SectionId } from "@/lib/sections";

export function OwnerNav({
  current,
  sections,
  showHelpers,
}: {
  current: SectionId | "helpers";
  sections: readonly SectionId[];
  showHelpers: boolean;
}) {
  const allowed = new Set<string>(sections);
  return (
    <nav className="owner-nav" aria-label="Dashboard">
      {SECTIONS.filter((section) => allowed.has(section.id)).map((section) => (
        <a key={section.id} href={section.href} aria-current={current === section.id ? "page" : undefined}>
          {section.label}
        </a>
      ))}
      {showHelpers ? (
        <a href="/admin/helpers" aria-current={current === "helpers" ? "page" : undefined}>
          Helpers
        </a>
      ) : null}
    </nav>
  );
}
