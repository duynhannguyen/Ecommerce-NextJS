import "server-only";
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import {
  computeQuote,
  isFreeQuote,
  type CartLineInput,
  type Quote,
  type QuoteCoupon,
  type QuoteVariant,
} from "@/lib/pricing/quote";
import { activeOffer } from "@/lib/flash-sale";
import { isCouponUsable } from "@/lib/pricing/coupon";
import { variantLabel } from "@/lib/variant-label";
import type { Db } from "../db-types";
import { loadOffers } from "../flash-sale/offers";
import {
  discountCode,
  discountCodeOrder,
  discountCodeProduct,
  orderProduct,
  orders,
  productVariants,
  variantsImages,
} from "../schema";

const COUPON_NOT_USABLE = "Mã không dùng được hoặc đã hết hạn";
const FREE_ORDER_USED = "Bạn đã dùng mã này cho một đơn 0 ₫ rồi.";

/** What the customer's unpaid order already took out of stock and coupon uses. */
type OwnHold = {
  stock: Map<number, number>;
  /** Flash sale slots by sale item. */
  slots: Map<number, number>;
  couponIds: Set<string>;
};

async function loadOwnHold(
  db: Db,
  userId: string | null | undefined
): Promise<OwnHold> {
  const hold: OwnHold = {
    stock: new Map(),
    slots: new Map(),
    couponIds: new Set(),
  };
  if (!userId) return hold;

  // The raw status: old "pending" orders never held anything. A hold past
  // expiresAt still counts, because the stock is not released yet.
  const waiting = and(
    eq(orders.userId, userId),
    eq(orders.status, "awaiting_payment")
  );
  const items = await db
    .select({
      variantId: orderProduct.productVariantId,
      reserved: orderProduct.reservedQuantity,
      saleItemId: orderProduct.flashSaleItemId,
      saleReserved: orderProduct.flashReserved,
    })
    .from(orderProduct)
    .innerJoin(orders, eq(orders.id, orderProduct.orderId))
    .where(waiting);
  for (const { variantId, reserved, saleItemId, saleReserved } of items) {
    hold.stock.set(variantId, (hold.stock.get(variantId) ?? 0) + reserved);
    if (saleItemId !== null && saleReserved > 0) {
      hold.slots.set(
        saleItemId,
        (hold.slots.get(saleItemId) ?? 0) + saleReserved
      );
    }
  }

  const held = await db
    .select({ couponId: discountCodeOrder.discountCodeId })
    .from(discountCodeOrder)
    .innerJoin(orders, eq(orders.id, discountCodeOrder.orderId))
    .where(and(waiting, eq(orders.couponHeld, true)));
  for (const { couponId } of held) hold.couponIds.add(couponId);

  return hold;
}

async function loadVariants(
  db: Db,
  lines: CartLineInput[],
  hold: OwnHold,
  now: Date
): Promise<QuoteVariant[]> {
  if (lines.length === 0) return [];
  const rows = await db.query.productVariants.findMany({
    where: inArray(
      productVariants.id,
      lines.map((line) => line.variantId)
    ),
    with: {
      product: {
        with: {
          productVariants: {
            columns: { id: true },
            where: eq(productVariants.hidden, false),
          },
        },
      },
      variantsImages: { orderBy: asc(variantsImages.order), limit: 1 },
    },
  });
  const offers = await loadOffers(
    db,
    Array.from(new Set(rows.map((row) => row.productId))),
    now,
    hold.slots
  );
  return rows.map((row) => ({
    variantId: row.id,
    productId: row.productId,
    title: row.product.title,
    variantName: variantLabel(row),
    soleVariant: row.product.productVariants.length === 1,
    image: row.variantsImages[0]?.url ?? null,
    color: row.color,
    price: Math.round(row.product.price),
    stock:
      row.stock === null ? null : row.stock + (hold.stock.get(row.id) ?? 0),
    hidden: row.hidden || row.product.hidden,
    offer: activeOffer(
      offers.get(row.productId) ?? [],
      Math.round(row.product.price),
      now
    ),
  }));
}

/**
 * The coupon if this customer can use it now, otherwise null. The code of
 * another customer is the same as no code: the message must not tell more.
 */
async function loadCoupon(
  db: Db,
  code: string,
  userId: string | null | undefined,
  hold: OwnHold,
  now: Date
): Promise<QuoteCoupon | null> {
  const wanted = code.trim();
  const matches = await db
    .select()
    .from(discountCode)
    .where(
      and(
        sql`lower(trim(${discountCode.code})) = lower(${wanted})`,
        or(
          isNull(discountCode.ownerId),
          userId ? eq(discountCode.ownerId, userId) : undefined
        )
      )
    )
    .orderBy(asc(discountCode.createdAt), asc(discountCode.id));
  // Stored codes can differ only in case, so an exact match wins.
  const found =
    matches.find((row) => row.code === code) ??
    matches.find((row) => row.code === wanted) ??
    matches[0];
  if (!found) return null;

  const uses = (found.uses ?? 0) - (hold.couponIds.has(found.id) ? 1 : 0);
  if (!isCouponUsable({ ...found, uses }, now)) return null;

  const products = found.allProducts
    ? []
    : await db
        .select({ productId: discountCodeProduct.productId })
        .from(discountCodeProduct)
        .where(eq(discountCodeProduct.discountCodeId, found.id));
  return {
    id: found.id,
    code: found.code,
    type: found.discountType,
    amount: found.discountAmount,
    allProducts: found.allProducts,
    productIds: products.map((p) => p.productId),
    minOrder: found.minOrder,
  };
}

/**
 * One free order for each customer and code. Without this a code with no limit
 * gives everything away, one cart after the other.
 */
export async function hadFreeOrder(
  db: Db,
  userId: string,
  couponId: string,
  exceptOrderId?: number
): Promise<boolean> {
  const found = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(discountCodeOrder, eq(discountCodeOrder.orderId, orders.id))
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.amount, 0),
        notInArray(orders.status, ["cancelled", "expired"]),
        eq(discountCodeOrder.discountCodeId, couponId),
        exceptOrderId === undefined ? undefined : ne(orders.id, exceptOrderId)
      )
    )
    .limit(1);
  return found.length > 0;
}

/**
 * Prices a cart from the database. Read only, so it also runs inside a
 * transaction. Queries run one at a time: a transaction has one connection.
 */
export async function loadQuote(
  db: Db,
  input: {
    lines: CartLineInput[];
    couponCode?: string | null;
    userId?: string | null;
    now: Date;
  }
): Promise<Quote> {
  const { lines, couponCode, userId, now } = input;
  const hold = await loadOwnHold(db, userId);
  const variants = await loadVariants(db, lines, hold, now);
  const wantsCoupon = Boolean(couponCode?.trim());
  const coupon = wantsCoupon
    ? await loadCoupon(db, couponCode!, userId, hold, now)
    : null;

  const quote = computeQuote({
    lines,
    variants,
    coupon,
    couponError: wantsCoupon && !coupon ? COUPON_NOT_USABLE : null,
    now,
  });
  if (
    userId &&
    coupon &&
    isFreeQuote(quote) &&
    (await hadFreeOrder(db, userId, coupon.id))
  ) {
    const couponError = FREE_ORDER_USED;
    return computeQuote({ lines, variants, coupon: null, couponError });
  }
  return quote;
}
