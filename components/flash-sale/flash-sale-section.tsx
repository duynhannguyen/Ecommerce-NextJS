"use client";

import Link from "next/link";
import { useId } from "react";
import ProductGrid from "@/components/catalog/product-grid";
import { useServerNow } from "@/lib/server-clock";
import type { SaleView } from "@/server/flash-sale/queries";
import Countdown from "./countdown";

const DAY_MS = 24 * 60 * 60 * 1000;
const SHOWN = 6;

/**
 * The block of the home page. It shows the sale that runs, or the next one in
 * the last day before it starts, and nothing else. The server clock decides,
 * so when the sale ends the block goes away and the prices come back.
 */
export default function FlashSaleSection({
  sales,
  asOf,
}: {
  sales: SaleView[];
  /** The time of the cached page. */
  asOf: string;
}) {
  const id = useId();
  const time = useServerNow(new Date(asOf)).getTime();
  const running = sales.find(
    (sale) => Date.parse(sale.startsAt) <= time && time < Date.parse(sale.endsAt)
  );
  const soon = sales.find(
    (sale) =>
      Date.parse(sale.startsAt) > time &&
      Date.parse(sale.startsAt) - time <= DAY_MS
  );
  const sale = running ?? soon;
  if (!sale) return null;

  return (
    <section
      aria-labelledby={id}
      className="mt-8 rounded-tile bg-ink p-4 text-ink-foreground md:p-6"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={id}
            className="text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]"
          >
            Flash sale
          </h2>
          <p className="text-sm opacity-90 [overflow-wrap:anywhere]">
            {sale.name}
          </p>
        </div>
        <Countdown
          target={running ? sale.endsAt : sale.startsAt}
          asOf={asOf}
          prefix={running ? "Kết thúc" : "Bắt đầu"}
          className="text-ink-foreground"
        />
        <Link
          href="/flash-sale"
          className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Xem tất cả<span className="sr-only"> flash sale</span>
        </Link>
      </div>
      <div className="rounded-tile bg-background p-3 text-foreground">
        <ProductGrid
          products={sale.products.slice(0, SHOWN)}
          heading="h3"
          lead={false}
        />
      </div>
    </section>
  );
}
