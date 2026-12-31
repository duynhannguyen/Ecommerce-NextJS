import type { BoughtThing } from "./me";

/** A thing as others see it: no id and nothing else of the order. */
export type ShownThing = Omit<BoughtThing, "productId">;
export type ShownThings = { books: ShownThing[]; things: ShownThing[] };

export const SHELF_PLACES = 24;
export const DESK_PLACES = 6;

/** The newest things that the customer wants to show, for shelf and desk. */
export function shownThings(
  bought: BoughtThing[],
  hidden: number[],
): ShownThings {
  const shown = bought
    .filter(({ productId }) => !hidden.includes(productId))
    .map(({ title, image, kind }): ShownThing => ({ title, image, kind }));
  return {
    books: shown.filter(({ kind }) => kind !== "thing").slice(0, SHELF_PLACES),
    things: shown.filter(({ kind }) => kind === "thing").slice(0, DESK_PLACES),
  };
}
