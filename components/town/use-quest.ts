import { useMemo } from "react";
import { questItem } from "@/lib/town/quest";
import type { TownShop } from "@/lib/town/shops";
import { dayOf, questDone, useMe } from "./me";

/** What the neighbour looks for today, and how far the visitor is. */
export function useQuest(shops: TownShop[]) {
  const day = useMe(dayOf);
  const done = useMe(questDone);
  const accepted = useMe((state) => state.local.accepted);
  const item = useMemo(
    () =>
      questItem(
        shops.flatMap((shop) => shop.products),
        day,
      ),
    [shops, day],
  );
  const shop = useMemo(
    () => shops.find(({ products }) => item && products.includes(item)),
    [shops, item],
  );
  return { item, shop, accepted, done };
}
export type Quest = ReturnType<typeof useQuest>;
