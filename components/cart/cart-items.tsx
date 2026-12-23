"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCartStore } from "@/lib/client-store";
import { formatPrice } from "@/lib/format-price";
import { MAX_QUANTITY, type Quote, type QuoteLine } from "@/lib/pricing/quote";
import { useCartQuote } from "@/lib/use-cart-quote";
import { lineName } from "@/lib/variant-label";
import emptyBox from "@/public/empty-box.json";
import { Button } from "../ui/button";

// The library reads `document` on import, and the server has none. The space
// of the animation is kept while it loads.
const Lottie = dynamic(() => import("lottie-react"), {
  ssr: false,
  loading: () => <div className="h-64" />,
});

function lineErrorText({ error, maxQuantity }: QuoteLine) {
  if (error === "OUT_OF_STOCK") return "Hết hàng";
  if (error === "NOT_ENOUGH_STOCK") return `Chỉ còn ${maxQuantity}`;
  return null;
}

/** The cart from the browser, with names and prices from the server. */
export function CartLines({ quote }: { quote: Quote | null }) {
  const { lines, setQuantity, remove } = useCartStore();

  return (
    <ul className="w-full divide-y">
      {lines.map(({ variantId, quantity }) => {
        const line = quote?.lines.find((item) => item.variantId === variantId);
        // A quote has no title or image for a product that is not for sale.
        const gone = line?.error === "NOT_FOUND";
        let name = "Món trong giỏ";
        if (gone) name = "Sản phẩm không còn bán";
        else if (line) name = lineName(line);
        const max = line?.maxQuantity ?? MAX_QUANTITY;
        const error = line ? lineErrorText(line) : null;

        return (
          <li key={variantId} className="flex gap-3 py-3">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
              {line?.image && (
                <Image
                  src={line.image}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">{name}</p>
              {line && !gone && (
                <p className="text-sm tabular-nums text-muted-foreground">
                  {formatPrice(line.unitPrice)}
                </p>
              )}
              {error && (
                <p className="text-sm font-medium text-destructive">{error}</p>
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
                      className="min-w-8 text-center text-sm font-semibold tabular-nums"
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
                        if (quantity < max) {
                          setQuantity(variantId, quantity + 1);
                        }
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
                  className="ml-auto h-8 w-8"
                  aria-label={`Xóa ${name} khỏi giỏ`}
                  onClick={() => remove(variantId)}
                >
                  <Trash2 aria-hidden="true" size={16} />
                </Button>
              </div>
            </div>
          </li>
        );
      })}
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
      <div className="flex w-full flex-col items-center">
        <p className="text-center text-xl text-muted-foreground">
          Giỏ hàng đang trống
        </p>
        <div aria-hidden="true">
          <Lottie className="h-64" animationData={emptyBox} />
        </div>
      </div>
    );
  }

  const current = !loading && !failed;
  const canCheckout = current && quote?.canCheckout;

  return (
    <fieldset
      disabled={paying}
      className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-3"
    >
      {paying && (
        <p role="status" className="text-sm">
          Đang thanh toán, giỏ hàng tạm khóa.
        </p>
      )}
      <CartLines quote={quote} />
      {failed && <QuoteFailed retry={retry} />}
      <p
        aria-live="polite"
        className="flex justify-between gap-2 text-base font-semibold tabular-nums"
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
  );
}
