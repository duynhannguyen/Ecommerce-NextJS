import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/server";
import { listRecentSales, listRevenue } from "@/server/orders/revenue";
import { requireAdmin } from "@/server/require-admin";
import Sales from "./sales";
import Revenue from "./revenue";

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

  if (sales.length === 0 && revenue.length === 0) {
    return (
      <Card className="p-6">
        <CardTitle>Chưa có đơn hàng nào được thanh toán.</CardTitle>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <CardTitle> Your Analytics</CardTitle>
      <CardDescription className="my-4">
        {" "}
        Check your sales, new customers and more{" "}
      </CardDescription>
      <CardContent>
        <Sales sales={sales} />
        <Revenue chartItems={revenue} />
      </CardContent>
    </Card>
  );
}
