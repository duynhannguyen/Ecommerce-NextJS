import "server-only";
import { and, asc, eq, gt } from "drizzle-orm";
import type { Db } from "../db-types";
import { flashSale } from "../schema";

export type SaleWindow = { startsAt: string; endsAt: string };

/** The sales that are on or not over yet. */
export async function loadSaleWindows(
  db: Db,
  now: Date
): Promise<{ windows: SaleWindow[]; asOf: string }> {
  const rows = await db
    .select({ startsAt: flashSale.startsAt, endsAt: flashSale.endsAt })
    .from(flashSale)
    .where(and(eq(flashSale.active, true), gt(flashSale.endsAt, now)))
    .orderBy(asc(flashSale.startsAt));
  return {
    windows: rows.map((row) => ({
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
    })),
    asOf: now.toISOString(),
  };
}
