"use client";

import { useRouter } from "next/navigation";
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
} from "@/components/ui/dialog";
import { useCartStore } from "@/lib/client-store";
import type { CartLineInput } from "@/lib/pricing/quote";
import { compareCart } from "@/lib/resume-cart";

/** Checkout works from the cart, so the cart first gets the order's items. */
export default function ResumePayment({
  orderId,
  lines,
  coupon,
}: {
  orderId: number;
  lines: CartLineInput[];
  coupon: string | null;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const couponNote = coupon && `Bạn nhớ nhập lại mã ${coupon} khi thanh toán.`;

  // getState: the saved cart is read now, not when the page was rendered.
  const busy = () => {
    if (!useCartStore.getState().paying) return false;
    toast.error("Đang có một thanh toán chạy. Bạn đợi xong rồi thử lại nhé.");
    return true;
  };
  const replaceAndGo = () => {
    if (busy()) return;
    useCartStore.getState().replace(lines);
    router.push("/thanh-toan");
  };
  const resume = () => {
    if (busy()) return;
    const cart = compareCart(useCartStore.getState().lines, lines);
    if (cart === "different") return setAsking(true);
    if (cart === "empty") return replaceAndGo();
    router.push("/thanh-toan");
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        onClick={resume}
        aria-label={`Thanh toán tiếp đơn #${orderId}`}
      >
        Thanh toán tiếp
      </Button>
      {couponNote && (
        <p className="text-xs text-muted-foreground">{couponNote}</p>
      )}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Giỏ của bạn đang có món khác</DialogTitle>
            <DialogDescription>
              Bạn có muốn thay giỏ hiện tại bằng các món của đơn #{orderId}{" "}
              không? {couponNote}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline">Giữ giỏ hiện tại</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setAsking(false);
                replaceAndGo();
              }}
            >
              Thay bằng đơn #{orderId}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
