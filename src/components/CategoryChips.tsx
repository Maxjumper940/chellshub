import Link from "next/link";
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
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
