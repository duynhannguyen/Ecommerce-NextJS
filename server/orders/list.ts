import "server-only";
import { asc, count, desc, eq, inArray, notInArray, or, SQL } from "drizzle-orm";
import {
  normalizeStatus,
  ORDER_STATUSES,
  type OrderStatus,
} from "@/lib/order-status";
import type { IncludeRelation } from "@/lib/infer-type";
import type { Db } from "../db-types";
import { orders, variantsImages } from "../schema";

export const ORDERS_PER_PAGE = 20;

/** Stored values that count as money received. "succeeded" is from old code. */
export const PAID_VALUES = ["paid", "shipping", "completed", "succeeded"];

/** Old orders have no amount. */
export const orderAmount = (order: { amount: number | null; total: number }) =>
  order.amount ?? Math.round(order.total);

/** Columns and relations of an order line, for db.query. */
export const lineQuery = {
  columns: {
    id: true,
    orderId: true,
    productVariantId: true,
    quantity: true,
    unitPrice: true,
    title: true,
    variantName: true,
    image: true,
  },
  with: {
    product: { columns: { title: true } },
    productVariants: {
      columns: { productType: true },
      with: {
        variantsImages: {
          columns: { url: true },
          orderBy: [asc(variantsImages.order)],
          limit: 1,
        },
      },
    },
  },
} satisfies NonNullable<IncludeRelation<"orders">>["orderProduct"];

type LineRow = {
  id: number;
  productVariantId: number;
  quantity: number;
  unitPrice: number | null;
  title: string | null;
  variantName: string | null;
  image: string | null;
  product: { title: string };
  productVariants: { productType: string; variantsImages: { url: string }[] };
};

/** What was bought: the saved snapshot first. Never the current price. */
export const toOrderLine = (row: LineRow) => ({
  id: row.id,
  variantId: row.productVariantId,
  title: row.title ?? row.product.title,
  variantName: row.variantName ?? row.productVariants.productType,
  image: row.image ?? row.productVariants.variantsImages[0]?.url ?? null,
  unitPrice: row.unitPrice,
  quantity: row.quantity,
});

export type OrderLine = ReturnType<typeof toOrderLine>;

/** Only what the pages show. The user row has the password hash. */
async function findOrders(
  db: Db,
  where: SQL | undefined,
  page?: { limit: number; offset: number }
) {
  const rows = await db.query.orders.findMany({
    where,
    orderBy: [desc(orders.created), desc(orders.id)],
    ...page,
    columns: {
      id: true,
      status: true,
      total: true,
      amount: true,
      created: true,
      expiresAt: true,
      receiptURL: true,
      recipientName: true,
      phone: true,
      address: true,
    },
    with: {
      user: { columns: { name: true, email: true } },
      orderProduct: lineQuery,
      orderOnCode: {
        columns: {},
        with: { codeOnOrder: { columns: { code: true } } },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: normalizeStatus(row.status),
    rawStatus: row.status,
    amount: orderAmount(row),
    created: row.created,
    expiresAt: row.expiresAt,
    receiptURL: row.receiptURL,
    recipientName: row.recipientName,
    phone: row.phone,
    address: row.address,
    account: { name: row.user.name, email: row.user.email },
    coupon: row.orderOnCode[0]?.codeOnOrder.code ?? null,
    lines: [...row.orderProduct].sort((a, b) => a.id - b.id).map(toOrderLine),
  }));
}

export type OrderListItem = Awaited<ReturnType<typeof findOrders>>[number];

/** Matches what normalizeStatus shows, so filter and badge agree. */
function withStatus(status: OrderStatus): SQL | undefined {
  if (status === "paid") {
    return inArray(orders.status, ["paid", "succeeded"]);
  }
  if (status === "awaiting_payment") {
    return or(
      eq(orders.status, status),
      notInArray(orders.status, [...ORDER_STATUSES, "succeeded"])
    );
  }
  return eq(orders.status, status);
}

/** Newest first. A page past the end gives the last page. */
export async function listOrders(
  db: Db,
  { status, page }: { status?: OrderStatus; page: number }
): Promise<{ orders: OrderListItem[]; total: number; page: number }> {
  const where = status && withStatus(status);
  const [{ total }] = await db
    .select({ total: count() })
    .from(orders)
    .where(where);

  const lastPage = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const shown = Math.min(page, lastPage);
  const found = await findOrders(db, where, {
    limit: ORDERS_PER_PAGE,
    offset: (shown - 1) * ORDERS_PER_PAGE,
  });
  return { orders: found, total, page: shown };
}

export const listUserOrders = (db: Db, userId: string) =>
  findOrders(db, eq(orders.userId, userId));

/** `?status=` is user input. No value means all orders. */
export function parseOrderStatus(value: unknown): OrderStatus | undefined {
  if (value === "all") return undefined;
  return ORDER_STATUSES.find((status) => status === value) ?? "paid";
}

/** `?page=` is user input. */
export function parseOrderPage(value: unknown): number {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  return Math.max(1, Number(value));
}
