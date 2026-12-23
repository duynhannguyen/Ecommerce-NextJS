import type { VariantView } from "@/server/catalog/types";
import { parseId } from "./parse-id";

/**
 * The variant of `?phan-loai=`. A wrong or missing value: the first variant that
 * can be sold, else the first one.
 */
export function pickVariant(
  variants: VariantView[],
  raw: string | null,
): VariantView {
  const id = raw === null ? null : parseId(raw);
  return (
    variants.find((variant) => variant.id === id) ??
    variants.find(({ stock }) => stock === null || stock > 0) ??
    variants[0]
  );
}
