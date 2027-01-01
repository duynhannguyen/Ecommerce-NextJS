import { useEffect } from "react";
import { cartCount, useCartStore } from "@/lib/client-store";
import { createVisitClock, MAX_ADDED } from "@/lib/town/visit";

const EVERY_MS = 60_000;
/** Away for longer than this is a new stay. A look at a product page is not. */
const PAUSE_MS = 30 * 60_000;

type Stay = {
  id: string;
  clock: ReturnType<typeof createVisitClock>;
  added: number;
  leftAt: number;
};
/** Not in the component: the town goes away while a product page is open. */
let last: Stay | undefined;

function currentStay(): Stay {
  const now = Date.now();
  if (!last || now - last.leftAt > PAUSE_MS) {
    last = {
      id: crypto.randomUUID(),
      clock: createVisitClock(),
      added: 0,
      leftAt: now,
    };
  }
  return last;
}

/** Tells the shop how long the visitor stays. A failure stays silent. */
export function useVisit() {
  useEffect(() => {
    // Only in a secure context, as on the real site and on localhost.
    if (!crypto.randomUUID) return;
    const stay = currentStay();
    const { clock } = stay;

    const send = () => {
      const { id, added } = stay;
      const report = { id, seconds: clock.seconds(Date.now()), added };
      const body = new Blob([JSON.stringify(report)], {
        type: "application/json",
      });
      // Goes out even when the page closes.
      navigator.sendBeacon?.("/api/town/visit", body);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") clock.show(Date.now());
      else {
        clock.hide(Date.now());
        send();
      }
    };

    if (document.visibilityState === "visible") clock.show(Date.now());
    send();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") send();
    }, EVERY_MS);
    document.addEventListener("visibilitychange", onVisibility);
    const unsubscribe = useCartStore.subscribe((state, before) => {
      const more = cartCount(state) - cartCount(before);
      if (more > 0) stay.added = Math.min(MAX_ADDED, stay.added + more);
    });
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
      stay.leftAt = Date.now();
      clock.hide(Date.now());
      send();
    };
  }, []);
}
