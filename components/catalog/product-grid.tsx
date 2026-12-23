import type { ProductCard as Card } from "@/server/catalog/types";
import ProductCard from "./product-card";

export default function ProductGrid({ products }: { products: Card[] }) {
  return (
    <section className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 lg:gap-12">
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} priority={index < 3} />
      ))}
    </section>
  );
}
