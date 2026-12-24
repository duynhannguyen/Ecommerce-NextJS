"use client";

import dynamic from "next/dynamic";
import { ShoppingBag, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cartCount, useCartStore } from "@/lib/client-store";
import { cn } from "@/lib/utils";
import {
  Drawer,
  DrawerClose,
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

const WIDE = "(min-width: 768px)";
const watchWidth = (changed: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener("change", changed);
  return () => query?.removeEventListener("change", changed);
};

/** From the right on a desktop, from the bottom on a phone. */
const useWide = () =>
  useSyncExternalStore(
    watchWidth,
    () => !!window.matchMedia?.(WIDE).matches,
    () => false,
  );

export default function CartDrawer() {
  const wide = useWide();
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
    <Drawer
      open={cartOpen}
      onOpenChange={setCartOpen}
      direction={wide ? "right" : "bottom"}
    >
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
      <DrawerContent
        className={cn(
          "mt-0 max-h-[85dvh] overscroll-contain",
          // The first child is the handle of a bottom drawer.
          wide &&
            "inset-x-auto right-0 top-0 h-full max-h-none w-[420px] rounded-l-tile rounded-tr-none [&>div:first-child]:hidden",
        )}
      >
        <DrawerHeader className="flex shrink-0 items-center justify-between gap-2 py-2 text-left">
          <DrawerTitle className="font-display text-2xl font-bold">
            Giỏ hàng
          </DrawerTitle>
          <DrawerDescription className="sr-only">
            Xem và sửa các món bạn đã chọn.
          </DrawerDescription>
          <DrawerClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đóng giỏ hàng"
            >
              <X aria-hidden="true" size={20} />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        {cartOpen && <CartItems />}
      </DrawerContent>
    </Drawer>
  );
}
