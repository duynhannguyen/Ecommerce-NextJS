"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { BannerView } from "@/lib/banner";
import type { TownShop } from "@/lib/town/shops";
import type { ProductCard } from "@/server/catalog/types";
import { holdPictures, shelfPictures } from "./pictures";

export type TownData = {
  shops: TownShop[];
  /** Newest first. */
  newest: ProductCard[];
  banners: BannerView[];
};

const Opening = () => (
  <p className="flex h-full items-center justify-center font-display text-xl font-bold">
    Đang mở phố…
  </p>
);

/** All of three.js. Only this page loads it, and only after the check below. */
const TownGame = dynamic(() => import("./town-game"), {
  ssr: false,
  loading: Opening,
});

export function hasWebGL(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/** A broken 3D scene must not take the page with it. */
export class Guard extends Component<{ onError(): void; children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

/** Over the whole window. The page behind it takes no focus and no scroll. */
export function FullWindow({ children }: { children: ReactNode }) {
  useEffect(() => {
    const behind = document.querySelectorAll(
      "body > header, body > footer, [data-site-header]",
    );
    const { style } = document.documentElement;
    const overflow = style.overflow;
    behind.forEach((element) => element.setAttribute("inert", ""));
    style.overflow = "hidden";
    return () => {
      behind.forEach((element) => element.removeAttribute("inert"));
      style.overflow = overflow;
    };
  }, []);
  // Over the header (z-40), under the cart and the dialogs (z-50).
  return (
    <div className="fixed inset-0 z-[45] overflow-hidden bg-background">
      {children}
    </div>
  );
}

export default function TownLoader(data: TownData) {
  // "page" is also the HTML of the server.
  const [state, setState] = useState<"page" | "game" | "failed">("page");
  useEffect(() => setState(hasWebGL() ? "game" : "failed"), []);
  const fail = () => setState("failed");
  // The square is the first place. Its pictures come while the town opens.
  useEffect(() => {
    if (state === "game") return holdPictures(shelfPictures(data.newest));
  }, [state, data.newest]);

  if (state === "game") {
    return (
      <FullWindow>
        <h1 className="sr-only">Phố Gấp Trang</h1>
        <Guard onError={fail}>
          <TownGame {...data} onLost={fail} />
        </Guard>
      </FullWindow>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Phố Gấp Trang</h1>
        <p>
          Dạo một con phố 3D bằng giấy gấp, vào từng tiệm chọn sách, sổ tay và
          bút.
        </p>
      </div>
      {state === "failed" && (
        <div role="alert" className="space-y-3 rounded-tile bg-secondary p-4">
          <p className="font-semibold">Máy của bạn chưa mở được phố 3D.</p>
          <p>Giỏ hàng của bạn vẫn còn. Bạn mua ở shop thường nhé.</p>
          <Button asChild>
            <Link href="/">Về shop thường</Link>
          </Button>
        </div>
      )}
      {data.shops.length > 0 && (
        <nav aria-label="Các tiệm trong phố">
          <h2 className="text-xl font-bold">Các tiệm trong phố</h2>
          <ul>
            {data.shops.map((shop) => (
              <li key={shop.key}>
                <Link
                  href={shop.href}
                  className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {shop.name}:{" "}
                  {shop.products.length > 0
                    ? `${shop.products.length} món`
                    : "sắp có hàng"}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
