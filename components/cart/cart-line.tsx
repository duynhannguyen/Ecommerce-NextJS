"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { useCartStore } from "@/lib/client-store";
import { formatPrice } from "@/lib/format-price";
import { MAX_QUANTITY, type QuoteLine } from "@/lib/pricing/quote";
import { removeWithUndo } from "@/lib/undo-remove";
import { lineName } from "@/lib/variant-label";
import { Button } from "../ui/button";

const COLLAPSE = 300;

function lineErrorText({ error, maxQuantity }: QuoteLine) {
  if (error === "OUT_OF_STOCK") return "Hết hàng";
  if (error === "NOT_ENOUGH_STOCK") return `Chỉ còn ${maxQuantity}`;
  if (error === "NOT_ENOUGH_SLOTS") {
    return maxQuantity > 0
      ? `Chỉ còn ${maxQuantity} suất giá sale`
      : "Đã hết suất giá sale";
  }
  return null;
}

/** The remove button of the nearest row that stays. */
function neighborButton(row: HTMLElement) {
  for (const side of ["nextElementSibling", "previousElementSibling"] as const) {
    for (let other = row[side]; other; other = other[side]) {
      const button = other.querySelector<HTMLElement>("[data-remove]");
      if (button && !other.hasAttribute("data-leaving")) return button;
    }
  }
  return null;
}

export default function CartLine({
  variantId,
  quantity,
  line,
}: {
  variantId: number;
  quantity: number;
  /** Undefined until the price arrives. */
  line: QuoteLine | undefined;
}) {
  const setQuantity = useCartStore((state) => state.setQuantity);
  const change = useCartStore((state) =>
    state.priceChanges.find((item) => item.variantId === variantId)
  );
  const dismissPriceChanges = useCartStore(
    (state) => state.dismissPriceChanges
  );
  const row = useRef<HTMLLIElement>(null);
  // A quote has no title or image for a product that is not for sale.
  const gone = line?.error === "NOT_FOUND";
  let name = "Món trong giỏ";
  if (gone) name = "Sản phẩm không còn bán";
  else if (line) name = lineName(line);
  const max = line?.maxQuantity ?? MAX_QUANTITY;
  const error = line ? lineErrorText(line) : null;

  const leave = async () => {
    const item = row.current!;
    if (item.hasAttribute("data-leaving")) return;
    item.setAttribute("data-leaving", "");
    const next = neighborButton(item);
    next?.focus();
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let collapse: Animation | undefined;
    if (!reduced && item.animate) {
      item.style.overflow = "hidden";
      // The one motion that changes the layout: the rows below move up.
      collapse = item.animate(
        [
          { height: `${item.offsetHeight}px`, opacity: 1 },
          { height: "0px", opacity: 0, paddingTop: 0, paddingBottom: 0 },
        ],
        { duration: COLLAPSE, easing: "ease-out", fill: "forwards" },
      );
      await Promise.race([
        collapse.finished.catch(() => {}),
        // An animation that never finishes must not keep the line.
        new Promise((resolve) => setTimeout(resolve, COLLAPSE * 2)),
      ]);
    }
    removeWithUndo(variantId, name);
    // The line stays when a payment started in the meantime.
    collapse?.cancel();
    item.removeAttribute("data-leaving");
    // The last row: the way back is the next control.
    if (!next) {
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(`[data-undo="${variantId}"]`)
          ?.focus(),
      );
    }
  };

  return (
    <li ref={row} data-line={variantId} className="flex gap-3 py-3">
      <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-cover bg-muted">
        {line?.image && (
          <Image
            src={line.image}
            alt=""
            fill
            sizes="64px"
            className="object-contain"
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-3 text-sm font-semibold [overflow-wrap:anywhere]">
          {name}
        </p>
        {line && !gone && (
          <p className="font-display text-base font-bold tabular-nums">
            {formatPrice(line.unitPrice)}
          </p>
        )}
        {line && !gone && line.sale && (
          <p className="text-xs text-muted-foreground">
            Giá flash sale, giá gốc{" "}
            <s>
              <span className="sr-only">Giá gốc </span>
              {formatPrice(line.listPrice)}
            </s>
          </p>
        )}
        {error && (
          <p className="text-sm font-medium text-destructive">{error}</p>
        )}
        {change && !gone && (
          <div
            role="status"
            className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium"
          >
            <span>
              Giá vừa đổi từ {formatPrice(change.from)} thành{" "}
              {formatPrice(change.to)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => dismissPriceChanges(variantId)}
            >
              Đã hiểu
            </Button>
          </div>
        )}
        <div className="mt-1 flex items-center gap-1">
          {!gone && (
            <>
              {/* aria-disabled keeps the keyboard focus on the button. */}
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 aria-disabled:opacity-50"
                aria-label={`Giảm số lượng ${name}`}
                aria-disabled={quantity <= 1}
                onClick={() => {
                  if (quantity > 1) setQuantity(variantId, quantity - 1);
                }}
              >
                <Minus aria-hidden="true" size={14} />
              </Button>
              <span
                aria-live="polite"
                className="min-w-8 text-center font-display text-base font-bold tabular-nums"
              >
                <span className="sr-only">Số lượng: </span>
                {quantity}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 aria-disabled:opacity-50"
                aria-label={`Tăng số lượng ${name}`}
                aria-disabled={quantity >= max}
                onClick={() => {
                  if (quantity < max) setQuantity(variantId, quantity + 1);
                }}
              >
                <Plus aria-hidden="true" size={14} />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-remove
            className="ml-auto h-8 w-8"
            aria-label={`Xóa ${name} khỏi giỏ`}
            onClick={leave}
          >
            <Trash2 aria-hidden="true" size={16} />
          </Button>
        </div>
      </div>
    </li>
  );
}
