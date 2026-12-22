"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { GENERIC_ERROR } from "@/lib/generic-error";
import { adminNextStatuses, type OrderStatus } from "@/lib/order-status";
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
}: {
  orderId: number;
  status: OrderStatus;
}) {
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const next = adminNextStatuses(status) as NextStatus[];
  if (next.length === 0) return null;

  // Calls the action directly: it can remove the row from the filter, and the
  // callbacks of useAction would then not run.
  const change = async (to: NextStatus) => {
    setPending(true);
    const id = toast.loading("Đang lưu...");
    try {
      const result = await setOrderStatus({ orderId, to });
      if (result?.data?.success) {
        toast.success(result.data.success, { id });
      } else {
        toast.error(
          result?.data?.error ?? result?.serverError ?? GENERIC_ERROR,
          { id }
        );
      }
    } catch {
      toast.error(GENERIC_ERROR, { id });
    }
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
                Hàng được trả lại kho. Tiền không tự hoàn: bạn phải hoàn tiền
                cho khách trên Stripe.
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
