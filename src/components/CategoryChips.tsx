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
    <nav className="category-bar" aria-label="Categories">
      <div className="category-bar-scroll">
        <Link href="/shop" scroll={false} className="category-tab" aria-current={activeSlug ? undefined : "page"}>
          All
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/shop?category=${encodeURIComponent(category.slug)}`}
            scroll={false}
            className="category-tab"
            aria-current={category.slug === activeSlug ? "page" : undefined}
          >
            {category.name}
          </Link>
        ))}
      </div>
    </nav>
  );
}
