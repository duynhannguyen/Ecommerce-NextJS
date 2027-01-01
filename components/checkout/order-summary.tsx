"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import type { Quote } from "@/lib/pricing/quote";
import type { RewardCode } from "@/lib/town/rewards";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";
import { CartLines, FixCartButton, QuoteFailed } from "../cart/cart-items";
import UndoNotices from "../cart/undo-notices";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

type OrderSummaryProps = {
  quote: Quote | null;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  coupon: string;
  codes: RewardCode[];
  onCoupon: (code: string) => void;
};

export default function OrderSummary({
  quote,
  loading,
  failed,
  retry,
  coupon,
  codes,
  onCoupon,
}: OrderSummaryProps) {
  const [draft, setDraft] = useState("");
  const current = !loading && !failed && quote !== null;
  const price = (value: number | undefined) =>
    current ? formatPrice(value!) : "Đang tính…";
  // On a phone the summary is folded, so that the form comes first.
  const [open, setOpen] = useState(false);
  // Something is wrong with the order: the customer must see what, and the
  // button that tries again.
  const blocked =
    failed || (current && (!quote.canCheckout || !!quote.couponError));
  useEffect(() => {
    if (blocked) setOpen(true);
  }, [blocked]);

  return (
    <section aria-labelledby="summary-title" className="min-w-0 space-y-4">
      <h2 id="summary-title" className="text-lg font-bold">
        <span className="max-lg:hidden">Đơn hàng</span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="summary-body"
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center gap-2 rounded-tile bg-muted px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          Đơn hàng
          <ChevronDown
            aria-hidden="true"
            size={18}
            className={cn("shrink-0", open && "rotate-180")}
          />
          <span className="ml-auto tabular-nums">{price(quote?.total)}</span>
        </button>
      </h2>
      <div
        id="summary-body"
        className={cn("space-y-4", !open && "max-lg:hidden")}
      >
        <CartLines quote={quote} />
        <UndoNotices />
        {current && <FixCartButton quote={quote} />}

        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onCoupon(draft.trim());
          }}
          className="space-y-2"
        >
          <Label htmlFor="coupon">Mã giảm giá</Label>
          <div className="flex gap-2">
            <Input
              id="coupon"
              value={draft}
              maxLength={50}
              autoComplete="off"
              aria-describedby="coupon-status"
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button type="submit" variant="secondary">
              Áp dụng
            </Button>
          </div>
          <div id="coupon-status" role="status" className="text-sm">
            {current && coupon && quote.couponError && (
              <p className="text-destructive">{quote.couponError}</p>
            )}
            {current && quote.coupon && <p>Đã áp dụng mã {quote.coupon.code}</p>}
          </div>
          {codes.some(({ code }) => code !== coupon) && (
            <ul aria-label="Mã của bạn" className="space-y-2">
              {codes
                .filter(({ code }) => code !== coupon)
                .map(({ code, amount, minOrder }) => (
                  <li
                    key={code}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-tile bg-secondary px-3 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      Quà của bạn: giảm {formatPrice(amount)} cho đơn từ{" "}
                      {formatPrice(minOrder)}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Dùng mã ${code}`}
                      onClick={() => {
                        setDraft(code);
                        onCoupon(code);
                      }}
                    >
                      Dùng mã
                    </Button>
                  </li>
                ))}
            </ul>
          )}
          {coupon && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={() => {
                setDraft("");
                onCoupon("");
              }}
            >
              Bỏ mã
            </Button>
          )}
        </form>

        {failed && <QuoteFailed retry={retry} />}
        <dl aria-live="polite" className="space-y-1 text-sm tabular-nums">
          <div className="flex justify-between gap-2">
            <dt>Tạm tính</dt>
            <dd>{price(quote?.subtotal)}</dd>
          </div>
          {current && quote.discount > 0 && (
            <div className="flex justify-between gap-2">
              <dt>Giảm giá</dt>
              <dd>-{formatPrice(quote.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2 font-display text-xl font-bold">
            <dt>Tổng</dt>
            <dd>{price(quote?.total)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
