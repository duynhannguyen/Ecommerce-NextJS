"use client";

import { useCartStore } from "@/lib/client-store";
import { motion } from "framer-motion";
import { DrawerDescription, DrawerTitle } from "../ui/drawer";
import { ArrowLeft } from "lucide-react";

export default function CartMessage() {
  const { checkoutProgress, setCheckoutProgress } = useCartStore();
  return (
    <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}>
      <DrawerTitle className="text-center">
        {checkoutProgress === "cart-page" ? "Your cart" : null}
        {checkoutProgress === "payment-page" ? "Choose a payment method" : null}
        {checkoutProgress === "confirmation-page" ? "Order confirmed" : null}
      </DrawerTitle>
      <DrawerDescription className="py-1 text-center">
        {checkoutProgress === "cart-page" ? "View and edit your bag." : null}
        {checkoutProgress === "payment-page" ? (
          <button
            type="button"
            onClick={() => setCheckoutProgress("cart-page")}
            className="mx-auto flex items-center justify-center gap-1 rounded-sm transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden="true" size={14} /> Head back to cart
          </button>
        ) : null}
        {checkoutProgress === "confirmation-page"
          ? "You will receive an email with your receipt!"
          : null}
      </DrawerDescription>
    </motion.div>
  );
}
