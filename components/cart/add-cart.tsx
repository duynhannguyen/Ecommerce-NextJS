"use client";

import { MAX_LINES, useCartStore } from "@/lib/client-store";
import { maxToAdd, stockView } from "@/lib/stock";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type AddCartProps = {
  variantId: number;
  name: string;
};

export default function AddCart({ variantId, name }: AddCartProps) {
  const add = useCartStore((state) => state.add);
  const inCart = useCartStore(
    (state) =>
      state.lines.find((line) => line.variantId === variantId)?.quantity ?? 0
  );
  const [chosen, setQuantity] = useState(1);
  // undefined: not known yet, or the request failed. The customer can still
  // buy, because checkout checks the stock again.
  const [stock, setStock] = useState<number | null>();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/stock?variants=${variantId}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => setStock(body?.stock?.[variantId]))
      .catch(() => {});
    return () => controller.abort();
  }, [variantId]);

  const view = stock === undefined ? null : stockView(stock);
  const max = maxToAdd(stock, inCart);
  const soldOut = view?.level === "out";
  const quantity = Math.max(1, Math.min(chosen, max));

  return (
    <>
      <p
        aria-live="polite"
        className={cn(
          "mt-4 min-h-5 text-sm font-medium",
          view?.level === "in" && "text-muted-foreground",
          view?.level === "low" && "text-primary",
          soldOut && "text-destructive"
        )}
      >
        {view?.label}
        {!soldOut && max === 0 && ` · Giỏ của bạn đã có ${inCart}`}
      </p>
      <div className="my-4 flex items-center justify-stretch gap-4">
        <Button
          type="button"
          aria-label="Giảm số lượng"
          onClick={() => {
            setQuantity(quantity - 1);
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
            setQuantity(quantity + 1);
          }}
          disabled={quantity >= max}
          className="text-primary"
          variant="secondary"
        >
          <Plus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
      </div>
      <Button
        type="button"
        disabled={max === 0}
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
        {soldOut ? "Hết hàng" : "Thêm vào giỏ"}
      </Button>
    </>
  );
}
