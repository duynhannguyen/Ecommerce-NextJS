import type { Metadata } from "next";
import Link from "next/link";
import ProductGrid from "@/components/catalog/product-grid";
import Countdown from "@/components/flash-sale/countdown";
import JsonLd from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { getSiteUrl } from "@/lib/site";
import { pageDb } from "@/server";
import { listProducts } from "@/server/catalog/queries";
import { listSales, type SaleView } from "@/server/flash-sale/queries";

export const metadata: Metadata = {
  title: "Flash sale",
  description: "Giá sale có giờ và có số suất thật.",
  alternates: { canonical: "/flash-sale" },
};

export const revalidate = 60;

async function getSalePage() {
  const now = new Date();
  const { running, upcoming, asOf } = await listSales(pageDb, now);
  // With no sale, the page shows the newest products instead.
  const newest =
    running.length + upcoming.length === 0
      ? await listProducts(pageDb, {}, 8)
      : [];
  return { running, upcoming, asOf, newest };
}

function SaleBlock({
  sale,
  asOf,
  running,
}: {
  sale: SaleView;
  asOf: string;
  running: boolean;
}) {
  return (
    <section aria-labelledby={`sale-${sale.id}`} className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id={`sale-${sale.id}`}
            className="text-2xl font-extrabold [overflow-wrap:anywhere]"
          >
            {sale.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            {running ? "Đang chạy" : "Sắp chạy"}
          </p>
        </div>
        <Countdown
          target={running ? sale.endsAt : sale.startsAt}
          asOf={asOf}
          prefix={running ? "Kết thúc" : "Bắt đầu"}
          className="rounded-tile bg-ink p-2 text-ink-foreground"
        />
      </div>
      <ProductGrid products={sale.products} heading="h3" lead={false} />
    </section>
  );
}

export default async function FlashSalePage() {
  const { running, upcoming, asOf, newest } = await getSalePage();
  const empty = running.length + upcoming.length === 0;

  return (
    <div className="py-4">
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: "Trang chủ", path: "/" },
            { name: "Flash sale", path: "/flash-sale" },
          ],
          getSiteUrl(),
        )}
      />
      <nav aria-label="Đường dẫn" className="mb-4 text-sm">
        <ol className="flex flex-wrap gap-2 text-muted-foreground">
          <li>
            <Link href="/" className="-my-[13px] inline-block py-[13px] hover:underline">
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            Flash sale
          </li>
        </ol>
      </nav>
      <h1 className="text-3xl font-extrabold md:text-4xl">Flash sale</h1>
      {empty ? (
        <>
          <p className="mt-4 text-muted-foreground">
            Chưa có đợt flash sale nào.
          </p>
          {newest.length > 0 && (
            <section aria-labelledby="newest-title" className="mt-8">
              <h2 id="newest-title" className="mb-3 text-2xl font-extrabold">
                Mới lên kệ
              </h2>
              <ProductGrid products={newest} heading="h3" lead={false} />
            </section>
          )}
        </>
      ) : (
        <>
          {running.map((sale) => (
            <SaleBlock key={sale.id} sale={sale} asOf={asOf} running />
          ))}
          {upcoming.map((sale) => (
            <SaleBlock key={sale.id} sale={sale} asOf={asOf} running={false} />
          ))}
        </>
      )}
    </div>
  );
}
