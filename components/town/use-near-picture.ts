import { useEffect } from "react";
import type { TownShop } from "@/lib/town/shops";
import { holdPictures, panelPicture } from "./pictures";
import { useTown } from "./store";

/**
 * Loads the picture of the product that the visitor stands at, so that its
 * panel opens with it. The server makes the small picture on the first request,
 * and that takes longer than the way to the visitor.
 */
export function useNearPicture(shops: TownShop[]) {
  useEffect(() => {
    const held = new Map<string, () => void>();
    // Not a state of the component: the 3D view must not render again for this.
    const stop = useTown.subscribe(({ near }, before) => {
      if (near === before.near || near?.kind !== "product") return;
      const { slug } = near;
      if (held.has(slug)) return;
      const product = shops
        .flatMap((shop) => shop.products)
        .find((item) => item.slug === slug);
      // High, because the panel can open before the picture is here.
      if (product) held.set(slug, holdPictures(panelPicture(product), "high"));
    });
    return () => {
      stop();
      held.forEach((letGo) => letGo());
    };
  }, [shops]);
}
