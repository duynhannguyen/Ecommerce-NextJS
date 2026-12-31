"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import type { VariantView } from "@/server/catalog/types";

/**
 * Reports `?variant=`. It renders nothing, so that its Suspense boundary
 * leaves the whole product in the server HTML.
 */
export function VariantFromUrl({
  onChange,
}: {
  onChange(raw: string | null): void;
}) {
  const raw = useSearchParams().get("variant");
  useEffect(() => onChange(raw), [raw, onChange]);
  return null;
}

export default function VariantPicker({
  variants,
  selected,
  onSelect,
}: {
  variants: VariantView[];
  selected: VariantView;
  /** Without it, the choice goes into `?variant=` of the page. */
  onSelect?(id: number): void;
}) {
  const select = (id: number) => {
    if (onSelect) return onSelect(id);
    const url = new URL(window.location.href);
    url.searchParams.set("variant", String(id));
    // Next.js reads the new URL. replaceState adds no history entry.
    window.history.replaceState(null, "", url);
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">
        Phân loại: {selected.label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => (
          <label
            key={variant.id}
            className={cn(
              "relative flex max-w-full cursor-pointer items-center gap-2 rounded-md border-2 p-1 pr-3 text-sm focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
              variant.id === selected.id ? "border-primary" : "border-border",
            )}
          >
            <input
              type="radio"
              name="variant"
              className="sr-only"
              checked={variant.id === selected.id}
              onChange={() => select(variant.id)}
            />
            <span
              className="relative h-10 w-10 shrink-0 overflow-hidden rounded"
              style={{ background: variant.color }}
            >
              {variant.images[0] && (
                <Image
                  src={variant.images[0].url}
                  alt=""
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              )}
            </span>
            <span className="min-w-0 break-words">{variant.label}</span>
            {variant.id === selected.id && (
              <Check aria-hidden="true" size={16} className="shrink-0" />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
