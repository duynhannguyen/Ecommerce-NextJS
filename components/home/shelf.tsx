import Link from "next/link";
import { useId } from "react";
import ProductGrid from "@/components/catalog/product-grid";
import type { ProductCard } from "@/server/catalog/types";

/** A titled row of products under the hero. */
export default function Shelf({
  title,
  href,
  products,
}: {
  title: string;
  /** All the products of the shelf. */
  href?: string;
  products: ProductCard[];
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-8">
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2
          id={id}
          className="min-w-0 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]"
        >
          {title}
        </h2>
        {href && (
          <Link
            href={href}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Xem tất cả<span className="sr-only"> {title}</span>
          </Link>
        )}
      </div>
      <ProductGrid products={products} heading="h3" lead={false} />
    </section>
  );
}
