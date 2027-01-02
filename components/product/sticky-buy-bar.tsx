"use client";

import { useEffect, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import SalePrice from "@/components/flash-sale/sale-price";
import type { SaleOffer } from "@/lib/flash-sale";

/**
 * On a phone: the buy button again, at the bottom, while the main one is off the
 * screen. It is not rendered while hidden, so that nothing can focus or read it.
 * Over the footer it leaves, so that it covers none of it.
 */
export default function StickyBuyBar({
  target,
  name,
  price,
  offers,
  asOf,
  label,
  disabled,
  onAdd,
}: {
  /** The main buy button. */
  target: RefObject<HTMLElement | null>;
  name: string;
  price: number;
  offers?: SaleOffer[];
  asOf?: string;
  label: string;
  disabled: boolean;
  onAdd(): void;
}) {
  const [away, setAway] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const button = target.current;
    if (!button || !window.IntersectionObserver) return;
    // Under the sticky header a button is off the screen too.
    const header =
      parseInt(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--header-height",
        ),
        10,
      ) || 0;
    const main = new IntersectionObserver(
      ([entry]) => setAway(!entry.isIntersecting),
      { rootMargin: `-${header}px 0px 0px 0px` },
    );
    main.observe(button);
    const footer = document.querySelector("footer");
    const end = new IntersectionObserver(([entry]) =>
      setAtEnd(entry.isIntersecting),
    );
    if (footer) end.observe(footer);
    return () => {
      main.disconnect();
      end.disconnect();
    };
  }, [target]);

  if (!away || atEnd) return null;
  return (
    <div
      data-buy-bar
      className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t bg-background px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 motion-safe:animate-in motion-safe:slide-in-from-bottom md:hidden"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground">{name}</p>
        <SalePrice price={price} offers={offers} asOf={asOf} />
      </div>
      <Button
        type="button"
        size="lg"
        className="shrink-0 px-6"
        disabled={disabled}
        onClick={onAdd}
      >
        {label}
      </Button>
    </div>
  );
}
