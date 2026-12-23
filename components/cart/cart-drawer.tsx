"use client";

import dynamic from "next/dynamic";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cartCount, useCartStore } from "@/lib/client-store";
import { cn } from "@/lib/utils";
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
  const [read, setRead] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    setRead(true);
    // Only changes after the page loaded are spoken.
    return useCartStore.subscribe((state, previous) => {
      const count = cartCount(state);
      if (count !== cartCount(previous)) {
        setAnnouncement(`Giỏ hàng, ${count} món`);
      }
    });
  }, []);

  return (
    <Drawer open={cartOpen} onOpenChange={setCartOpen}>
      <DrawerTrigger asChild>
        <Button
          type="button"
          variant="sun"
          data-cart-target
          aria-label={read ? `Giỏ hàng, ${itemCount} món` : "Giỏ hàng"}
          className="h-11 gap-1.5 px-2.5 sm:px-4"
        >
          <ShoppingBag aria-hidden="true" size={18} className="sm:hidden" />
          <span className="hidden sm:inline">Giỏ</span>
          {/* The space is kept until the saved cart is read. */}
          <span
            aria-hidden="true"
            data-cart-badge
            className={cn(
              "flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs tabular-nums text-ink-foreground",
              !read && "invisible",
            )}
          >
            {itemCount}
          </span>
        </Button>
      </DrawerTrigger>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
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
