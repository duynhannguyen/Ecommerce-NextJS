"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EMPTY_LAYOUT } from "@/lib/town/home";
import type { BoughtThing } from "@/lib/town/me";
import { DESK_PLACES, SHELF_PLACES } from "@/lib/town/show";
import { hideBought } from "@/server/actions/town";
import { send, useMe } from "../me";
import { useTown } from "../store";
import TownDialog from "./town-dialog";

const NOTHING: BoughtThing[] = [];

/** Which bought things stand in the room. */
export default function BoughtPanel() {
  const open = useTown((state) => state.open);
  const bought = useMe((state) => state.me?.bought ?? NOTHING);
  const layout = useMe((state) => state.me?.layout ?? EMPTY_LAYOUT);
  const busy = useMe((state) => state.busy);
  const [hidden, setHidden] = useState(layout.hidden);
  const close = () => open(null);

  if (bought.length === 0) {
    return (
      <TownDialog
        title="Đồ bạn đã mua"
        description="Kệ còn trống. Món bạn mua ở shop sẽ tự có ở đây sau khi thanh toán."
        onClose={close}
      >
        <Button asChild className="w-full">
          <Link href="/">Xem sách và đồ dùng</Link>
        </Button>
      </TownDialog>
    );
  }
  return (
    <TownDialog
      title="Đồ bạn đã mua"
      description={`Sách và sổ đứng trên kệ, tối đa ${SHELF_PLACES} món. Món khác nằm trên bàn, tối đa ${DESK_PLACES} món.`}
      onClose={close}
    >
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">
          Chọn món hiện trong phòng
        </legend>
        <ul className="space-y-1">
          {bought.map(({ productId, title }) => (
            <li key={productId}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-tile px-2 text-sm hover:bg-secondary">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-current"
                  checked={!hidden.includes(productId)}
                  onChange={({ target }) =>
                    setHidden(
                      target.checked
                        ? hidden.filter((id) => id !== productId)
                        : [...hidden, productId],
                    )
                  }
                />
                <span className="min-w-0 break-words">{title}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <Button
        type="button"
        className="w-full"
        aria-disabled={busy}
        onClick={async () => {
          if (await send(() => hideBought({ hidden }))) close();
        }}
      >
        {busy ? "Đang lưu…" : "Lưu"}
      </Button>
    </TownDialog>
  );
}
