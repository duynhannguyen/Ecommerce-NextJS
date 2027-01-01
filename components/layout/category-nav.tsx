"use client";

import { Box } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * One row. On a narrow screen it scrolls sideways; the link cut at the edge
 * shows it. A scroll bar would change --header-height.
 */
export default function CategoryNav({
  categories,
}: {
  categories: { name: string; slug: string }[];
}) {
  const pathname = usePathname();
  if (categories.length === 0) return null;
  return (
    <nav aria-label="Danh mục">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-12 md:pb-3">
        {categories.map(({ name, slug }) => (
          <li key={slug} className="shrink-0">
            <Link
              href={`/categories/${slug}`}
              aria-current={
                pathname === `/categories/${slug}` ? "page" : undefined
              }
              className="inline-flex h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:underline aria-[current=page]:underline-offset-4 md:h-9"
            >
              {name}
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <Link
            href="/town"
            prefetch={false}
            className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-sun px-4 text-sm font-semibold text-sun-foreground hover:bg-sun/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:h-9"
          >
            <Box aria-hidden="true" size={16} />
            Dạo phố 3D
          </Link>
        </li>
      </ul>
    </nav>
  );
}
