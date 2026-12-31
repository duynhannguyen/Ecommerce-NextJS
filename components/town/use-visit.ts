import { useEffect, useRef } from "react";
import { cartCount, useCartStore } from "@/lib/client-store";
import { createVisitClock, MAX_ADDED } from "@/lib/town/visit";

const EVERY_MS = 60_000;

/** Tells the shop how long the visitor stays. A failure stays silent. */
export function useVisit() {
  const visit = useRef<{ id: string; clock: ReturnType<typeof createVisitClock>; added: number }>();

  useEffect(() => {
    // Only in a secure context, as on the real site and on localhost.
    if (!crypto.randomUUID) return;
    const stay = (visit.current ??= {
      id: crypto.randomUUID(),
      clock: createVisitClock(),
      added: 0,
    });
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
      clock.hide(Date.now());
      send();
    };
  }, []);
}
