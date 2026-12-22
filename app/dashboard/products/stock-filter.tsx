import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { STOCK_FILTERS, type StockFilterValue } from "@/lib/stock";

/** Links, so that the filter is in the URL and stays after a reload. */
export function StockFilter({ current }: { current: StockFilterValue }) {
  return (
    <nav aria-label="Lọc theo tình trạng" className="mb-4 flex flex-wrap gap-2">
      {STOCK_FILTERS.map(({ value, label }) => (
        <Link
          key={value}
          href={
            value === "all"
              ? "/dashboard/products"
              : `/dashboard/products?filter=${value}`
          }
          aria-current={value === current ? "page" : undefined}
          className={buttonVariants({
            size: "sm",
            variant: value === current ? "default" : "outline",
          })}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
