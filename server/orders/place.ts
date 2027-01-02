import "server-only";
import { createHash } from "node:crypto";
import {
  and,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import type { CartLineInput, Quote } from "@/lib/pricing/quote";
import type { Db } from "../db-types";
import {
  discountCode,
  discountCodeOrder,
  flashSale,
  flashSaleItem,
  orderProduct,
  orders,
  productVariants,
} from "../schema";
import type { OrderDeps } from "./deps";
import { hadFreeOrder, loadQuote } from "./load-quote";
import { logFailure } from "./log-failure";
import { releaseExpiredOrders, releaseOrder } from "./release";
import { settlePayment } from "./settle";

export const HOLD_MINUTES = 30;

export type Shipping = { name: string; phone: string; address: string };

export type PlaceResult =
  /** A null clientSecret: there is nothing to pay. */
  | { ok: true; orderId: number; clientSecret: string | null; amount: number }
  | {
      ok: false;
      message: string;
      quote: Quote | null;
      paidOrderId?: number;
      /** With paidOrderId: that order is for the cart just sent. */
      cartPaid?: boolean;
    };

type PlaceInput = {
  userId: string;
  lines: CartLineInput[];
  couponCode: string | null;
  shipping: Shipping;
  expectedTotal: number;
  /** Where Stripe sends the receipt. */
  email?: string;
};

/** Few, because each release is a Stripe call that the customer waits for. */
const RELEASES_PER_CHECKOUT = 3;

type WaitingOrder = typeof orders.$inferSelect;

const PAYMENT_UNREACHABLE =
  "Chưa kết nối được cổng thanh toán. Bạn thử lại nhé.";

const PRICE_CHANGED = "Giá vừa thay đổi. Bạn xem lại giỏ nhé.";

const failed = (message: string, quote: Quote | null = null): PlaceResult => ({
  ok: false,
  message,
  quote,
});
const alreadyPaid = (orderId: number, cartPaid: boolean): PlaceResult => ({
  ok: false,
  message: "Đơn trước của bạn đã thanh toán xong.",
  quote: null,
  paidOrderId: orderId,
  cartPaid,
});
const stillProcessing = () =>
  failed("Đơn trước đang được xử lý. Bạn đợi một phút rồi thử lại nhé.");

/** The key differs between databases that share one Stripe account. */
const idempotencyKeyOf = (orderId: number, expiresAt: Date) =>
  `order-${orderId}-${expiresAt.getTime()}`;

/** Thrown inside the order transaction to roll everything back. */
class HoldFailed extends Error {
  constructor(readonly reason: "stock" | "coupon" | "slots") {
    super(`Could not hold the ${reason}`);
  }
}

/** Thrown to roll back a second free order for the same cart. */
class PaidTwice extends Error {
  constructor(readonly orderId: number) {
    super("This cart already has a paid order");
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

/**
 * Saves the new order and takes its stock and coupon use, all or nothing. A
 * free order is paid from the start, so nothing expires it.
 */
function createHeldOrder(
  d: OrderDeps,
  input: PlaceInput,
  quote: Quote,
  fingerprint: string
): Promise<{ id: number; expiresAt: Date; taken: number[] }> {
  const now = d.now();
  const expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000);
  const free = quote.total === 0;
  return d.tx(async (tx: Db) => {
    const [order] = await tx
      .insert(orders)
      .values({
        userId: input.userId,
        status: free ? "paid" : "awaiting_payment",
        total: quote.total,
        amount: quote.total,
        discountAmount: quote.discount,
        expiresAt: free ? null : expiresAt,
        fingerprint,
        recipientName: input.shipping.name,
        phone: input.shipping.phone,
        address: input.shipping.address,
        couponHeld: quote.coupon !== null,
        updatedAt: now,
      })
      .returning({ id: orders.id });

    const takenFrom: number[] = [];
    // Slots to take per sale item, and the product that each one belongs to.
    const slots = new Map<number, { quantity: number; price: number }>();
    const slotProducts = new Set<number>();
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
      if (taken.stock !== null) takenFrom.push(line.productId);

      await tx.insert(orderProduct).values({
        orderId: order.id,
        productId: line.productId,
        productVariantId: line.variantId,
        quantity: line.quantity,
        reservedQuantity: taken.stock === null ? 0 : line.quantity,
        unitPrice: line.unitPrice,
        listPrice: line.listPrice,
        flashSaleItemId: line.sale?.itemId ?? null,
        flashReserved: line.sale ? line.quantity : 0,
        title: line.title,
        variantName: line.variantName,
        image: line.image,
      });
      if (line.sale) {
        const sum = slots.get(line.sale.itemId);
        slots.set(line.sale.itemId, {
          quantity: (sum?.quantity ?? 0) + line.quantity,
          price: line.unitPrice,
        });
        slotProducts.add(line.productId);
      }
    }

    // After all stock rows and in item order: no two orders wait for each other.
    const running = tx
      .select({ id: flashSale.id })
      .from(flashSale)
      .where(
        and(
          eq(flashSale.active, true),
          lte(flashSale.startsAt, now),
          gt(flashSale.endsAt, now)
        )
      );
    for (const [itemId, { quantity, price }] of Array.from(slots).sort(
      ([a], [b]) => a - b
    )) {
      const held = await tx
        .update(flashSaleItem)
        .set({ taken: sql`${flashSaleItem.taken} + ${quantity}` })
        .where(
          and(
            eq(flashSaleItem.id, itemId),
            eq(flashSaleItem.salePrice, price),
            inArray(flashSaleItem.saleId, running),
            or(
              isNull(flashSaleItem.slots),
              sql`${flashSaleItem.taken} + ${quantity} <= ${flashSaleItem.slots}`
            )
          )
        )
        .returning({ id: flashSaleItem.id });
      if (held.length === 0) throw new HoldFailed("slots");
    }
    for (const productId of slotProducts) {
      if (!takenFrom.includes(productId)) takenFrom.push(productId);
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

    // No waiting order guards a free one against a second request. The stock
    // and coupon updates above make that request wait until this one commits.
    if (free) {
      const db = { db: tx, now: () => now };
      const other = await findJustPaid(db, input.userId, fingerprint, order.id);
      if (other) throw new PaidTwice(other.id);
      const { userId } = input;
      if (await hadFreeOrder(tx, userId, quote.coupon!.id, order.id)) {
        throw new HoldFailed("coupon");
      }
    }

    return { id: order.id, expiresAt, taken: takenFrom };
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
      return alreadyPaid(orderId, true);
    }
  } catch (error) {
    logFailure(
      "Could not cancel the payment of a closed order",
      orderId,
      error
    );
  }
  return failed(PAYMENT_UNREACHABLE);
}

/** A missing receipt must not stop the payment. */
async function sendReceiptTo(
  d: OrderDeps,
  orderId: number,
  paymentIntentId: string,
  email: string | undefined
) {
  if (!email) return;
  try {
    await d.stripe.setReceiptEmail(paymentIntentId, email);
  } catch (error) {
    logFailure("Could not set the receipt email", orderId, error);
  }
}

/**
 * Creates the PaymentIntent of an order. If that fails, only the request that
 * created the order releases it: another one may be paying for it.
 */
async function startPayment(
  d: OrderDeps,
  order: { id: number; amount: number; expiresAt: Date },
  createdHere: boolean,
  email: string | undefined,
  stockChanged: Set<number>
): Promise<PlaceResult> {
  const { id: orderId, amount, expiresAt } = order;
  let intent: { id: string; clientSecret: string };
  try {
    intent = await d.stripe.create({
      amount,
      orderId,
      idempotencyKey: idempotencyKeyOf(orderId, expiresAt),
    });
  } catch (error) {
    logFailure("Could not create a PaymentIntent", orderId, error);
    if (!createdHere) return failed(PAYMENT_UNREACHABLE);
    try {
      const outcome = await releaseOrder(
        d,
        orderId,
        "cancelled",
        stockChanged
      );
      if (outcome === "paid") return alreadyPaid(orderId, true);
    } catch (releaseError) {
      // The hold expires by itself.
      logFailure("Could not release the order", orderId, releaseError);
    }
    return failed(PAYMENT_UNREACHABLE);
  }
  const result = await attachPayment(d, orderId, amount, intent);
  if (result.ok) await sendReceiptTo(d, orderId, intent.id, email);
  return result;
}

/**
 * Answers with the waiting order itself. Null means its PaymentIntent is dead,
 * so the caller replaces the order.
 */
async function resume(
  d: OrderDeps,
  order: WaitingOrder,
  email: string | undefined,
  stockChanged: Set<number>
): Promise<PlaceResult | null> {
  const { id: orderId, paymentIntentId } = order;
  const amount = order.amount!;
  if (!paymentIntentId) {
    const expiresAt = order.expiresAt!;
    const unpaid = { id: orderId, amount, expiresAt };
    return startPayment(d, unpaid, false, email, stockChanged);
  }

  try {
    const intent = await d.stripe.get(paymentIntentId);
    if (!intent || intent.status === "canceled") return null;
    if (intent.status === "processing") return stillProcessing();
    if (intent.status === "succeeded") {
      await settlePayment(d, paymentIntentId);
      return alreadyPaid(orderId, true);
    }
    if (!intent.clientSecret) return failed(PAYMENT_UNREACHABLE);
    await sendReceiptTo(d, orderId, paymentIntentId, email);
    return { ok: true, orderId, amount, clientSecret: intent.clientSecret };
  } catch (error) {
    logFailure("Could not read a PaymentIntent", orderId, error);
    return failed(PAYMENT_UNREACHABLE);
  }
}

/** Cancels the previous waiting order. Returns a result only if it cannot. */
async function replace(
  d: OrderDeps,
  { id: orderId, fingerprint }: WaitingOrder,
  cartFingerprint: string,
  stockChanged: Set<number>
): Promise<PlaceResult | null> {
  const paidResult = () =>
    alreadyPaid(orderId, fingerprint === cartFingerprint);
  let outcome: Awaited<ReturnType<typeof releaseOrder>>;
  try {
    outcome = await releaseOrder(d, orderId, "cancelled", stockChanged);
  } catch (error) {
    logFailure("Could not cancel the previous order", orderId, error);
    return failed(PAYMENT_UNREACHABLE);
  }
  if (outcome === "released") return null;
  if (outcome === "paid") return paidResult();

  // Skipped: the payment is processing, or another request closed the order.
  const [current] = await d.db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId));
  if (current?.status === "awaiting_payment") return stillProcessing();
  if (current?.status === "paid") return paidResult();
  return null;
}

function findWaitingOrder(d: OrderDeps, userId: string) {
  return d.db.query.orders.findFirst({
    where: and(
      eq(orders.userId, userId),
      eq(orders.status, "awaiting_payment")
    ),
  });
}

/**
 * The same order, paid a short while ago. The customer did not see that and
 * asks again, for example with a cart that was not cleared.
 */
function findJustPaid(
  d: Pick<OrderDeps, "db" | "now">,
  userId: string,
  fingerprint: string,
  exceptId?: number
) {
  const since = new Date(d.now().getTime() - HOLD_MINUTES * 60_000);
  return d.db.query.orders.findFirst({
    where: and(
      eq(orders.userId, userId),
      eq(orders.fingerprint, fingerprint),
      inArray(orders.status, ["paid", "shipping"]),
      gte(orders.updatedAt, since),
      exceptId === undefined ? undefined : ne(orders.id, exceptId)
    ),
  });
}

async function attempt(
  d: OrderDeps,
  input: PlaceInput,
  fingerprint: string,
  canRetry: boolean,
  stockChanged: Set<number>
): Promise<PlaceResult> {
  const { userId, lines, couponCode, expectedTotal, email } = input;
  const waiting = await findWaitingOrder(d, userId);
  // Read after the waiting order: a payment between the two reads is seen here.
  const paid = await findJustPaid(d, userId, fingerprint);
  if (paid) return alreadyPaid(paid.id, true);

  // Before the quote: a waiting order keeps its price and its stock.
  if (
    waiting &&
    waiting.fingerprint === fingerprint &&
    waiting.amount !== null &&
    waiting.amount <= expectedTotal &&
    waiting.expiresAt !== null &&
    waiting.expiresAt > d.now()
  ) {
    const resumed = await resume(d, waiting, email, stockChanged);
    if (resumed) return resumed;
  }

  const quoteNow = () =>
    loadQuote(d.db, { lines, couponCode, userId, now: d.now() });
  const quote = await quoteNow();
  if (!quote.canCheckout) {
    return failed(quote.blockReason ?? "Một số món vừa hết hàng", quote);
  }
  if (quote.total > expectedTotal) {
    return failed(PRICE_CHANGED, quote);
  }

  if (waiting) {
    const blocked = await replace(d, waiting, fingerprint, stockChanged);
    if (blocked) return blocked;
  }

  let created: Awaited<ReturnType<typeof createHeldOrder>>;
  try {
    created = await createHeldOrder(d, input, quote, fingerprint);
  } catch (error) {
    if (error instanceof HoldFailed) {
      const fresh = await quoteNow();
      const message =
        error.reason === "stock"
          ? (fresh.blockReason ?? "Một số món vừa hết hàng")
          : error.reason === "slots"
            ? (fresh.blockReason ?? PRICE_CHANGED)
            : (fresh.couponError ?? "Mã không dùng được hoặc đã hết hạn");
      return failed(message, fresh);
    }
    if (error instanceof PaidTwice) return alreadyPaid(error.orderId, true);
    // A second request of this customer created its order first.
    if (canRetry && isSecondWaitingOrder(error)) {
      return attempt(d, input, fingerprint, false, stockChanged);
    }
    throw error;
  }

  for (const productId of created.taken) stockChanged.add(productId);
  if (quote.total === 0) {
    return { ok: true, orderId: created.id, amount: 0, clientSecret: null };
  }
  const order = { ...created, amount: quote.total };
  return startPayment(d, order, true, email, stockChanged);
}

/**
 * Creates an order and holds its stock, before the customer pays. Adds to
 * `stockChanged` each product whose stock it changes, also if it then throws.
 */
export async function placeOrder(
  d: OrderDeps,
  input: PlaceInput,
  stockChanged = new Set<number>()
): Promise<PlaceResult> {
  const fingerprint = fingerprintOf(input);
  // The customer's own order first: it can turn out to be paid.
  const own = await findWaitingOrder(d, input.userId);
  if (own?.expiresAt && own.expiresAt <= d.now()) {
    try {
      const outcome = await releaseOrder(d, own.id, "expired", stockChanged);
      if (outcome === "paid") {
        return alreadyPaid(own.id, own.fingerprint === fingerprint);
      }
    } catch (error) {
      logFailure("Could not release the expired order", own.id, error);
    }
  }
  await releaseExpiredOrders(d, RELEASES_PER_CHECKOUT, stockChanged);
  return attempt(d, input, fingerprint, true, stockChanged);
}
