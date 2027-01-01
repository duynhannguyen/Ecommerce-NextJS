"use client";

import { Button } from "@/components/ui/button";
import { COLLECTIONS, inCollection } from "@/lib/town/decorations";
import { buy, cranesOf, useMe } from "../me";
import { useTown } from "../store";
import DecorationPicture from "./decoration-picture";
import { keepFocus } from "./keep-focus";
import TownDialog from "./town-dialog";

const NOTHING: string[] = [];

/** Cranes for things. No real money is ever used here. */
export default function DecorationShop() {
  const open = useTown((state) => state.open);
  const cranes = useMe(cranesOf);
  const owned = useMe((state) => state.me?.owned ?? NOTHING);
  const busy = useMe((state) => state.busy);
  return (
    <TownDialog
      title="Đổi hạc lấy đồ"
      description={`Bạn có ${cranes} hạc. Mỗi ngày trong phố có 5 hạc và một nhiệm vụ 3 hạc.`}
      onClose={() => open(null)}
      className="sm:max-w-2xl"
    >
      {COLLECTIONS.map(({ id, name }) => {
        const items = inCollection(id);
        const have = items.filter((item) => owned.includes(item.id)).length;
        return (
          <section key={id} aria-labelledby={`set-${id}`} className="space-y-3">
            <h3 id={`set-${id}`} className="font-display text-lg font-bold">
              {name}{" "}
              <span className="font-sans text-sm font-normal text-muted-foreground">
                {have}/{items.length} món
              </span>
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((item) => {
                const mine = owned.includes(item.id);
                const missing = item.price - cranes;
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-tile border p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <DecorationPicture item={item} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="break-words text-sm font-semibold">
                        {item.name}
                      </p>
                      {mine ? (
                        <p className="text-sm text-muted-foreground">
                          Bạn đã có
                        </p>
                      ) : missing > 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {item.price} hạc, còn thiếu {missing}
                        </p>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-11"
                          aria-label={`Đổi ${item.price} hạc lấy ${item.name}`}
                          aria-disabled={busy}
                          onClick={({ currentTarget }) =>
                            keepFocus(currentTarget, () => buy(item.id))
                          }
                        >
                          Đổi {item.price} hạc
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </TownDialog>
  );
}
