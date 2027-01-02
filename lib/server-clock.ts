"use client";

import { useRef, useSyncExternalStore } from "react";

/**
 * How far the server clock is ahead of the browser clock, in ms. The server
 * answered somewhere between the two reads: take the middle.
 */
export function estimateSkew(sentAt: number, receivedAt: number, serverAt: number) {
  return serverAt - (sentAt + receivedAt) / 2;
}

let skewMs = 0;
let measured: Promise<void> | null = null;
let snapshot: Date | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

/** Once for each page load. A failed read keeps the browser clock. */
function measureSkew(): Promise<void> {
  measured ??= (async () => {
    try {
      const sentAt = Date.now();
      const response = await fetch("/api/now", { cache: "no-store" });
      const receivedAt = Date.now();
      if (!response.ok) return;
      const { now } = (await response.json()) as { now?: string };
      const serverAt = now ? Date.parse(now) : NaN;
      if (Number.isFinite(serverAt)) {
        skewMs = estimateSkew(sentAt, receivedAt, serverAt);
      }
    } catch {
      // No network: the browser clock stays.
    }
  })();
  return measured;
}

function tick() {
  snapshot = new Date(Date.now() + skewMs);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    queueMicrotask(tick);
    timer = setInterval(tick, 1000);
    void measureSkew().then(tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearInterval(timer);
  };
}

/**
 * The time of the server, ticking each second. `initial` is what the server
 * HTML and the first browser render use, so that they match. It is the time
 * of the cached page, so a page can show a state that is over for a moment.
 */
export function useServerNow(initial: Date): Date {
  const first = useRef(initial);
  return useSyncExternalStore(
    subscribe,
    () => snapshot ?? first.current,
    () => first.current
  );
}
