export const SECTIONS = [
  {
    id: "products",
    label: "Products",
    detail: "Add, edit, and delete products and categories",
    href: "/admin",
  },
  {
    id: "orders",
    label: "Orders",
    detail: "See orders and change their status",
    href: "/admin/orders",
  },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export const SECTION_IDS: readonly SectionId[] = SECTIONS.map((section) => section.id);

const KNOWN = new Set<string>(SECTION_IDS);

export function isSectionId(value: string): value is SectionId {
  return KNOWN.has(value);
}

export function normalizeSections(values: readonly string[]): SectionId[] {
  const picked = new Set<string>();
  for (const value of values) {
    const id = value.trim();
    if (KNOWN.has(id)) picked.add(id);
  }
  return SECTION_IDS.filter((id) => picked.has(id));
}

export function encodeSections(values: readonly string[]): string {
  return normalizeSections(values).join(",");
}

export function decodeSections(value: unknown): SectionId[] {
  if (Array.isArray(value)) return normalizeSections(value.map((item) => String(item)));
  if (typeof value !== "string") return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) return normalizeSections(parsed.map((item) => String(item)));
    } catch {
      return [];
    }
  }
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return normalizeSections(inner.split(",").map((part) => part.trim().replace(/^"|"$/g, "")));
  }
  return normalizeSections(trimmed.split(","));
}

export function sectionHome(sections: readonly SectionId[]): string {
  for (const section of SECTIONS) {
    if (sections.includes(section.id)) return section.href;
  }
  return "/admin/login";
}
