import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/server/db-types";
import type { StripePort } from "@/server/orders/stripe-port";
import { orders } from "@/server/schema";
import { neonHost, Refusal } from "./guard";

/** The statuses that only the old checkout wrote. */
const OLD_STATUSES = ["succeeded", "pending"];
/** The money can still arrive, so a person has to decide later. */
const UNDECIDED = ["processing", "requires_capture"];

export function readMigrateConfig(
  args: string[],
  env: Record<string, string | undefined>,
) {
  const unknown = args.find((arg) => arg !== "--apply");
  if (unknown !== undefined) {
    throw new Refusal(`Tham số lạ: ${unknown}. Chỉ nhận --apply.`);
  }
  const url = env.MIGRATE_URL;
  if (!url) throw new Refusal("Thiếu biến MIGRATE_URL.");
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new Refusal("Thiếu biến STRIPE_SECRET_KEY.");
  const mode = /^(?:sk|rk)_(test|live)_/.exec(key)?.[1];
  return {
    url,
    host: neonHost(url, "MIGRATE_URL"),
    apply: args.includes("--apply"),
    keyMode: mode ?? "không rõ",
  };
}

type Plan = {
  id: number;
  from: string;
  stripeStatus: string;
  to: "paid" | "expired" | null;
  note?: string;
  receiptUrl?: string | null;
};

async function planOrder(
  stripe: StripePort,
  order: { id: number; status: string; paymentIntentId: string | null },
): Promise<Plan> {
  const plan = { id: order.id, from: order.status, stripeStatus: "-" };
  if (order.status === "succeeded") return { ...plan, to: "paid" };
  if (!order.paymentIntentId) {
    return { ...plan, to: null, note: "đơn không có PaymentIntent" };
  }

  // Throws on any error but "not found", which stops the script.
  const intent = await stripe.get(order.paymentIntentId);
  if (!intent) {
    return {
      ...plan,
      stripeStatus: "không tìm thấy",
      to: null,
      note: "không tìm thấy PaymentIntent",
    };
  }
  const found = { ...plan, stripeStatus: intent.status };
  if (intent.status === "succeeded") {
    return { ...found, to: "paid", receiptUrl: intent.receiptUrl };
  }
  if (UNDECIDED.includes(intent.status)) {
    return { ...found, to: null, note: "chưa rõ" };
  }
  return { ...found, to: "expired" };
}

/**
 * Gives old orders a status of the new checkout. Stock and coupon uses stay:
 * old orders never held any.
 */
export async function migrateOldOrders(
  d: { db: Db; stripe: StripePort; print: (line: string) => void },
  { apply }: { apply: boolean },
): Promise<{ planned: number; changed: number }> {
  const rows = await d.db
    .select({
      id: orders.id,
      status: orders.status,
      paymentIntentId: orders.paymentIntentId,
    })
    .from(orders)
    .where(inArray(orders.status, OLD_STATUSES))
    .orderBy(asc(orders.id));

  // The whole plan first: a Stripe failure then leaves every row as it was.
  const plans: Plan[] = [];
  for (const row of rows) plans.push(await planOrder(d.stripe, row));

  d.print("id | trạng thái cũ | trạng thái Stripe | trạng thái mới");
  for (const { id, from, stripeStatus, to, note } of plans) {
    d.print(
      `${id} | ${from} | ${stripeStatus} | ${to ?? `giữ nguyên (${note})`}`,
    );
  }

  const planned = plans.filter((plan) => plan.to !== null).length;
  if (!apply) {
    d.print(
      `Xem trước: ${planned} đơn sẽ đổi. Chưa ghi gì. Thêm --apply để ghi.`,
    );
    return { planned, changed: 0 };
  }

  let changed = 0;
  for (const { id, from, to, receiptUrl } of plans) {
    if (!to) continue;
    const written = await d.db
      .update(orders)
      .set({
        status: to,
        updatedAt: new Date(),
        ...(receiptUrl ? { receiptURL: receiptUrl } : {}),
      })
      .where(and(eq(orders.id, id), eq(orders.status, from)))
      .returning({ id: orders.id });
    changed += written.length;
  }
  d.print(`Đã ghi: ${changed} thay đổi.`);
  return { planned, changed };
}
