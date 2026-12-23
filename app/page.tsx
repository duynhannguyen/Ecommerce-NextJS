import type { Metadata } from "next";
import CategoryLinks from "@/components/catalog/category-links";
import ProductGrid from "@/components/catalog/product-grid";
import SearchBox from "@/components/catalog/search-box";
import JsonLd from "@/components/seo/json-ld";
import { siteJsonLd } from "@/lib/seo/json-ld";
import { getSiteUrl, SITE } from "@/lib/site";
import { pageDb } from "@/server";
import { listCategoryLinks, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const products = await listProducts(pageDb);
  const categories = await listCategoryLinks(pageDb);
  return (
    <main>
      {siteJsonLd(getSiteUrl()).map((data, index) => (
        <JsonLd key={index} data={data} />
      ))}
      <h1 className="sr-only">
        {SITE.name}: {SITE.description}
      </h1>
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
