import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";
import { useCartStore } from "@/lib/client-store";
import { HOME } from "@/lib/town/home";
import type { Interaction } from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";
import type { TownShop } from "@/lib/town/shops";
import { enter, pick, useMe } from "./me";
import { useTown, type Panel } from "./store";

/** Inside a door, out of reach of it: a second press must not go back. */
export const AT_FRONT: Vec2 = { x: 0, z: 3.9 };
const AT_BACK: Vec2 = { x: 0, z: -3.9 };
const NORTH = Math.PI;
const SOUTH = 0;

/** Opens a part of the study room. It needs an account. */
export function openMine(panel: NonNullable<Panel>) {
  const { me } = useMe.getState();
  const { open } = useTown.getState();
  if (me) open(panel);
  else if (me === null) open({ kind: "sign-in" });
  else {
    toast("Đang tải góc học tập của bạn. Bạn bấm lại sau vài giây nhé.");
    void enter();
  }
}

/** Uses the thing that is in reach. */
export function useAct(shops: TownShop[]) {
  const router = useRouter();
  return useCallback(
    (interaction: Interaction) => {
      const { scene, go, open } = useTown.getState();
      switch (interaction.kind) {
        case "shop":
          go(
            { kind: "shop", shopKey: interaction.shopKey, room: 0 },
            AT_FRONT,
            NORTH,
          );
          return;
        case "room":
          if (scene.kind !== "shop") return;
          go({ ...scene, room: interaction.room }, AT_FRONT, NORTH);
          return;
        case "exit": {
          if (scene.kind !== "shop") return;
          if (interaction.room > 0) {
            go({ ...scene, room: interaction.room - 1 }, AT_BACK, SOUTH);
            return;
          }
          const shop = shops.find(({ key }) => key === scene.shopKey);
          const plot = shop && TOWN.plots[shop.plot];
          go({ kind: "street" }, plot?.door ?? TOWN.spawn, plot?.rotationY);
          return;
        }
        case "product":
          open({ kind: "product", slug: interaction.slug });
          return;
        case "keeper":
          open({ kind: "search" });
          return;
        case "counter":
          useCartStore.getState().setCartOpen(true);
          return;
        case "house":
          go({ kind: "home" }, HOME.entry, NORTH);
          return;
        case "leave-home":
          go({ kind: "street" }, TOWN.house.door, TOWN.house.rotationY);
          return;
        case "crane":
          void pick(interaction.spot);
          return;
        case "neighbour":
          open({ kind: "quest" });
          return;
        case "decorate":
        case "bought":
          openMine({ kind: interaction.kind });
          return;
        case "banner":
          if (interaction.href.startsWith("/")) router.push(interaction.href);
          else window.location.assign(interaction.href);
      }
    },
    [router, shops],
  );
}
