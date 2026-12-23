import { timingSafeEqual } from "node:crypto";
import { type NextRequest } from "next/server";
import { revalidateStock } from "@/server/catalog/revalidate";
import { orderDeps } from "@/server/orders/deps";
import { releaseExpiredOrders } from "@/server/orders/release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Vercel Cron sends the secret as a bearer token. */
function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  // timingSafeEqual throws when the lengths differ.
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req.headers.get("authorization"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const restocked = new Set<number>();
  const released = await releaseExpiredOrders(orderDeps, undefined, restocked);
  await revalidateStock(orderDeps.db, restocked);
  return Response.json({ released });
}
