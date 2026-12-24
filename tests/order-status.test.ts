import { expect, test } from "vitest";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABEL,
  adminNextStatuses,
  canTransition,
  normalizeStatus,
  type OrderStatus,
} from "@/lib/order-status";

test("nhãn theo spec 5.3", () => {
  expect(ORDER_STATUS_LABEL).toEqual({
    awaiting_payment: "Chờ thanh toán",
    paid: "Đã thanh toán",
    shipping: "Đang giao",
    completed: "Hoàn thành",
    expired: "Hết hạn",
    cancelled: "Đã hủy",
  });
});

test("chỉ cho chuyển theo bảng ở spec 5.3", () => {
  const allowed: Record<OrderStatus, OrderStatus[]> = {
    awaiting_payment: ["paid", "expired", "cancelled"],
    paid: ["shipping", "cancelled"],
    shipping: ["completed", "cancelled"],
    completed: [],
    expired: [],
    cancelled: [],
  };
  for (const from of ORDER_STATUSES) {
    for (const to of ORDER_STATUSES) {
      expect(canTransition(from, to), `${from} → ${to}`).toBe(
        allowed[from].includes(to)
      );
    }
  }
});

test("admin chỉ đổi được đơn đã trả tiền hoặc đang giao", () => {
  expect(adminNextStatuses("paid")).toEqual(["shipping", "cancelled"]);
  expect(adminNextStatuses("shipping")).toEqual(["completed", "cancelled"]);
  for (const from of [
    "awaiting_payment",
    "completed",
    "expired",
    "cancelled",
  ] as const) {
    expect(adminNextStatuses(from)).toEqual([]);
  }
});

test("đổi trạng thái cũ sang trạng thái mới", () => {
  expect(normalizeStatus("succeeded")).toBe("paid");
  expect(normalizeStatus("pending")).toBe("awaiting_payment");
  for (const status of ORDER_STATUSES) {
    expect(normalizeStatus(status)).toBe(status);
  }
});

test("trạng thái lạ không bao giờ được coi là đã trả tiền", () => {
  expect(normalizeStatus("processing")).toBe("awaiting_payment");
  expect(normalizeStatus("")).toBe("awaiting_payment");
  expect(normalizeStatus("toString")).toBe("awaiting_payment");
});
