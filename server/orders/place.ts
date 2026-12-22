import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import type { CartLineInput, Quote } from "@/lib/pricing/quote";
import type { Db } from "../db-types";
import {
  discountCode,
  discountCodeOrder,
  orderProduct,
  orders,
  productVariants,
} from "../schema";
import type { OrderDeps } from "./deps";
import { loadQuote } from "./load-quote";
import { releaseExpiredOrders, releaseOrder } from "./release";
import { settlePayment } from "./settle";

export const HOLD_MINUTES = 30;

export type Shipping = { name: string; phone: string; address: string };

export type PlaceResult =
  | { ok: true; orderId: number; clientSecret: string; amount: number }
  | {
      ok: false;
      message: string;
      quote: Quote | null;
      paidOrderId?: number;
    };

type PlaceInput = {
  userId: string;
  lines: CartLineInput[];
  couponCode: string | null;
  shipping: Shipping;
  expectedTotal: number;
};

type WaitingOrder = typeof orders.$inferSelect;

const PAYMENT_UNREACHABLE =
  "Chưa kết nối được cổng thanh toán. Bạn thử lại nhé.";

const failed = (message: string, quote: Quote | null = null): PlaceResult => ({
  ok: false,
  message,
  quote,
});
const alreadyPaid = (orderId: number): PlaceResult => ({
  ok: false,
  message: "Đơn trước của bạn đã thanh toán xong.",
  quote: null,
  paidOrderId: orderId,
});
const stillProcessing = () =>
  failed("Đơn trước đang được xử lý. Bạn đợi một phút rồi thử lại nhé.");

/** Thrown inside the order transaction to roll everything back. */
class HoldFailed extends Error {
  constructor(readonly reason: "stock" | "coupon") {
    super(`Could not hold the ${reason}`);
  }
}

/** Equal for two requests that ask for the same order. */
function fingerprintOf({ lines, couponCode, shipping }: PlaceInput): string {
  const quantities = new Map<number, number>();
  for (const { variantId, quantity } of lines) {
    quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
  }
  const content = {
    lines: Array.from(quantities).sort(([a], [b]) => a - b),
    coupon: couponCode?.trim().toUpperCase() || null,
    shipping: [shipping.name, shipping.phone, shipping.address],
  };
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

function isSecondWaitingOrder(error: unknown): boolean {
  const { code, constraint } = error as {
    code?: string;
    constraint?: string;
  };
  return code === "23505" && constraint === "orders_one_waiting";
}

/** Saves the new order and takes its stock and coupon use, all or nothing. */
function createHeldOrder(
  d: OrderDeps,
  input: PlaceInput,
  quote: Quote,
  fingerprint: string
): Promise<number> {
  const now = d.now();
  return d.tx(async (tx: Db) => {
    const [order] = await tx
      .insert(orders)
      .values({
        userId: input.userId,
        status: "awaiting_payment",
        total: quote.total,
        amount: quote.total,
        discountAmount: quote.discount,
        expiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
        fingerprint,
        recipientName: input.shipping.name,
        phone: input.shipping.phone,
        address: input.shipping.address,
        couponHeld: quote.coupon !== null,
        updatedAt: now,
      })
      .returning({ id: orders.id });

    const lines = [...quote.lines].sort((a, b) => a.variantId - b.variantId);
    for (const line of lines) {
      // An untracked (null) stock stays null: null minus a number is null.
      const [taken] = await tx
        .update(productVariants)
        .set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
        .where(
          and(
            eq(productVariants.id, line.variantId),
            eq(productVariants.hidden, false),
            or(
              isNull(productVariants.stock),
              gte(productVariants.stock, line.quantity)
            )
          )
        )
        .returning({ stock: productVariants.stock });
      if (!taken) throw new HoldFailed("stock");

      await tx.insert(orderProduct).values({
        orderId: order.id,
        productId: line.productId,
        productVariantId: line.variantId,
        quantity: line.quantity,
        reservedQuantity: taken.stock === null ? 0 : line.quantity,
        unitPrice: line.unitPrice,
        title: line.title,
        variantName: line.variantName,
        image: line.image,
      });
    }

    if (quote.coupon) {
      const used = await tx
        .update(discountCode)
        .set({ uses: sql`coalesce(${discountCode.uses}, 0) + 1` })
        .where(
          and(
            eq(discountCode.id, quote.coupon.id),
            eq(discountCode.isActive, true),
            or(
              isNull(discountCode.expiresAt),
              gte(discountCode.expiresAt, now)
            ),
            or(
              isNull(discountCode.limit),
              lt(sql`coalesce(${discountCode.uses}, 0)`, discountCode.limit)
            )
          )
        )
        .returning({ id: discountCode.id });
      if (used.length === 0) throw new HoldFailed("coupon");
      await tx
        .insert(discountCodeOrder)
        .values({ orderId: order.id, discountCodeId: quote.coupon.id });
    }

    return order.id;
  });
}

/**
 * Saves a PaymentIntent from stripe.create on its order. Another request can
 * end the order during that call. The customer must not pay for it then.
 */
async function attachPayment(
  d: OrderDeps,
  orderId: number,
  amount: number,
  intent: { id: string; clientSecret: string }
): Promise<PlaceResult> {
  const saved = await d.db
    .update(orders)
    .set({ paymentIntentId: intent.id, updatedAt: d.now() })
    .where(and(eq(orders.id, orderId), eq(orders.status, "awaiting_payment")))
    .returning({ id: orders.id });
  if (saved.length > 0) {
    return { ok: true, orderId, amount, clientSecret: intent.clientSecret };
  }

  try {
    // Succeeded means a second request got this intent and it is paid.
    if ((await d.stripe.cancel(intent.id)) === "succeeded") {
      await settlePayment(d, intent.id);
      return alreadyPaid(orderId);
    }
  } catch {
    console.error("Could not cancel the payment of a closed order", {
      orderId,
    });
  }
  return failed(PAYMENT_UNREACHABLE);
}

/** Creates the PaymentIntent of an order, and releases the order if it fails. */
async function startPayment(
  d: OrderDeps,
  orderId: number,
  amount: number
): Promise<PlaceResult> {
  let intent: { id: string; clientSecret: string };
  try {
    intent = await d.stripe.create({ amount, orderId });
  } catch {
    console.error("Could not create a PaymentIntent", { orderId });
    await releaseOrder(d, orderId, "cancelled");
    return failed(PAYMENT_UNREACHABLE);
  }
  return attachPayment(d, orderId, amount, intent);
}

/**
 * Answers with the waiting order itself. Null means its PaymentIntent is dead,
 * so the caller replaces the order.
 */
async function resume(
  d: OrderDeps,
  order: WaitingOrder
): Promise<PlaceResult | null> {
  const { id: orderId, paymentIntentId } = order;
  const amount = order.amount!;
  if (!paymentIntentId) return startPayment(d, orderId, amount);

  try {
    const intent = await d.stripe.get(paymentIntentId);
    if (intent.status === "canceled") return null;
    if (intent.status === "processing") return stillProcessing();
    if (intent.status === "succeeded") {
      await settlePayment(d, paymentIntentId);
      return alreadyPaid(orderId);
    }
    if (!intent.clientSecret) return failed(PAYMENT_UNREACHABLE);
    return { ok: true, orderId, amount, clientSecret: intent.clientSecret };
  } catch {
    console.error("Could not read a PaymentIntent", { orderId });
    return failed(PAYMENT_UNREACHABLE);
  }
}

/** Cancels the previous waiting order. Returns a result only if it cannot. */
async function replace(
  d: OrderDeps,
  orderId: number
): Promise<PlaceResult | null> {
  let outcome: Awaited<ReturnType<typeof releaseOrder>>;
  try {
    outcome = await releaseOrder(d, orderId, "cancelled");
  } catch {
    console.error("Could not cancel the previous order", { orderId });
    return failed(PAYMENT_UNREACHABLE);
  }
  if (outcome === "released") return null;
  if (outcome === "paid") return alreadyPaid(orderId);

  // Skipped: the payment is processing, or another request closed the order.
  const [current] = await d.db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId));
  if (current?.status === "awaiting_payment") return stillProcessing();
  if (current?.status === "paid") return alreadyPaid(orderId);
  return null;
}

async function attempt(
  d: OrderDeps,
  input: PlaceInput,
  fingerprint: string,
  canRetry: boolean
): Promise<PlaceResult> {
  const { userId, lines, couponCode, expectedTotal } = input;
  const [waiting] = await d.db
    .select()
    .from(orders)
    .where(
      and(eq(orders.userId, userId), eq(orders.status, "awaiting_payment"))
    );

  // Before the quote: a waiting order keeps its price and its stock.
  if (
    waiting &&
    waiting.fingerprint === fingerprint &&
    waiting.amount !== null &&
    waiting.amount <= expectedTotal &&
    waiting.expiresAt !== null &&
    waiting.expiresAt > d.now()
  ) {
    const resumed = await resume(d, waiting);
    if (resumed) return resumed;
  }

  const quoteNow = () =>
    loadQuote(d.db, { lines, couponCode, userId, now: d.now() });
  const quote = await quoteNow();
  if (!quote.canCheckout) {
    return failed(quote.blockReason ?? "Một số món vừa hết hàng", quote);
  }
  if (quote.total > expectedTotal) {
    return failed("Giá vừa thay đổi. Bạn xem lại giỏ nhé.", quote);
  }

  if (waiting) {
    const blocked = await replace(d, waiting.id);
    if (blocked) return blocked;
  }

  let orderId: number;
  try {
    orderId = await createHeldOrder(d, input, quote, fingerprint);
  } catch (error) {
    if (error instanceof HoldFailed) {
      const fresh = await quoteNow();
      const message =
        error.reason === "stock"
          ? (fresh.blockReason ?? "Một số món vừa hết hàng")
          : (fresh.couponError ?? "Mã không dùng được hoặc đã hết hạn");
      return failed(message, fresh);
    }
    // A second request of this customer created its order first.
    if (canRetry && isSecondWaitingOrder(error)) {
      return attempt(d, input, fingerprint, false);
    }
    throw error;
  }

  return startPayment(d, orderId, quote.total);
}

/** Creates an order and holds its stock, before the customer pays. */
export async function placeOrder(
  d: OrderDeps,
  input: PlaceInput
): Promise<PlaceResult> {
  await releaseExpiredOrders(d);
  return attempt(d, input, fingerprintOf(input), true);
}
