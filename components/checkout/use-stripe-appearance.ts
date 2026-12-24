"use client";

import { useEffect, useState } from "react";
import { stripeAppearance } from "./stripe-appearance";

const read = () => {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return stripeAppearance(root.classList.contains("dark"), (name) =>
    style.getPropertyValue(name),
  );
};

/**
 * Follows the class of <html>, not the value of next-themes: that value can
 * change before the class does, and the colors come from the class.
 */
export function useStripeAppearance() {
  const [appearance, setAppearance] = useState(() =>
    typeof document === "undefined" ? undefined : read(),
  );
  useEffect(() => {
    setAppearance(read());
    const observer = new MutationObserver(() => setAppearance(read()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);
  return appearance;
}
