"use client";

import Link from "next/link";
import Lottie from "@/components/motion/lottie";
import { useCartStore } from "@/lib/client-store";
import { formatPrice } from "@/lib/format-price";
import type { Quote } from "@/lib/pricing/quote";
import { useCartQuote } from "@/lib/use-cart-quote";
import emptyBox from "@/public/empty-box.json";
import { Button } from "../ui/button";
import CartLine from "./cart-line";
import UndoNotices from "./undo-notices";

/** The cart from the browser, with names and prices from the server. */
export function CartLines({ quote }: { quote: Quote | null }) {
  const lines = useCartStore((state) => state.lines);

  return (
    <ul className="w-full divide-y">
      {lines.map(({ variantId, quantity }) => (
        <CartLine
          key={variantId}
          variantId={variantId}
          quantity={quantity}
          line={quote?.lines.find((item) => item.variantId === variantId)}
        />
      ))}
    </ul>
  );
}

export function QuoteFailed({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-center gap-3">
      <p className="text-sm text-destructive">Chưa tải được giá</p>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        Thử lại
      </Button>
    </div>
  );
}

/** Lowers quantities to what is left and removes what cannot be bought. */
export function FixCartButton({ quote }: { quote: Quote }) {
  const setQuantity = useCartStore((state) => state.setQuantity);
  const broken = quote.lines.filter((line) => line.error);
  if (broken.length === 0) return null;

  return (
    <Button
      type="button"
      variant="secondary"
      className="w-full"
      onClick={() =>
        broken.forEach((line) =>
          setQuantity(line.variantId, line.maxQuantity)
        )
      }
    >
      Cập nhật giỏ
    </Button>
  );
}

export default function CartItems() {
  const lines = useCartStore((state) => state.lines);
  const setCartOpen = useCartStore((state) => state.setCartOpen);
  const paying = useCartStore((state) => state.paying);
  const { quote, loading, failed, retry } = useCartQuote();

  if (lines.length === 0) {
    return (
      <div className="flex min-h-0 w-full flex-col items-center gap-3 overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <p className="text-center font-display text-xl font-bold">
          Giỏ hàng đang trống
        </p>
        <Lottie data={emptyBox} className="h-48 w-full shrink-0" />
        <Button asChild>
          <Link href="/danh-muc/sach" onClick={() => setCartOpen(false)}>
            Xem sách mới
          </Link>
        </Button>
        <UndoNotices />
      </div>
    );
  }

  const current = !loading && !failed;
  const canCheckout = current && quote?.canCheckout;

  return (
    // Not one fieldset around all: a fieldset does not shrink its children.
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Only the lines scroll: the title and the total stay on the screen. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
        {paying && (
          <p role="status" className="text-sm">
            Đang thanh toán, giỏ hàng tạm khóa.
          </p>
        )}
        <fieldset disabled={paying} className="min-w-0">
          <CartLines quote={quote} />
        </fieldset>
      </div>
      <fieldset
        disabled={paying}
        className="flex min-w-0 shrink-0 flex-col gap-3 border-t px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-1"
      >
        <UndoNotices />
        {failed && <QuoteFailed retry={retry} />}
        <p
          aria-live="polite"
          className="flex justify-between gap-2 font-display text-xl font-bold tabular-nums"
        >
          <span>Tổng</span>
          <span>
            {current && quote ? formatPrice(quote.total) : "Đang tính…"}
          </span>
        </p>
        {current && quote?.blockReason && (
          <p className="text-sm text-destructive">{quote.blockReason}</p>
        )}
        {current && quote && <FixCartButton quote={quote} />}
        {canCheckout ? (
          <Button asChild className="w-full">
            <Link href="/thanh-toan" onClick={() => setCartOpen(false)}>
              Thanh toán
            </Link>
          </Button>
        ) : (
          <Button type="button" className="w-full" disabled>
            Thanh toán
          </Button>
        )}
      </fieldset>
    </div>
  );
}
