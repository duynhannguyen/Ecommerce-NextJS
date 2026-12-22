"use client";

import { useEffect } from "react";
import { useCartStore } from "@/lib/client-store";
import { takeOrder } from "@/lib/paid-order";

/** Clears the cart on the first visit after this browser paid for the order. */
export default function ClearCart({ orderId }: { orderId: number }) {
  const clear = useCartStore((state) => state.clear);
  useEffect(() => {
    if (takeOrder(orderId)) clear();
  }, [orderId, clear]);
  return null;
}
