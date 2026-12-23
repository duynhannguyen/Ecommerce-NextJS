import CategoryLinks from "@/components/catalog/category-links";
import ProductGrid from "@/components/catalog/product-grid";
import SearchBox from "@/components/catalog/search-box";
import { pageDb } from "@/server";
import { listCategoryLinks, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;

export default async function Home() {
  const products = await listProducts(pageDb);
  const categories = await listCategoryLinks(pageDb);
  return (
    <main>
      <SearchBox />
      <CategoryLinks categories={categories} />
      {products.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          Chưa có món nào.
        </p>
      ) : (
        <ProductGrid products={products} />
      )}
    </main>
  );
}
