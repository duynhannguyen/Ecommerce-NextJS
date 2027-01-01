"use client";

import { Check, Circle } from "lucide-react";
import type { ReactNode } from "react";
import { CRANES_A_DAY, QUEST_CRANES } from "@/lib/town/cranes";
import { shopText } from "@/lib/town/interactions";
import { cranesOf, spotsOf, useMe } from "../me";
import { useTown } from "../store";
import type { Quest } from "../use-quest";
import { SignInButton } from "./sign-in";
import TownDialog from "./town-dialog";

function Task({ done, children }: { done: boolean; children: ReactNode }) {
  const Icon = done ? Check : Circle;
  return (
    <li className="flex gap-3 rounded-tile bg-secondary p-3">
      <Icon aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
      <div className="min-w-0 break-words">
        <span className="sr-only">{done ? "Đã xong: " : "Chưa xong: "}</span>
        {children}
      </div>
    </li>
  );
}

/** What there is to do in town today. */
export default function TodayPanel({ quest }: { quest: Quest }) {
  const open = useTown((state) => state.open);
  const cranes = useMe(cranesOf);
  const found = useMe((state) => spotsOf(state).length);
  const guest = useMe((state) => state.me === null);
  const { item, shop, accepted, done } = quest;

  return (
    <TownDialog
      title={`Bạn có ${cranes} hạc giấy`}
      description="Đổi hạc lấy đồ trang trí trong góc học tập của bạn."
      onClose={() => open(null)}
    >
      <h3 className="font-semibold">Hôm nay</h3>
      <ul className="space-y-2 text-sm">
        <Task done={found >= CRANES_A_DAY}>
          <p className="font-semibold">
            Tìm hạc trong phố: {found}/{CRANES_A_DAY}
          </p>
          <p>Hạc hay nấp sau nhà, cạnh hàng rào và dưới cây.</p>
        </Task>
        {(done || item) && (
          <Task done={done}>
            <p className="font-semibold">
              Giúp Thỏ Bông tìm đồ: {QUEST_CRANES} hạc
            </p>
            <p>
              {done
                ? "Mai Thỏ Bông cần món khác."
                : accepted && item
                  ? `Tìm ${item.title}${shop ? ` ở ${shopText(shop.name)}` : ""}.`
                  : "Thỏ Bông đứng bên phải quảng trường."}
            </p>
          </Task>
        )}
      </ul>
      {guest && (
        <div className="space-y-3">
          <p className="text-sm">
            Bạn chưa đăng nhập, nên hạc chỉ được giữ hết hôm nay.
          </p>
          <SignInButton to="/town" />
        </div>
      )}
    </TownDialog>
  );
}
