import { formatPrice } from "../format-price";
import type { SaleOffer } from "../flash-sale";

export const MIN_ORDER = 15000;
export const MAX_QUANTITY = 99;
/** Stripe takes no larger VND amount. */
export const MAX_ORDER = 99_999_999;

/** A code takes the whole price off: nothing to pay, so no Stripe. */
export const isFreeQuote = (quote: { total: number; discount: number }) =>
  quote.total === 0 && quote.discount > 0;

export type CartLineInput = { variantId: number; quantity: number };

export type QuoteVariant = {
  variantId: number;
  productId: number;
  title: string;
  variantName: string;
  /** The product has no other variant on sale. */
  soleVariant?: boolean;
  image: string | null;
  color: string;
  price: number;
  stock: number | null;
  hidden: boolean;
  /** The flash sale price that may apply now. Slots left are in `remaining`. */
  offer?: SaleOffer | null;
};

export type QuoteCoupon = {
  id: string;
  code: string;
  type: "Percented" | "Fixed";
  amount: number;
  allProducts: boolean;
  productIds: number[];
  /** The subtotal must be at least this. */
  minOrder?: number | null;
};

export type QuoteLineError =
  | "NOT_FOUND"
  | "OUT_OF_STOCK"
  | "NOT_ENOUGH_STOCK"
  | "NOT_ENOUGH_SLOTS";

export type QuoteLine = {
  variantId: number;
  productId: number;
  title: string;
  variantName: string;
  /** The product has no other variant on sale. */
  soleVariant?: boolean;
  image: string | null;
  color: string;
  quantity: number;
  unitPrice: number;
  listPrice: number;
  maxQuantity: number;
  lineTotal: number;
  discount: number;
  error: QuoteLineError | null;
  /** Set when `unitPrice` is a flash sale price. Such a line gets no coupon. */
  sale: { itemId: number; endsAt: string } | null;
};

export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  total: number;
  coupon: { id: string; code: string } | null;
  couponError: string | null;
  canCheckout: boolean;
  blockReason: string | null;
};

/** One entry per variant, in cart order. Invalid quantities are dropped. */
function mergeLines(lines: CartLineInput[]): Map<number, number> {
  const merged = new Map<number, number>();
  for (const { variantId, quantity } of lines) {
    if (!Number.isInteger(quantity) || quantity <= 0) continue;
    merged.set(variantId, (merged.get(variantId) ?? 0) + quantity);
  }
  return merged;
}

/** The offer that sets the price, or null. Without `now` the time is not checked. */
function currentOffer(
  variant: QuoteVariant,
  price: number,
  now: Date | undefined
): SaleOffer | null {
  const offer = variant.offer ?? null;
  if (!offer) return null;
  if (offer.salePrice <= 0 || offer.salePrice >= price) return null;
  if (offer.remaining !== null && offer.remaining <= 0) return null;
  if (now) {
    const time = now.getTime();
    if (time < Date.parse(offer.startsAt) || time >= Date.parse(offer.endsAt)) {
      return null;
    }
  }
  return offer;
}

/** The slots left per sale item. Variants of one product share them. */
type SlotsLeft = Map<number, number>;

function priceLine(
  variantId: number,
  quantity: number,
  variant: QuoteVariant | undefined,
  now: Date | undefined,
  slotsLeft: SlotsLeft
): QuoteLine {
  // A hidden item looks like an unknown one: a guest must not learn about it.
  if (!variant || variant.hidden) {
    return {
      variantId,
      productId: 0,
      title: "",
      variantName: "",
      image: null,
      color: "",
      quantity,
      unitPrice: 0,
      listPrice: 0,
      maxQuantity: 0,
      lineTotal: 0,
      discount: 0,
      error: "NOT_FOUND",
      sale: null,
    };
  }

  const price = Math.round(variant.price);
  const stockCap = Math.min(variant.stock ?? MAX_QUANTITY, MAX_QUANTITY);
  let error: QuoteLineError | null = null;
  if (stockCap <= 0) error = "OUT_OF_STOCK";
  else if (quantity > stockCap) error = "NOT_ENOUGH_STOCK";

  const offer = currentOffer(variant, price, now);
  let maxQuantity = stockCap;
  if (offer && offer.remaining !== null) {
    const left = slotsLeft.get(offer.itemId) ?? offer.remaining;
    maxQuantity = Math.min(stockCap, left);
    if (!error && quantity > left) error = "NOT_ENOUGH_SLOTS";
    // Only a line that can be bought takes slots from the lines after it.
    if (!error) slotsLeft.set(offer.itemId, left - quantity);
  }
  const unitPrice = offer ? offer.salePrice : price;

  return {
    variantId,
    productId: variant.productId,
    title: variant.title,
    variantName: variant.variantName,
    soleVariant: variant.soleVariant,
    image: variant.image,
    color: variant.color,
    quantity,
    unitPrice,
    listPrice: price,
    maxQuantity,
    lineTotal: unitPrice * quantity,
    discount: 0,
    error,
    sale: offer ? { itemId: offer.itemId, endsAt: offer.endsAt } : null,
  };
}

function lineDiscount(line: QuoteLine, coupon: QuoteCoupon): number {
  // A fixed amount for all products applies once to the order, not per line.
  if (coupon.type === "Fixed" && coupon.allProducts) return 0;
  const amount =
    coupon.type === "Fixed"
      ? coupon.amount
      : Math.floor((line.lineTotal * coupon.amount) / 100);
  return Math.min(amount, line.lineTotal);
}

export function computeQuote(input: {
  lines: CartLineInput[];
  variants: QuoteVariant[];
  coupon: QuoteCoupon | null;
  couponError?: string | null;
  /** The time that decides which flash sale runs. Without it none is checked. */
  now?: Date;
}): Quote {
  const variants = new Map(input.variants.map((v) => [v.variantId, v]));
  const slotsLeft: SlotsLeft = new Map();
  const lines = Array.from(mergeLines(input.lines), ([variantId, quantity]) =>
    priceLine(variantId, quantity, variants.get(variantId), input.now, slotsLeft)
  );

  const valid = lines.filter((line) => !line.error);
  const subtotal = valid.reduce((sum, line) => sum + line.lineTotal, 0);

  let coupon: Quote["coupon"] = null;
  let couponError = input.couponError ?? null;
  let discount = 0;
  if (input.coupon) {
    const { id, code, type, amount, allProducts, productIds } = input.coupon;
    const minOrder = input.coupon.minOrder ?? 0;
    const matches = (line: QuoteLine) =>
      allProducts || productIds.includes(line.productId);
    // A flash sale line never gets a coupon.
    const applies = (line: QuoteLine) => matches(line) && !line.sale;
    // A line short of stock still matches the code. It only gets no discount.
    const found = lines.filter((line) => line.error !== "NOT_FOUND" && matches(line));
    if (!found.some(applies)) {
      couponError =
        found.length > 0
          ? "Mã này không áp dụng cho món đang flash sale"
          : "Mã này không áp dụng cho món nào trong giỏ";
    } else if (subtotal < minOrder) {
      couponError = `Mã này dùng cho đơn từ ${formatPrice(minOrder)}`;
    } else {
      coupon = { id, code };
      let regular = 0;
      for (const line of valid.filter(applies)) {
        line.discount = lineDiscount(line, input.coupon);
        discount += line.discount;
        regular += line.lineTotal;
      }
      if (type === "Fixed" && allProducts) {
        discount = Math.min(amount, regular);
      }
    }
  }

  const total = subtotal - discount;
  let blockReason: string | null = null;
  if (lines.length === 0) {
    blockReason = "Giỏ hàng đang trống";
  } else if (valid.length < lines.length) {
    blockReason =
      "Có món trong giỏ chưa mua được, bạn kiểm tra lại giỏ hàng nhé";
  } else if (total < MIN_ORDER && !isFreeQuote({ total, discount })) {
    blockReason = "Đơn tối thiểu là 15.000 ₫";
  } else if (total > MAX_ORDER) {
    blockReason =
      "Đơn tối đa là 99.999.999 ₫. Bạn chia thành nhiều đơn nhé.";
  }

  return {
    lines,
    subtotal,
    discount,
    total,
    coupon,
    couponError,
    canCheckout: blockReason === null,
    blockReason,
  };
}
