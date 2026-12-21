"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useCartStore } from "@/lib/client-store";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTrigger,
} from "@/components/ui/drawer";
import CartMessage from "./cart-message";
import CartProgress from "./cart-progress";

const CartItems = dynamic(() => import("./cart-items"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Loading cart…
    </div>
  ),
});

const Payment = dynamic(() => import("./payment"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Loading payment…
    </div>
  ),
});

const OrderConfirmed = dynamic(() => import("./order-confirmed"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Loading confirmation…
    </div>
  ),
});

export default function CartDrawer() {
  const { cart, checkoutProgress, setCheckoutProgress, cartOpen, setCartOpen } =
    useCartStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (cart.length !== 0 && checkoutProgress === "confirmation-page") {
      setCheckoutProgress("cart-page");
    }
  }, [cart.length, checkoutProgress, setCheckoutProgress]);

  const itemCount = mounted ? cart.length : 0;

  return (
    <Drawer open={cartOpen} onOpenChange={setCartOpen}>
      <DrawerTrigger asChild>
        <button
          type="button"
          aria-label={`Open shopping cart${itemCount > 0 ? `, ${itemCount} items` : ""}`}
          className="relative rounded-md p-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <AnimatePresence>
            {itemCount > 0 && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold tabular-nums text-primary-foreground"
              >
                {itemCount}
              </motion.span>
            )}
          </AnimatePresence>
          <ShoppingBag aria-hidden="true" size={20} />
        </button>
      </DrawerTrigger>
      <DrawerContent className="fixed bottom-0 left-0 max-h-[70vh] min-h-50vh overscroll-contain">
        <DrawerHeader>
          <CartMessage />
        </DrawerHeader>
        <CartProgress />
        <div className="overflow-auto p-4">
          {cartOpen && checkoutProgress === "cart-page" && <CartItems />}
          {cartOpen && checkoutProgress === "payment-page" && <Payment />}
          {cartOpen && checkoutProgress === "confirmation-page" && (
            <OrderConfirmed />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
