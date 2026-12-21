"use client";

import { useMemo } from "react";
import { useCartStore } from "@/lib/client-store";
import getStripe from "@/lib/get-stripe";
import { Elements } from "@stripe/react-stripe-js";
import { motion } from "framer-motion";
import PaymentForm from "./payment-form";
import { useTheme } from "next-themes";

export default function Payment() {
  const { cart } = useCartStore();
  const { resolvedTheme } = useTheme();
  const stripe = useMemo(() => getStripe(), []);
  const totalPrice = useMemo(
    () =>
      cart.reduce((acc, item) => {
        return acc + item.variant.quantity * item.price;
      }, 0),
    [cart]
  );

  if (totalPrice <= 0) {
    return (
      <div className="mx-auto max-w-2xl py-8 text-center text-sm text-muted-foreground">
        Your cart is empty. Add items before checking out.
      </div>
    );
  }

  return (
    <motion.div className="mx-auto max-w-2xl">
      <Elements
        stripe={stripe}
        options={{
          mode: "payment",
          currency: "vnd",
          amount: Math.round(totalPrice),
          appearance: { theme: resolvedTheme === "dark" ? "night" : "flat" },
        }}
      >
        <PaymentForm totalPrice={totalPrice} />
      </Elements>
    </motion.div>
  );
}
