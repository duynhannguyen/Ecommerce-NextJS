"use client";

import dynamic from "next/dynamic";
import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cartCount, useCartStore } from "@/lib/client-store";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const CartItems = dynamic(() => import("./cart-items"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Đang tải giỏ hàng…
    </div>
  ),
});

export default function CartDrawer() {
  const { cartOpen, setCartOpen } = useCartStore();
  // 0 on the server and during hydration, then the saved cart.
  const itemCount = useCartStore(cartCount);

  return (
    <Drawer open={cartOpen} onOpenChange={setCartOpen}>
      <DrawerTrigger asChild>
        <button
          type="button"
          aria-label={`Mở giỏ hàng${itemCount > 0 ? `, ${itemCount} món` : ""}`}
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <AnimatePresence>
            {itemCount > 0 && (
              <motion.span
                aria-hidden="true"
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
      <DrawerContent className="fixed bottom-0 left-0 max-h-[85vh] overscroll-contain">
        <DrawerHeader>
          <DrawerTitle className="text-center">Giỏ hàng</DrawerTitle>
          <DrawerDescription className="text-center">
            Xem và sửa các món bạn đã chọn.
          </DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto p-4">
          {cartOpen && <CartItems />}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
