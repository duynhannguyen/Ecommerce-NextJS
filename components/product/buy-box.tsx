"use client";

import { Clipboard, ClipboardCheck, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_LINES, useCartStore } from "@/lib/client-store";
import { openCoupons } from "@/lib/coupon-list";
import { maxToAdd, stockView } from "@/lib/stock";
import { cn } from "@/lib/utils";

/** The most variants that one /api/stock request accepts. */
const MAX_STOCK_IDS = 50;

type BuyBoxProps = {
  variantId: number;
  /** All variants of the product: one request gets all their stock. */
  variantIds: number[];
  /** The stock when the page was built. */
  initialStock: number | null;
  name: string;
  coupons: { code: string; label: string; expiresAt: string | null }[];
};

export default function BuyBox({
  variantId,
  variantIds,
  initialStock,
  name,
  coupons,
}: BuyBoxProps) {
  const add = useCartStore((state) => state.add);
  const inCart = useCartStore(
    (state) =>
      state.lines.find((line) => line.variantId === variantId)?.quantity ?? 0,
  );
  const [choice, setChoice] = useState({ variantId, quantity: 1 });
  // The live stock. Empty: not known yet, or the request failed.
  const [stocks, setStocks] = useState<Record<string, number | null>>({});
  const ids = variantIds.slice(0, MAX_STOCK_IDS).join(",");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/stock?variants=${ids}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      // A failed request keeps the last known stock.
      .then((body) => body?.stock && setStocks(body.stock))
      .catch(() => {});
    return () => controller.abort();
    // A new variant reads again: the stock can be old by now.
  }, [ids, variantId]);

  // The server HTML states the availability, as its JSON-LD does.
  const view = stockView(
    variantId in stocks ? stocks[variantId] : initialStock,
  );
  // Only the live stock limits the quantity: the cart is not known on the
  // server, and checkout checks the stock again.
  const max = maxToAdd(stocks[variantId], inCart);
  const soldOut = view.level === "out";
  const chosen = choice.variantId === variantId ? choice.quantity : 1;
  const quantity = Math.max(1, Math.min(chosen, max));
  const setQuantity = (next: number) =>
    setChoice({ variantId, quantity: next });

  return (
    <div>
      <Coupons coupons={coupons} />
      <p
        aria-live="polite"
        className={cn(
          "mt-4 min-h-5 text-sm font-medium",
          view.level === "in" && "text-muted-foreground",
          view.level === "low" && "text-primary",
          soldOut && "text-destructive",
        )}
      >
        {view.label}
        {!soldOut && max === 0 && ` · Giỏ của bạn đã có ${inCart}`}
      </p>
      <div className="my-4 flex items-center justify-stretch gap-4">
        <Button
          type="button"
          aria-label="Giảm số lượng"
          onClick={() => setQuantity(quantity - 1)}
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
          onClick={() => setQuantity(quantity + 1)}
          disabled={soldOut || quantity >= max}
          className="text-primary"
          variant="secondary"
        >
          <Plus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
      </div>
      <Button
        type="button"
        className="w-full"
        disabled={soldOut || max === 0}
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
    </div>
  );
}

function Coupons({ coupons }: { coupons: BuyBoxProps["coupons"] }) {
  const [copied, setCopied] = useState("");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const open = openCoupons(coupons, now);

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      toast.error("Không sao chép được. Bạn tự nhập mã nhé.");
      return;
    }
    setCopied(code);
    setTimeout(() => setCopied(""), 3000);
  };

  if (open.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Mã giảm giá</p>
      <ul className="flex flex-wrap gap-2">
        {open.map(({ code, label }) => (
          <li key={code} className="max-w-full">
            <button
              type="button"
              aria-label={`Sao chép mã ${code}`}
              onClick={() => copy(code)}
              className="flex max-w-full items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate font-semibold">{code}</span>
              <span className="text-muted-foreground">{label}</span>
              {copied === code ? (
                <ClipboardCheck aria-hidden="true" size={14} />
              ) : (
                <Clipboard aria-hidden="true" size={14} />
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
