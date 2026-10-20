import { LayoutGrid, Tag } from "lucide-react";
import Link from "next/link";
import { Glyph } from "@/components/Glyph";
import type { Category } from "@/lib/categories";

export function CategoryChips({
  categories,
  activeSlug,
}: {
  categories: Category[];
  activeSlug: string | null;
}) {
  return (
    <nav className="category-row" aria-label="Categories">
      <Link href="/shop" scroll={false} className="category-chip" aria-current={activeSlug ? undefined : "page"}>
        <Glyph icon={LayoutGrid} size={16} />
        All
      </Link>
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/shop?category=${encodeURIComponent(category.slug)}`}
          scroll={false}
          className="category-chip"
          aria-current={category.slug === activeSlug ? "page" : undefined}
        >
          <Glyph icon={Tag} size={16} />
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
