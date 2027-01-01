"use client";

import { useRouter } from "next/navigation";
import SearchBox from "@/components/catalog/search-box";
import { findProduct } from "@/lib/town/rooms";
import type { TownShop } from "@/lib/town/shops";
import { useTown } from "../store";
import TownDialog from "./town-dialog";

/** The shopkeeper takes the visitor to the shelf of a product. */
export default function SearchPanel({ shops }: { shops: TownShop[] }) {
  const router = useRouter();
  const { go, open } = useTown.getState();

  const pick = (slug: string) => {
    const place = findProduct(shops, slug);
    if (!place) {
      // Newer than this page: it has no shelf yet, but a page of its own.
      router.push(`/product/${slug}`);
      return;
    }
    const { shopKey, room, slot } = place;
    go({ kind: "shop", shopKey, room }, slot.stand, slot.rotationY + Math.PI);
  };

  return (
    <TownDialog
      title="Bạn tìm món gì?"
      description="Chọn một món, tôi đưa bạn tới đúng kệ."
      onClose={() => open(null)}
      // The box first closes its list, then removes the text.
      onEscapeKeyDown={(event) => {
        const { target } = event;
        if (target instanceof HTMLInputElement && target.value) {
          event.preventDefault();
        }
      }}
      // Room for the list under the box.
      className="min-h-[24rem] content-start"
    >
      <SearchBox label="Tìm món trong phố" onPick={pick} />
    </TownDialog>
  );
}
