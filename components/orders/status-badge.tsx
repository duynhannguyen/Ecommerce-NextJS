import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const COLOR: Record<OrderStatus, string> = {
  awaiting_payment: "bg-yellow-700 hover:bg-yellow-700",
  paid: "bg-green-700 hover:bg-green-700",
  shipping: "bg-blue-700 hover:bg-blue-700",
  completed: "bg-emerald-900 hover:bg-emerald-900",
  expired: "bg-zinc-600 hover:bg-zinc-600",
  cancelled: "bg-red-700 hover:bg-red-700",
};

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge className={cn("whitespace-nowrap text-white", COLOR[status])}>
      {ORDER_STATUS_LABEL[status]}
    </Badge>
  );
}
