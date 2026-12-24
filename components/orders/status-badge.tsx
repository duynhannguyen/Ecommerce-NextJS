import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

/** Each pair is in tests/contrast.test.ts. The text says the status too. */
const COLOR: Record<OrderStatus, string> = {
  awaiting_payment: "bg-warning text-warning-foreground",
  paid: "bg-success text-success-foreground",
  shipping: "bg-primary text-primary-foreground",
  completed: "bg-tile-mint text-ink",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        COLOR[status],
      )}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
