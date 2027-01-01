import "server-only";
import { and, eq } from "drizzle-orm";
import {
  adminNextStatuses,
  ORDER_STATUSES,
  type OrderStatus,
} from "@/lib/order-status";
import { orders } from "../schema";
import type { OrderDeps } from "./deps";
import { returnHold } from "./release";

/** An admin's status change. Cancelling puts the stock and coupon back. */
export async function changeOrderStatus(
  d: OrderDeps,
  orderId: number,
  to: OrderStatus
): Promise<{ ok: boolean; message: string }> {
  const [order] = await d.db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!order) return { ok: false, message: "Không tìm thấy đơn hàng" };

  // Not normalizeStatus: an unknown value must not be writable.
  const from =
    order.status === "succeeded"
      ? "paid"
      : ORDER_STATUSES.find((status) => status === order.status);
  if (!from || !adminNextStatuses(from).includes(to)) {
    return {
      ok: false,
      message: "Không thể chuyển đơn sang trạng thái này",
    };
  }

  const changed = await d.tx(async (tx) => {
    const rows = await tx
      .update(orders)
      .set({ status: to, updatedAt: d.now() })
      .where(and(eq(orders.id, orderId), eq(orders.status, order.status)))
      .returning({ id: orders.id });
    if (rows.length === 0) return false;
    if (to === "cancelled") await returnHold(tx, orderId);
    return true;
  });
  if (!changed) {
    return { ok: false, message: "Đơn vừa thay đổi. Bạn tải lại trang nhé." };
  }
  return {
    ok: true,
    message:
      to !== "cancelled"
        ? "Đã cập nhật trạng thái đơn."
        : order.amount === 0
          ? "Đã hủy đơn."
          : "Đã hủy đơn. Nhớ hoàn tiền trên Stripe.",
  };
}
