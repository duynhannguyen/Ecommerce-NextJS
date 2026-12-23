"use client";

import Link from "next/link";
import { useId } from "react";
import type { VariantView } from "@/server/catalog/types";

type Swatch = Pick<VariantView, "id" | "label" | "color" | "stock">;

/** One dot for each variant. Arrow keys move between them. */
export default function Swatches({
  variants,
  value,
  onChange,
  max = 5,
  moreHref,
}: {
  variants: Swatch[];
  value: number;
  onChange(id: number): void;
  max?: number;
  /** Where "+N" goes: the page that shows every variant. */
  moreHref: string;
}) {
  const name = useId();
  const shown = variants.slice(0, max);
  // The chosen variant always has its dot.
  const chosen = variants.find(({ id }) => id === value);
  if (chosen && !shown.includes(chosen)) shown[shown.length - 1] = chosen;
  const rest = variants.length - shown.length;

  return (
    <div
      role="radiogroup"
      aria-label="Phân loại"
      className="flex flex-wrap items-center gap-0.5"
    >
      {shown.map((variant) => {
        const soldOut = variant.stock !== null && variant.stock <= 0;
        return (
          <label key={variant.id} className="relative h-7 w-7 cursor-pointer">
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
              className="pointer-events-none absolute inset-1 rounded-full border border-foreground/40 peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-background peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring"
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
