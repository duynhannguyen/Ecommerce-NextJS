import type { Metadata } from "next";
import { db } from "@/server";
import { listRecentSales, listRevenue } from "@/server/orders/revenue";
import { requireAdmin } from "@/server/require-admin";
import Sales from "./sales";
import Revenue from "./revenue";

export const metadata: Metadata = { title: "Thống kê" };

export const revalidate = 0;

/** The longest chart shows four weeks. */
const CHART_DAYS = 31;

export default async function Analytics() {
  await requireAdmin();
  const since = new Date(Date.now() - CHART_DAYS * 24 * 60 * 60_000);
  const [sales, revenue] = await Promise.all([
    listRecentSales(db),
    listRevenue(db, since),
  ]);

  const empty = sales.length === 0 && revenue.length === 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight">Thống kê</h1>
        <p className="text-sm text-muted-foreground">
          {empty
            ? "Chưa có đơn hàng nào được thanh toán."
            : "Xem doanh thu và các món mới bán"}
        </p>
      </div>
      {!empty && (
        <>
          <Sales sales={sales} />
          <Revenue chartItems={revenue} now={new Date()} />
        </>
      )}
    </div>
  );
}
