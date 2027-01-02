import type { Metadata } from "next";
import Hero from "@/components/home/hero";
import Shelf from "@/components/home/shelf";
import TownCard from "@/components/home/town-card";
import JsonLd from "@/components/seo/json-ld";
import FlashSaleSection from "@/components/flash-sale/flash-sale-section";
import { listSales } from "@/server/flash-sale/queries";
import { buildShelves, fallbackBanner, readBanners } from "@/lib/home";
import { siteJsonLd } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site";
import { pageDb } from "@/server";
import { listCategories, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;

export const metadata: Metadata = { alternates: { canonical: "/" } };

const NEWEST = 8;

export default async function Home() {
  const now = new Date();
  const [products, categories, banners, { running, upcoming, asOf }] =
    await Promise.all([
    listProducts(pageDb),
    listCategories(pageDb),
    // The time of the build of the page. The browser removes what ends later.
    readBanners(pageDb, now),
    listSales(pageDb, now),
  ]);
  // Only the first products of each sale: the block shows six.
  const sales = [...running, ...upcoming].map((sale) => ({
    ...sale,
    products: sale.products.slice(0, 6),
  }));
  return (
    <div className="mx-auto max-w-[1280px] py-4">
      {siteJsonLd(getSiteUrl()).map((data, index) => (
        <JsonLd key={index} data={data} />
      ))}
      <h1 className="sr-only">
        Tiệm Sách Gấp Trang: sách, sổ tay và đồ dùng học tập
      </h1>
      <Hero
        banners={banners}
        fallback={fallbackBanner(products)}
        categories={categories}
        products={products}
      />
      <TownCard />
      {sales.length > 0 && <FlashSaleSection sales={sales} asOf={asOf} />}
      {products.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          Chưa có món nào.
        </p>
      ) : (
        <>
          <Shelf title="Mới lên kệ" products={products.slice(0, NEWEST)} />
          {buildShelves(categories, products).map((shelf) => (
            <Shelf
              key={shelf.category.id}
              title={shelf.category.name}
              href={`/categories/${shelf.category.slug}`}
              products={shelf.products}
            />
          ))}
        </>
      )}
    </div>
  );
}
