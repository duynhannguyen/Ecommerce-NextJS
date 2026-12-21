"use client";

import Link from "next/link";
import { Button } from "../ui/button";
import { useCartStore } from "@/lib/client-store";
import Lottie from "lottie-react";
import { motion } from "framer-motion";
import orderConfirmed from "@/public/order-confirmed.json";

export default function OrderConfirmed() {
  const { setCheckoutProgress, setCartOpen } = useCartStore();
  return (
    <div className="flex flex-col items-center gap-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
      >
        <Lottie className="my-4 h-56" animationData={orderConfirmed} />
      </motion.div>
      <h2 className="text-2xl font-medium">Thank you for your purchase!</h2>
      <Button
        asChild
        variant="secondary"
        onClick={() => {
          setCheckoutProgress("cart-page");
          setCartOpen(false);
        }}
      >
        <Link href="/dashboard/orders">View your order</Link>
      </Button>
    </div>
  );
}
