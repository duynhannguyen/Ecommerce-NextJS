"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCartQuote } from "@/server/actions/get-cart-quote";
import { useCartStore, type CachedQuote } from "./client-store";
import type { CartLineInput, Quote } from "./pricing/quote";

/** How long a cached quote stays fresh when reopening the cart drawer. */
export const QUOTE_CACHE_TTL_MS = 30_000;
/** Delay before refetching while the customer rapidly edits quantity or coupon. */
export const QUOTE_DEBOUNCE_MS = 250;

/** The longest delay that setTimeout takes. */
const MAX_TIMER_MS = 2 ** 31 - 1;

export type UseCartQuoteOptions = {
  /** Skip the in-memory cache TTL and always fetch from the server. */
  fresh?: boolean;
};

type FetchState = {
  /** The request key that last finished (or matched fresh cache). */
  key: string;
  failed: boolean;
  /** The attempt counter this state answers. */
  attempt: number;
};

const NO_FETCH_STATE: FetchState = { key: "", failed: false, attempt: -1 };

function isCacheFresh(
  cached: CachedQuote | null,
  key: string,
  fresh: boolean,
  now = Date.now(),
): boolean {
  return (
    !fresh &&
    cached !== null &&
    cached.key === key &&
    now - cached.fetchedAt < QUOTE_CACHE_TTL_MS
  );
}

/**
 * The server's prices for the cart. Reuses the last quote from Zustand memory
 * so reopening the cart avoids flicker and skips refetching within
 * QUOTE_CACHE_TTL_MS. Pass `{ fresh: true }` on checkout to always revalidate.
 * While `loading` or `failed`, `quote` can be stale, so nobody must pay on it.
 */
export function useCartQuote(
  couponCode?: string,
  options?: UseCartQuoteOptions,
) {
  const fresh = options?.fresh ?? false;
  const lines = useCartStore((state) => state.lines);
  const quoteCache = useCartStore((state) => state.quoteCache);
  const setQuoteCache = useCartStore((state) => state.setQuoteCache);
  const key = JSON.stringify({ lines, couponCode: couponCode || undefined });
  const [fetchState, setFetchState] = useState(NO_FETCH_STATE);
  const [attempt, setAttempt] = useState(0);
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const request = JSON.parse(key) as {
      lines: CartLineInput[];
      couponCode?: string;
    };
    if (request.lines.length === 0) {
      prevKeyRef.current = null;
      setFetchState(NO_FETCH_STATE);
      return;
    }

    const cached = useCartStore.getState().quoteCache;
    if (isCacheFresh(cached, key, fresh)) {
      prevKeyRef.current = key;
      setFetchState({ key, failed: false, attempt });
      return;
    }

    // Only debounce when the cart or coupon changes while already mounted;
    // opening the cart, entering checkout, or retrying should fetch right away.
    const delay =
      prevKeyRef.current !== null && prevKeyRef.current !== key
        ? QUOTE_DEBOUNCE_MS
        : 0;
    prevKeyRef.current = key;

    let outdated = false;
    const run = async () => {
      let quote: Quote | undefined;
      try {
        quote = (await getCartQuote(request))?.data?.success;
      } catch {
        // No network: the same as an answer without a quote.
      }
      // A newer request is on its way.
      if (outdated) return;
      if (quote) {
        setQuoteCache({ key, quote, fetchedAt: Date.now() });
        setFetchState({ key, failed: false, attempt });
      } else {
        setFetchState({ key, failed: true, attempt });
      }
    };

    const timer =
      delay > 0 ? setTimeout(() => void run(), delay) : undefined;
    if (delay === 0) void run();

    return () => {
      outdated = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [key, attempt, fresh, setQuoteCache]);

  // Prices and stock can change while the tab is in the background.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (useCartStore.getState().lines.length === 0) return;
      const cached = useCartStore.getState().quoteCache;
      if (!isCacheFresh(cached, key, fresh)) {
        setAttempt((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [key, fresh]);

  const retry = useCallback(() => {
    const cached = useCartStore.getState().quoteCache;
    if (cached?.key === key) {
      setQuoteCache({ ...cached, fetchedAt: 0 });
    }
    setFetchState(NO_FETCH_STATE);
    setAttempt((n) => n + 1);
  }, [key, setQuoteCache]);

  // A flash sale in the cart ends at a set time: the price must follow it.
  const saleEnd = quoteCache?.quote.lines.reduce<number>(
    (first, line) =>
      line.sale ? Math.min(first, Date.parse(line.sale.endsAt)) : first,
    Infinity
  );
  useEffect(() => {
    if (saleEnd === undefined || !Number.isFinite(saleEnd)) return;
    const wait = saleEnd - Date.now() + 1000;
    // A sale that is over for this clock but not for the server: no loop.
    if (wait <= 0 || wait > MAX_TIMER_MS) return;
    const timer = setTimeout(() => {
      const cached = useCartStore.getState().quoteCache;
      if (cached) setQuoteCache({ ...cached, fetchedAt: 0 });
      setAttempt((n) => n + 1);
    }, Math.max(wait, 1500));
    return () => clearTimeout(timer);
  }, [saleEnd, setQuoteCache]);

  const empty = lines.length === 0;
  const settled = fetchState.key === key && fetchState.attempt === attempt;
  const cacheFresh = isCacheFresh(quoteCache, key, fresh);
  return {
    quote: empty ? null : (quoteCache?.quote ?? null),
    loading: !empty && !settled && !cacheFresh,
    failed: !empty && settled && fetchState.failed,
    retry,
  };
}
