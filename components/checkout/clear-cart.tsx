"use client";

import { useEffect } from "react";
import { useCartStore } from "@/lib/client-store";

export default function ClearCart() {
  const clear = useCartStore((state) => state.clear);
  useEffect(() => clear(), [clear]);
  return null;
}
