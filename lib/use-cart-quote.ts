"use client";

import { useCallback, useEffect, useState } from "react";
import { getCartQuote } from "@/server/actions/get-cart-quote";
import { useCartStore } from "./client-store";
import type { CartLineInput, Quote } from "./pricing/quote";

type Result = {
  /** The request that this result answers. */
  key: string;
  /** The last quote that loaded, also while a newer one does not. */
  quote: Quote | null;
  failed: boolean;
};

const NO_RESULT: Result = { key: "", quote: null, failed: false };

/**
 * The server's prices for the cart. While `loading` or `failed`, `quote` can be
 * for an older cart or coupon, so nobody must pay on it.
 */
export function useCartQuote(couponCode?: string) {
  const lines = useCartStore((state) => state.lines);
  const key = JSON.stringify({ lines, couponCode: couponCode || undefined });
  const [result, setResult] = useState(NO_RESULT);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = JSON.parse(key) as {
      lines: CartLineInput[];
      couponCode?: string;
    };
    if (request.lines.length === 0) {
      setResult(NO_RESULT);
      return;
    }
    let outdated = false;
    const timer = setTimeout(async () => {
      let quote: Quote | undefined;
      try {
        quote = (await getCartQuote(request))?.data?.success;
      } catch {
        // No network: the same as an answer without a quote.
      }
      // A newer request is on its way.
      if (outdated) return;
      setResult((previous) =>
        quote
          ? { key, quote, failed: false }
          : { key, quote: previous.quote, failed: true }
      );
    }, 250);
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [key, attempt]);

  // Prices and stock can change while the tab is in the background.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") setAttempt((n) => n + 1);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  const retry = useCallback(() => {
    setResult((previous) => ({ ...previous, key: "", failed: false }));
    setAttempt((n) => n + 1);
  }, []);

  const empty = lines.length === 0;
  return {
    quote: empty ? null : result.quote,
    loading: !empty && result.key !== key,
    failed: !empty && result.key === key && result.failed,
    retry,
  };
}
