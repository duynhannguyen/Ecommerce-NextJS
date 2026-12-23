import type { ProductCard as Card } from "@/server/catalog/types";
import ProductCard from "./product-card";

export default function ProductGrid({ products }: { products: Card[] }) {
  return (
    <section className="grid grid-cols-2 gap-x-2.5 gap-y-7 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
      {products.map((product, index) => (
        // Priority for the first row of a phone. The next pictures can be on
        // the screen too, and the largest of them must not load lazily.
        <ProductCard
          key={product.id}
          product={product}
          priority={index < 2}
          eager={index < 4}
        />
      ))}
    </section>
  );
}
