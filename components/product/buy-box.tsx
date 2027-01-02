"use client";

import { Clipboard, ClipboardCheck, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cartIsFull, MAX_LINES, useCartStore } from "@/lib/client-store";
import { openCoupons } from "@/lib/coupon-list";
import type { SaleOffer } from "@/lib/flash-sale";
import { flyToCart } from "@/lib/motion/fly-to-cart";
import { MAX_QUANTITY } from "@/lib/pricing/quote";
import { maxToAdd, stockView } from "@/lib/stock";
import { cn } from "@/lib/utils";
import StickyBuyBar from "./sticky-buy-bar";

/** The most variants that one /api/stock request accepts. */
const MAX_STOCK_IDS = 50;

type BuyBoxProps = {
  variantId: number;
  /** All variants of the product: one request gets all their stock. */
  variantIds: number[];
  /** The stock when the page was built. */
  initialStock: number | null;
  name: string;
  price: number;
  offers?: SaleOffer[];
  asOf?: string;
  /** The picture that flies into the cart. */
  picture?: RefObject<HTMLElement | null>;
  coupons: { code: string; label: string; expiresAt: string | null }[];
  /** The second buy button of a phone. Not in a dialog, which has no scroll. */
  sticky?: boolean;
};

export default function BuyBox({
  variantId,
  variantIds,
  initialStock,
  name,
  price,
  offers,
  asOf,
  picture,
  coupons,
  sticky = true,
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

  const button = useRef<HTMLButtonElement>(null);
  // The live stock, and until it arrives the stock of the page. The server
  // HTML states the availability, as its JSON-LD does.
  const stock = variantId in stocks ? stocks[variantId] : initialStock;
  const view = stockView(stock);
  // Never more than the stock, and never more than one line can hold.
  const room = (have: number) =>
    Math.max(0, Math.min(maxToAdd(stock, have), MAX_QUANTITY - have));
  const max = room(inCart);
  const soldOut = view.level === "out";
  const chosen = choice.variantId === variantId ? choice.quantity : 1;
  const quantity = Math.max(1, Math.min(chosen, max));
  const setQuantity = (next: number) =>
    setChoice({ variantId, quantity: next });
  const label = soldOut ? "Hết hàng" : "Thêm vào giỏ";
  const blocked = soldOut || max === 0;

  const addToCart = () => {
    const { lines } = useCartStore.getState();
    if (cartIsFull(lines, variantId)) {
      toast.error(`Giỏ hàng chỉ chứa được ${MAX_LINES} món khác nhau.`);
      return;
    }
    // As it is now: a second click can come before the next render.
    const have =
      lines.find((line) => line.variantId === variantId)?.quantity ?? 0;
    const adding = Math.min(quantity, room(have));
    if (adding <= 0) return;
    add(variantId, adding);
    toast.success(`Đã thêm ${name} vào giỏ.`);
    if (picture?.current) void flyToCart(picture.current);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full bg-muted p-1">
          <Button
            type="button"
            aria-label="Giảm số lượng"
            onClick={() => setQuantity(quantity - 1)}
            disabled={quantity <= 1}
            variant="ghost"
            size="icon"
          >
            <Minus aria-hidden="true" size={18} strokeWidth={3} />
          </Button>
          <span
            aria-live="polite"
            className="min-w-10 text-center font-display text-xl font-bold tabular-nums"
          >
            <span className="sr-only">Số lượng: </span>
            {quantity}
          </span>
          <Button
            type="button"
            aria-label="Tăng số lượng"
            onClick={() => setQuantity(quantity + 1)}
            disabled={soldOut || quantity >= max}
            variant="ghost"
            size="icon"
          >
            <Plus aria-hidden="true" size={18} strokeWidth={3} />
          </Button>
        </div>
        <Button
          ref={button}
          type="button"
          size="lg"
          className="min-w-48 flex-1"
          disabled={blocked}
          onClick={addToCart}
        >
          {label}
        </Button>
      </div>
      <p
        aria-live="polite"
        className={cn(
          "min-h-5 text-sm font-medium",
          view.level === "in" && "text-muted-foreground",
          view.level === "low" && "text-warning",
          soldOut && "text-destructive",
        )}
      >
        {view.label}
        {!soldOut && max === 0 && ` · Giỏ của bạn đã có ${inCart}`}
      </p>
      <Coupons coupons={coupons} />
      {sticky && (
        <StickyBuyBar
          target={button}
          name={name}
          price={price}
          offers={offers}
          asOf={asOf}
          label={label}
          disabled={blocked}
          onAdd={addToCart}
        />
      )}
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
              // The name starts with the text on the button.
              aria-label={`${code} ${label}, sao chép mã`}
              onClick={() => copy(code)}
              className="flex min-h-11 max-w-full items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
