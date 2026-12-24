import { create } from "zustand";
import { useCartStore } from "./client-store";
import type { CartLineInput } from "./pricing/quote";

export const UNDO_MS = 5000;

export type Removal = { id: number; name: string; line: CartLineInput };

/** The removed lines that can still come back. Not saved. */
export const useRemovals = create<{ list: Removal[] }>(() => ({ list: [] }));

// The order of the cart, with the removed lines still in their places.
let order: number[] = [];
const timers = new Map<number, ReturnType<typeof setTimeout>>();

const find = (id: number) =>
  useRemovals.getState().list.find((removal) => removal.id === id);

function forget(id: number) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  useRemovals.setState(({ list }) => ({
    list: list.filter((removal) => removal.id !== id),
  }));
}

function expire(id: number) {
  clearTimeout(timers.get(id));
  timers.set(
    id,
    setTimeout(() => forget(id), UNDO_MS),
  );
}

/** The new order: the cart, plus each removed line after its old neighbor. */
function remember(current: number[]) {
  const next = [...current];
  order.forEach((id, index) => {
    if (next.includes(id) || !find(id)) return;
    const before = order
      .slice(0, index)
      .reverse()
      .find((other) => next.includes(other));
    next.splice(before === undefined ? 0 : next.indexOf(before) + 1, 0, id);
  });
  order = next;
}

export function removeWithUndo(id: number, name: string) {
  const { lines, paying, remove } = useCartStore.getState();
  const line = lines.find((item) => item.variantId === id);
  // A payment runs for the cart as it is.
  if (!line || paying) return;
  remember(lines.map((item) => item.variantId));
  remove(id);
  useRemovals.setState(({ list }) => ({
    list: [...list.filter((item) => item.id !== id), { id, name, line }],
  }));
  expire(id);
}

/** False: there is nothing to put back, or the cart cannot take it now. */
export function undoRemove(id: number): boolean {
  const removal = find(id);
  const { lines, paying, restore } = useCartStore.getState();
  if (!removal || paying) return false;
  const place = order.indexOf(id);
  const index = lines.filter((line) => {
    const at = order.indexOf(line.variantId);
    return at >= 0 && at < place;
  }).length;
  restore(removal.line, index);
  // A full cart takes no line back: the notice stays.
  if (useCartStore.getState().lines === lines) return false;
  forget(id);
  return true;
}

/** The focus or the pointer is on the notice: it must not leave. */
export function holdUndo(id: number) {
  clearTimeout(timers.get(id));
}

export function releaseUndo(id: number) {
  if (find(id)) expire(id);
}

// After a payment, the removed lines belong to a cart that is gone.
useCartStore.subscribe((state, previous) => {
  if (state.resets === previous.resets) return;
  useRemovals.getState().list.forEach(({ id }) => forget(id));
});
