import { useEffect, useMemo, useState } from "react";
import { stockBatches, type LiveStock } from "@/lib/town/stock";
import type { ProductCard } from "@/server/catalog/types";

/** The stock now. The page can be a minute old, and a tab much older. */
export function useRoomStock(products: ProductCard[]): LiveStock {
  const [live, setLive] = useState<LiveStock>({});
  const ids = useMemo(
    () => products.flatMap(({ variants }) => variants.map(({ id }) => id)),
    [products],
  );

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      // One after the other: each request can also release expired orders.
      for (const batch of stockBatches(ids)) {
        if (signal.aborted) return;
        try {
          const response = await fetch(`/api/stock?variants=${batch}`, {
            cache: "no-store",
            signal,
          });
          if (!response.ok) continue;
          const { stock } = await response.json();
          if (!signal.aborted) setLive((known) => ({ ...known, ...stock }));
        } catch {
          // The stock of the page stays. The server checks each order again.
        }
      }
    })();
    return () => controller.abort();
  }, [ids]);

  return live;
}
