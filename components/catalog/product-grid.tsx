import type { ProductCard as Card } from "@/server/catalog/types";
import ProductCard from "./product-card";

export const GRID_CLASS =
  "grid grid-cols-2 gap-x-2.5 gap-y-7 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4";

export default function ProductGrid({
  products,
  heading,
  lead = true,
}: {
  products: Card[];
  heading?: "h2" | "h3";
  /** The grid is the first thing on the page: its pictures load first. */
  lead?: boolean;
}) {
  return (
    <section className={GRID_CLASS}>
      {products.map((product, index) => (
        // Priority for the first row of a phone. The next pictures can be on
        // the screen too, and the largest of them must not load lazily.
        <ProductCard
          key={product.id}
          product={product}
          heading={heading}
          priority={lead && index < 2}
          eager={lead && index < 4}
        />
      ))}
    </section>
  );
}
