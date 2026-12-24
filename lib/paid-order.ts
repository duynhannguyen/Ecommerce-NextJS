// The order that this browser is paying. localStorage, because a bank app can
// return in a new tab.
const KEY = "checkout-order";

type Store = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;
const browserStore: Store = () => localStorage;

export function rememberOrder(orderId: number, store = browserStore) {
  try {
    store().setItem(KEY, String(orderId));
  } catch {
    // Blocked storage: the cart is just not cleared later.
  }
}

/** True once for the remembered order, so that only then the cart is cleared. */
export function takeOrder(orderId: number, store = browserStore): boolean {
  try {
    if (store().getItem(KEY) !== String(orderId)) return false;
    store().removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
