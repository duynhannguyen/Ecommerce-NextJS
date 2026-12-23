"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { stockView } from "@/lib/stock";
import type { VariantView } from "@/server/catalog/types";

type Swatch = Pick<VariantView, "id" | "label" | "color" | "stock">;

/** One dot for each variant; five fit on one row of a card at 320px. Arrow keys move between them. */
export default function Swatches({
  label,
  variants,
  value,
  onChange,
  max = 5,
  moreHref,
}: {
  /** The name of the group for a screen reader. */
  label: string;
  variants: Swatch[];
  value: number;
  onChange(id: number): void;
  max?: number;
  /** Where "+N" goes: the page that shows every variant. */
  moreHref: string;
}) {
  const name = useId();
  const shown = variants.slice(0, max);
  // The variant of the first render always has its dot, also after another
  // choice: a dot must not change under the pointer.
  const [firstValue] = useState(value);
  const first = variants.find(({ id }) => id === firstValue);
  if (first && !shown.includes(first)) shown[shown.length - 1] = first;
  const rest = variants.length - shown.length;

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-wrap items-center"
    >
      {shown.map((variant) => {
        const soldOut = stockView(variant.stock).level === "out";
        return (
          <label key={variant.id} className="relative h-7 w-[27px] cursor-pointer">
            <input
              type="radio"
              name={name}
              aria-label={
                soldOut ? `${variant.label}, hết hàng` : variant.label
              }
              checked={variant.id === value}
              onChange={() => onChange(variant.id)}
              className="peer absolute inset-0 cursor-pointer opacity-0"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-[3.5px] top-1 h-5 w-5 rounded-full border border-foreground/40 peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-background forced-colors:peer-checked:border-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring"
              style={{ background: variant.color }}
            />
            {soldOut && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-[13px] h-0.5 w-6 -rotate-45 bg-white ring-1 ring-ink"
              />
            )}
          </label>
        );
      })}
      {rest > 0 && (
        <Link
          href={moreHref}
          aria-label={`Xem thêm ${rest} phân loại`}
          className="flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-xs font-semibold text-muted-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          +{rest}
        </Link>
      )}
    </div>
  );
}
