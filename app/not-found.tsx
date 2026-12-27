import Link from "next/link";
import ProductGrid from "@/components/catalog/product-grid";
import SearchBox from "@/components/catalog/search-box";
import { buttonVariants } from "@/components/ui/button";
import { getNewestProducts } from "@/server/catalog/nav";

export default async function NotFound() {
  const products = await getNewestProducts();
  return (
    <div className="py-8">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <h1 className="text-3xl font-extrabold leading-tight">
          Trang này đã bị gấp mất rồi
        </h1>
        <p className="text-muted-foreground">
          Địa chỉ có thể sai, hoặc món này không còn bán nữa.
        </p>
        <div className="w-full text-left">
          <SearchBox label="Tìm món khác" />
        </div>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Về trang chủ
        </Link>
      </div>
      {products.length > 0 && (
        <section aria-labelledby="new-arrivals" className="mt-10">
          <h2 id="new-arrivals" className="mb-3 text-2xl font-extrabold">
            Món mới
          </h2>
          {/* No preload: this is in the data of every page. */}
          <ProductGrid products={products} heading="h3" lead={false} />
        </section>
      )}
    </div>
  );
}
