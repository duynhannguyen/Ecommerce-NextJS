import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import OrderLines from "@/components/orders/order-lines";
import ResumePayment from "@/components/orders/resume-payment";
import StatusBadge from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime } from "@/lib/format-date";
import { formatPrice } from "@/lib/format-price";
import { customerOrderState } from "@/lib/order-status";
import { SITE } from "@/lib/site";
import { db } from "@/server";
import { auth } from "@/server/auth";
import { listUserOrders } from "@/server/orders/list";

export const metadata: Metadata = { title: `Đơn của tôi | ${SITE.shortName}` };

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login");

  const orders = await listUserOrders(db, session.user.id);
  const now = new Date();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Đơn của tôi</CardTitle>
        <CardDescription>Theo dõi các đơn bạn đã đặt.</CardDescription>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">
            Bạn chưa có đơn hàng nào.
          </p>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => {
              const { status, canPay } = customerOrderState(
                order.rawStatus,
                order.expiresAt,
                now
              );
              return (
                <li key={order.id}>
                  <article
                    aria-labelledby={`order-${order.id}`}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <header className="flex flex-wrap items-center justify-between gap-2">
                      <h2
                        id={`order-${order.id}`}
                        className="font-semibold tabular-nums"
                      >
                        Đơn #{order.id}
                      </h2>
                      <StatusBadge status={status} />
                    </header>
                    {order.created && (
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(order.created)}
                      </p>
                    )}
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
                      <div className="flex flex-wrap gap-2">
                        {order.receiptURL && (
                          <Button asChild size="sm" variant="outline">
                            <Link
                              href={order.receiptURL}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Xem hóa đơn đơn #${order.id}`}
                            >
                              Xem hóa đơn
                            </Link>
                          </Button>
                        )}
                        {canPay && (
                          <ResumePayment
                            orderId={order.id}
                            coupon={order.coupon}
                            lines={order.lines.map(
                              ({ variantId, quantity }) => ({
                                variantId,
                                quantity,
                              })
                            )}
                          />
                        )}
                      </div>
                    </footer>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
