import { and, eq, inArray } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { orderDeps } from "@/server/orders/deps";
import { errorKind } from "@/server/orders/log-failure";
import { releaseExpiredOrders } from "@/server/orders/release";
import { Product, productVariants } from "@/server/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_IDS = 50;
/** The largest value of a Postgres integer column. */
const MAX_ID = 2_147_483_647;
const headers = { "Cache-Control": "no-store" };

/** The unique ids of "1,2,3", or null if the list is not valid. */
function parseIds(list: string): number[] | null {
  const parts = list.split(",");
  const valid = parts.every(
    (part) => /^\d+$/.test(part) && Number(part) > 0 && Number(part) <= MAX_ID
  );
  if (!valid) return null;
  const ids = Array.from(new Set(parts.map(Number)));
  return ids.length <= MAX_IDS ? ids : null;
}

export async function GET(req: NextRequest) {
  const ids = parseIds(req.nextUrl.searchParams.get("variants") ?? "");
  if (!ids) {
    return Response.json(
      { error: "Danh sách sản phẩm không hợp lệ." },
      { status: 400, headers }
    );
  }

  try {
    await releaseExpiredOrders(orderDeps);
  } catch (error) {
    // Old holds only make the numbers too low: still answer.
    console.error("Could not release expired orders", errorKind(error));
  }

  const rows = await orderDeps.db
    .select({ id: productVariants.id, stock: productVariants.stock })
    .from(productVariants)
    .innerJoin(Product, eq(productVariants.productId, Product.id))
    .where(
      and(
        inArray(productVariants.id, ids),
        eq(productVariants.hidden, false),
        eq(Product.hidden, false)
      )
    );
  const stock: Record<string, number | null> = Object.fromEntries(
    rows.map((row) => [row.id, row.stock])
  );
  return Response.json({ stock }, { headers });
}
