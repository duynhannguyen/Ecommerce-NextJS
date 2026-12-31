import type { Metadata } from "next";
import Link from "next/link";
import OrderLines from "@/components/orders/order-lines";
import StatusBadge from "@/components/orders/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime } from "@/lib/format-date";
import { formatPrice } from "@/lib/format-price";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABEL,
  type OrderStatus,
} from "@/lib/order-status";
import { db } from "@/server";
import {
  listOrders,
  ORDERS_PER_PAGE,
  parseOrderPage,
  parseOrderStatus,
  type OrderListItem,
} from "@/server/orders/list";
import { requireAdmin } from "@/server/require-admin";
import OrderActions from "./order-row";

export const metadata: Metadata = { title: "Quản lý đơn" };

const FILTERS = [...ORDER_STATUSES, "all"] as const;

function hrefOf(filter: OrderStatus | "all", page = 1) {
  const query = new URLSearchParams();
  if (filter !== "paid") query.set("status", filter);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return `/dashboard/manage-orders${text ? `?${text}` : ""}`;
}

export default async function Page({
  searchParams,
}: {
  searchParams: { status?: string | string[]; page?: string | string[] };
}) {
  await requireAdmin();
  const status = parseOrderStatus(searchParams.status);
  const current = status ?? "all";
  const { orders, total, page } = await listOrders(db, {
    status,
    page: parseOrderPage(searchParams.page),
  });
  const lastPage = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const pageLink = buttonVariants({ size: "sm", variant: "outline" });

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">Quản lý đơn</CardTitle>
        <CardDescription>Đơn của mọi khách, mới nhất trước.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <Link
              key={filter}
              href={hrefOf(filter)}
              aria-current={filter === current ? "page" : undefined}
              className={buttonVariants({
                size: "sm",
                variant: filter === current ? "primary" : "outline",
              })}
            >
              {filter === "all" ? "Tất cả" : ORDER_STATUS_LABEL[filter]}
            </Link>
          ))}
        </nav>

        {orders.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">
            {status
              ? `Không có đơn nào ở trạng thái “${ORDER_STATUS_LABEL[status]}”.`
              : "Chưa có đơn hàng nào."}
          </p>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.id}>
                <OrderCard order={order} />
              </li>
            ))}
          </ul>
        )}

        {lastPage > 1 && (
          <nav
            aria-label="Phân trang"
            className="flex flex-wrap items-center justify-center gap-3 text-sm"
          >
            {page > 1 && (
              <Link href={hrefOf(current, page - 1)} className={pageLink}>
                Trang trước
              </Link>
            )}
            <span className="tabular-nums">
              Trang {page}/{lastPage} ({total} đơn)
            </span>
            {page < lastPage && (
              <Link href={hrefOf(current, page + 1)} className={pageLink}>
                Trang sau
              </Link>
            )}
          </nav>
        )}
      </CardContent>
    </Card>
  );
}

function OrderCard({ order }: { order: OrderListItem }) {
  const name = order.recipientName ?? order.account.name ?? order.account.email;
  return (
    <article
      aria-labelledby={`order-${order.id}`}
      className="space-y-3 rounded-lg border p-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`order-${order.id}`} className="font-semibold tabular-nums">
          Đơn #{order.id}
        </h2>
        <StatusBadge status={order.status} />
      </header>
      <div className="min-w-0 break-words text-sm">
        {order.created && (
          <p className="text-muted-foreground">
            {formatDateTime(order.created)}
          </p>
        )}
        <p className="font-medium">{name}</p>
        {order.recipientName === null && order.account.name && (
          <p>{order.account.email}</p>
        )}
        {order.phone && (
          <p>
            <a href={`tel:${order.phone}`} className="underline">
              {order.phone}
            </a>
          </p>
        )}
        <p>{order.address ?? "Không lưu địa chỉ"}</p>
      </div>
      <OrderLines lines={order.lines} />
      <footer className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold tabular-nums">
          Tổng: {formatPrice(order.amount)}
          {order.coupon && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              Mã {order.coupon}
            </span>
          )}
        </p>
        <OrderActions
          orderId={order.id}
          status={order.status}
          free={order.amount === 0}
        />
      </footer>
    </article>
  );
}
