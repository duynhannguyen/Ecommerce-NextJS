import { and, eq, inArray, lte } from "drizzle-orm";
import { parse } from "dotenv";
import type { OrderDeps } from "@/server/orders/deps";
import { errorKind } from "@/server/orders/log-failure";
import { placeOrder, type PlaceResult } from "@/server/orders/place";
import {
  flashSale,
  flashSaleItem,
  orderProduct,
  orders,
  Product,
  productVariants,
  users,
} from "@/server/schema";
import { neonHost, Refusal } from "./guard";

const BUYERS = 10;
const PRICE = 20000;
/** --slots: plenty of stock, but only a few places at the sale price. */
const SALE_PRICE = 15000;
const SLOTS = 3;
const SLOTS_STOCK = 10;

/** envFile is the text of .env, which names the production database. */
export function readRaceConfig(
  args: string[],
  env: Record<string, string | undefined>,
  envFile: string | null,
) {
  const unknown = args.find((arg) => arg !== "--slots");
  if (unknown !== undefined) {
    throw new Refusal(
      `Tham số lạ: ${unknown}. Script này chỉ nhận --slots.`,
    );
  }
  const url = env.POSTGRES_URL;
  if (!url) throw new Refusal("Thiếu biến POSTGRES_URL.");
  const production = parse(envFile ?? "").POSTGRES_URL;
  if (!production) {
    throw new Refusal(
      "Không đọc được POSTGRES_URL trong .env, nên không biết đâu là production.",
    );
  }
  const host = neonHost(url, "POSTGRES_URL");
  if (host === neonHost(production, "POSTGRES_URL trong .env")) {
    throw new Refusal(`Endpoint ${host} trùng với .env. Không chạy.`);
  }
  return { url, host, slots: args.includes("--slots") };
}

/**
 * placeOrder releases expired orders of anyone, and the fake Stripe would
 * answer "canceled" for a PaymentIntent that the real one can still charge.
 */
async function refuseExpiredOrders(d: OrderDeps) {
  const expired = await d.db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "awaiting_payment"),
        lte(orders.expiresAt, d.now()),
      ),
    );
  if (expired.length > 0) {
    throw new Refusal(
      `Database còn ${expired.length} đơn chờ thanh toán đã hết hạn. Không chạy.`,
    );
  }
}

const outcomeOf = (
  result: PromiseSettledResult<PlaceResult>,
  slots: boolean,
) => {
  if (result.status === "rejected") {
    const { type, code } = errorKind(result.reason);
    return `lỗi: ${[type, code].filter(Boolean).join(" ")}`;
  }
  const { value } = result;
  if (value.ok) return "thành công";
  if (value.quote?.lines[0]?.error === "OUT_OF_STOCK") return "hết hàng";
  // The slots are gone: the quote has the list price again.
  if (slots && value.message.startsWith("Giá vừa thay đổi")) return "hết suất";
  return value.message;
};

/**
 * Ten customers buy the last item at once. True if exactly one gets it. With
 * `slots`, they buy a flash sale item with 3 places: true if exactly 3 get it.
 */
export async function raceLastItem(
  d: OrderDeps,
  {
    runId,
    print,
    slots = false,
  }: { runId: string; print: (line: string) => void; slots?: boolean },
): Promise<boolean> {
  await refuseExpiredOrders(d);

  const userIds = Array.from(
    { length: BUYERS },
    (_, i) => `race-${runId}-${i}`,
  );
  let productId: number | undefined;
  let variantId: number | undefined;
  let saleId: number | undefined;
  let passed = false;
  let cleaned = false;
  try {
    await d.db
      .insert(users)
      .values(userIds.map((id) => ({ id, email: `${id}@example.com` })));
    const [product] = await d.db
      .insert(Product)
      .values({
        title: `[TEST] race ${runId}`,
        description: "Dữ liệu thử, xóa ngay",
        price: PRICE,
      })
      .returning({ id: Product.id });
    productId = product.id;
    const [variant] = await d.db
      .insert(productVariants)
      .values({
        productId,
        productType: "Thử",
        color: "#000000",
        stock: slots ? SLOTS_STOCK : 1,
      })
      .returning({ id: productVariants.id });
    variantId = variant.id;
    if (slots) {
      const now = d.now();
      const [sale] = await d.db
        .insert(flashSale)
        .values({
          name: `[TEST] race ${runId}`,
          startsAt: new Date(now.getTime() - 3_600_000),
          endsAt: new Date(now.getTime() + 3_600_000),
        })
        .returning({ id: flashSale.id });
      saleId = sale.id;
      await d.db.insert(flashSaleItem).values({
        saleId,
        productId,
        salePrice: SALE_PRICE,
        slots: SLOTS,
      });
    }

    // Settled, not all: the cleanup must not run while an order is in flight.
    const results = await Promise.allSettled(
      userIds.map((userId) =>
        placeOrder(d, {
          userId,
          lines: [{ variantId: variant.id, quantity: 1 }],
          couponCode: null,
          shipping: { name: "Thử", phone: "0900000000", address: "Thử" },
          expectedTotal: slots ? SALE_PRICE : PRICE,
        }),
      ),
    );
    const [{ stock }] = await d.db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.id, variant.id));

    const outcomes = results.map((result) => outcomeOf(result, slots));
    const count = (name: string) => outcomes.filter((o) => o === name).length;
    const sold = count("thành công");
    if (slots) {
      const goneSlots = count("hết suất");
      const [{ taken }] = await d.db
        .select({ taken: flashSaleItem.taken })
        .from(flashSaleItem)
        .where(eq(flashSaleItem.saleId, saleId!));
      print(
        `${sold} thành công, ${goneSlots} hết suất, đã giữ ${taken}, tồn ${stock}`,
      );
      passed =
        sold === SLOTS &&
        goneSlots === BUYERS - SLOTS &&
        taken === SLOTS &&
        stock === SLOTS_STOCK - SLOTS;
    } else {
      const soldOut = count("hết hàng");
      print(`${sold} thành công, ${soldOut} hết hàng, tồn ${stock}`);
      passed = sold === 1 && soldOut === BUYERS - 1 && stock === 0;
    }
    if (!passed) {
      for (const outcome of Array.from(new Set(outcomes))) {
        print(`  ${count(outcome)} x ${outcome}`);
      }
    }
  } finally {
    cleaned = await cleanUp(d, { userIds, productId, variantId, saleId }, print);
  }
  return passed && cleaned;
}

/** Removes the rows of this run only, children first. */
async function cleanUp(
  d: OrderDeps,
  made: {
    userIds: string[];
    productId?: number;
    variantId?: number;
    saleId?: number;
  },
  print: (line: string) => void,
): Promise<boolean> {
  const { userIds, productId, variantId, saleId } = made;
  try {
    const own = await d.db
      .select({ id: orders.id })
      .from(orders)
      .where(inArray(orders.userId, userIds));
    const orderIds = own.map((order) => order.id);
    if (orderIds.length > 0) {
      await d.db
        .delete(orderProduct)
        .where(inArray(orderProduct.orderId, orderIds));
      await d.db.delete(orders).where(inArray(orders.id, orderIds));
    }
    // Its items go with it.
    if (saleId !== undefined) {
      await d.db.delete(flashSale).where(eq(flashSale.id, saleId));
    }
    if (variantId !== undefined) {
      await d.db
        .delete(productVariants)
        .where(eq(productVariants.id, variantId));
    }
    if (productId !== undefined) {
      await d.db.delete(Product).where(eq(Product.id, productId));
    }
    await d.db.delete(users).where(inArray(users.id, userIds));
    return true;
  } catch (error) {
    print(
      `Dọn dữ liệu thử bị lỗi (${errorKind(error).type}). Có thể còn lại: ` +
        `đơn của user ${userIds[0]} đến ${userIds.at(-1)}, ` +
        `phân loại ${variantId ?? "-"}, sản phẩm ${productId ?? "-"}, ` +
        `và ${userIds.length} user đó.`,
    );
    return false;
  }
}
