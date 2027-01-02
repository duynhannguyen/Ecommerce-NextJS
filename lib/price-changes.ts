import type { Quote } from "./pricing/quote";

/** A line whose price moved between two quotes of the same cart. */
export type PriceChange = {
  variantId: number;
  title: string;
  from: number;
  to: number;
};

/**
 * The lines that cost another price in `next`. A line that `prev` does not
 * have is new, not changed. A line that cannot be bought has no price.
 */
export function diffPrices(prev: Quote | null, next: Quote): PriceChange[] {
  if (!prev) return [];
  const before = new Map(
    prev.lines
      .filter((line) => line.error !== "NOT_FOUND")
      .map((line) => [line.variantId, line])
  );
  const changes: PriceChange[] = [];
  for (const line of next.lines) {
    if (line.error === "NOT_FOUND") continue;
    const old = before.get(line.variantId);
    if (old && old.unitPrice !== line.unitPrice) {
      changes.push({
        variantId: line.variantId,
        title: line.title,
        from: old.unitPrice,
        to: line.unitPrice,
      });
    }
  }
  return changes;
}

/**
 * Adds new changes to those the customer has not seen yet. The first price
 * stays as `from`, so a price that goes back to it leaves no notice.
 */
export function mergeChanges(
  seen: PriceChange[],
  found: PriceChange[]
): PriceChange[] {
  const merged = new Map(seen.map((change) => [change.variantId, change]));
  for (const change of found) {
    const first = merged.get(change.variantId);
    merged.set(change.variantId, {
      ...change,
      from: first ? first.from : change.from,
    });
  }
  return Array.from(merged.values()).filter((change) => change.from !== change.to);
}
