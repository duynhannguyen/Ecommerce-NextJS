import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { saleStatus } from "@/lib/flash-sale";
import { formatVn } from "@/lib/vn-time";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { flashSale, flashSaleItem } from "@/server/schema";
import SaleList from "./sale-list";

export const metadata: Metadata = { title: "Flash sale" };

// The status depends on the clock, so render at request time.
export const dynamic = "force-dynamic";

const FlashSales = async () => {
  await requireAdmin();
  const sales = await db
    .select()
    .from(flashSale)
    .orderBy(desc(flashSale.startsAt), desc(flashSale.id));
  const items = await db.select().from(flashSaleItem);
  const now = new Date();

  return (
    <SaleList
      sales={sales.map((sale) => {
        const own = items.filter((item) => item.saleId === sale.id);
        const limited = own.every((item) => item.slots !== null);
        return {
          id: sale.id,
          name: sale.name,
          active: sale.active,
          // Worked out here: the browser would use its own clock.
          status: saleStatus(sale, now),
          runs: `${formatVn(sale.startsAt)} đến ${formatVn(sale.endsAt)}`,
          products: own.length,
          taken: own.reduce((sum, item) => sum + item.taken, 0),
          slots: limited
            ? own.reduce((sum, item) => sum + (item.slots ?? 0), 0)
            : null,
        };
      })}
    />
  );
};

export default FlashSales;
