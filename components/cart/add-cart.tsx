"use client";

import { MAX_LINES, useCartStore } from "@/lib/client-store";
import { MAX_QUANTITY } from "@/lib/pricing/quote";
import { useState } from "react";
import { Button } from "../ui/button";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";

type AddCartProps = {
  variantId: number;
  name: string;
};

export default function AddCart({ variantId, name }: AddCartProps) {
  const add = useCartStore((state) => state.add);
  const [quantity, setQuantity] = useState(1);

  return (
    <>
      <div className="my-4 flex items-center justify-stretch gap-4">
        <Button
          type="button"
          aria-label="Giảm số lượng"
          onClick={() => {
            if (quantity > 1) setQuantity(quantity - 1);
          }}
          disabled={quantity <= 1}
          className="text-primary"
          variant="secondary"
        >
          <Minus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
        <div
          aria-live="polite"
          className="flex h-10 flex-1 items-center justify-center rounded-md bg-muted text-sm font-semibold tabular-nums text-foreground"
        >
          Số lượng: {quantity}
        </div>
        <Button
          type="button"
          aria-label="Tăng số lượng"
          onClick={() => {
            if (quantity < MAX_QUANTITY) setQuantity(quantity + 1);
          }}
          disabled={quantity >= MAX_QUANTITY}
          className="text-primary"
          variant="secondary"
        >
          <Plus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
      </div>
      <Button
        type="button"
        onClick={() => {
          const { lines } = useCartStore.getState();
          if (
            lines.length >= MAX_LINES &&
            !lines.some((line) => line.variantId === variantId)
          ) {
            toast.error(`Giỏ hàng chỉ chứa được ${MAX_LINES} món khác nhau.`);
            return;
          }
          add(variantId, quantity);
          toast.success(`Đã thêm ${name} vào giỏ.`);
        }}
      >
        Thêm vào giỏ
      </Button>
    </>
  );
}
