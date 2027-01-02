"use client";

import { Box } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useServerNow } from "@/lib/server-clock";
import type { SaleWindow } from "@/server/flash-sale/windows";

/**
 * One row. On a narrow screen it scrolls sideways; the link cut at the edge
 * shows it. A scroll bar would change --header-height.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const LINK_CLASS =
  "inline-flex h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:underline aria-[current=page]:underline-offset-4 md:h-9";

/** On while a sale runs, and in the last day before one starts. */
function FlashSaleLink({
  sales,
  asOf,
  current,
}: {
  sales: SaleWindow[];
  asOf: string;
  current: boolean;
}) {
  const time = useServerNow(new Date(asOf)).getTime();
  const show = sales.some(
    ({ startsAt, endsAt }) =>
      time < Date.parse(endsAt) && Date.parse(startsAt) - time <= DAY_MS
  );
  if (!show) return null;
  return (
    <li className="shrink-0">
      <Link
        href="/flash-sale"
        aria-current={current ? "page" : undefined}
        className={`${LINK_CLASS} !bg-sale !text-white`}
      >
        Flash sale
      </Link>
    </li>
  );
}

export default function CategoryNav({
  categories,
  sales = [],
  asOf = "",
}: {
  categories: { name: string; slug: string }[];
  sales?: SaleWindow[];
  asOf?: string;
}) {
  const pathname = usePathname();
  if (categories.length === 0 && sales.length === 0) return null;
  return (
    <nav aria-label="Danh mục">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-12 md:pb-3">
        {sales.length > 0 && (
          <FlashSaleLink
            sales={sales}
            asOf={asOf}
            current={pathname === "/flash-sale"}
          />
        )}
        {categories.map(({ name, slug }) => (
          <li key={slug} className="shrink-0">
            <Link
              href={`/categories/${slug}`}
              aria-current={
                pathname === `/categories/${slug}` ? "page" : undefined
              }
              className={LINK_CLASS}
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
