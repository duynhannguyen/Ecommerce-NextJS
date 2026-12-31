"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { adminNextStatuses, type OrderStatus } from "@/lib/order-status";
import { runWithToast } from "@/lib/run-with-toast";
import { setOrderStatus } from "@/server/actions/set-order-status";

type NextStatus = "shipping" | "completed" | "cancelled";

const LABEL: Record<NextStatus, string> = {
  shipping: "Bắt đầu giao",
  completed: "Đánh dấu hoàn thành",
  cancelled: "Hủy đơn",
};

/** The buttons that move one order to its next status. */
export default function OrderActions({
  orderId,
  status,
  free,
}: {
  orderId: number;
  status: OrderStatus;
  /** Nothing was paid, so there is nothing to refund. */
  free: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const next = adminNextStatuses(status) as NextStatus[];
  if (next.length === 0) return null;

  const change = async (to: NextStatus) => {
    setPending(true);
    await runWithToast("Đang lưu...", () => setOrderStatus({ orderId, to }));
    setPending(false);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {next
        .filter((to) => to !== "cancelled")
        .map((to) => (
          <Button
            key={to}
            size="sm"
            disabled={pending}
            aria-label={`${LABEL[to]} đơn #${orderId}`}
            onClick={() => change(to)}
          >
            {LABEL[to]}
          </Button>
        ))}
      {next.includes("cancelled") && (
        <Dialog open={confirming} onOpenChange={setConfirming}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              aria-label={`${LABEL.cancelled} #${orderId}`}
            >
              {LABEL.cancelled}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hủy đơn #{orderId}?</DialogTitle>
              <DialogDescription>
                {free
                  ? "Hàng được trả lại kho."
                  : "Hàng được trả lại kho. Tiền không tự hoàn: bạn phải hoàn tiền cho khách trên Stripe."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <DialogClose asChild>
                <Button variant="outline">Giữ đơn</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() => {
                  setConfirming(false);
                  change("cancelled");
                }}
              >
                Hủy đơn #{orderId}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
