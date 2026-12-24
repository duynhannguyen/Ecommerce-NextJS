export const ORDER_STATUSES = [
  "awaiting_payment",
  "paid",
  "shipping",
  "completed",
  "expired",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Chờ thanh toán",
  paid: "Đã thanh toán",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  expired: "Hết hạn",
  cancelled: "Đã hủy",
};

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  awaiting_payment: ["paid", "expired", "cancelled"],
  paid: ["shipping", "cancelled"],
  shipping: ["completed", "cancelled"],
  completed: [],
  expired: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** What an admin may set by hand. Payment and expiry are left to the system. */
export function adminNextStatuses(from: OrderStatus): OrderStatus[] {
  if (from === "paid" || from === "shipping") return [...TRANSITIONS[from]];
  return [];
}

/** Reads statuses written by the old code. An unknown one never counts as paid. */
export function normalizeStatus(raw: string): OrderStatus {
  if (raw === "succeeded") return "paid";
  return (
    ORDER_STATUSES.find((status) => status === raw) ?? "awaiting_payment"
  );
}

/**
 * What the owner of an order sees. A waiting order can stay in the database
 * after its hold ended: it is expired for the customer.
 */
export function customerOrderState(
  raw: string,
  expiresAt: Date | null,
  now: Date
): { status: OrderStatus; canPay: boolean } {
  const status = normalizeStatus(raw);
  // The raw value: an old "pending" order cannot be paid again.
  if (raw !== "awaiting_payment" || !expiresAt) {
    return { status, canPay: false };
  }
  return expiresAt > now
    ? { status, canPay: true }
    : { status: "expired", canPay: false };
}
