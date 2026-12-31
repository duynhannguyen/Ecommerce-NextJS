"use client";

import { ArrowLeft, List, Search, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { cartCount, useCartStore } from "@/lib/client-store";
import { prompt, type Interaction } from "@/lib/town/interactions";
import type { TownShop } from "@/lib/town/shops";
import { useTown } from "../store";

const BAR =
  "pointer-events-auto flex items-center gap-1 rounded-full border bg-card/95 p-1 text-card-foreground shadow-sm";

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/** Everything over the 3D view that is not a dialog. */
export default function Hud({
  shops,
  act,
  joystick,
}: {
  shops: TownShop[];
  act(interaction: Interaction): void;
  joystick: ReactNode;
}) {
  const scene = useTown((state) => state.scene);
  const near = useTown((state) => state.near);
  const open = useTown((state) => state.open);
  const count = useCartStore(cartCount);
  const setCartOpen = useCartStore((state) => state.setCartOpen);
  const shop =
    scene.kind === "shop"
      ? shops.find(({ key }) => key === scene.shopKey)
      : undefined;
  const text = near ? prompt(near) : "";

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className={BAR}>
          <Button asChild variant="ghost" className="h-11 gap-2 px-3">
            <Link href="/">
              <ArrowLeft aria-hidden="true" size={18} />
              <span className="max-sm:sr-only">Về shop thường</span>
            </Link>
          </Button>
          <Button asChild variant="ghost" className="h-11 gap-2 px-3">
            <Link href={shop?.href ?? "/"}>
              <List aria-hidden="true" size={18} />
              <span className="max-md:sr-only">Xem dạng danh sách</span>
            </Link>
          </Button>
        </div>
        <div className={BAR}>
          <IconButton
            label="Tìm món"
            onClick={() => open({ kind: "search" })}
          >
            <Search aria-hidden="true" size={20} />
          </IconButton>
          <IconButton
            label="Đổi nhân vật"
            onClick={() => open({ kind: "character" })}
          >
            <UserRound aria-hidden="true" size={20} />
          </IconButton>
          <ThemeToggle />
          <Button
            type="button"
            variant="sun"
            className="h-11 gap-1.5 px-3"
            aria-label={`Giỏ hàng, ${count} món`}
            onClick={() => setCartOpen(true)}
          >
            <ShoppingBag aria-hidden="true" size={18} />
            <span aria-hidden="true" className="tabular-nums">
              {count}
            </span>
          </Button>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="pointer-events-auto hidden shrink-0 [@media(pointer:coarse)]:block">
          {joystick}
        </div>
        <div className="flex min-w-0 flex-1 justify-center max-sm:justify-end">
          {near && (
            <Button
              type="button"
              className="pointer-events-auto h-auto min-h-12 max-w-full max-sm:h-auto whitespace-normal break-words px-5 py-2 text-left shadow-md"
              onClick={() => act(near)}
            >
              <span className="line-clamp-3 min-w-0">{text}</span>
              <kbd className="ml-3 rounded border border-current px-1.5 font-sans text-xs [@media(pointer:coarse)]:hidden">
                E
              </kbd>
            </Button>
          )}
        </div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {text}
      </p>
    </div>
  );
}
