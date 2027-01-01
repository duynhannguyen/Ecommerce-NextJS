"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { pictureOf } from "@/lib/picture-of";
import { QUEST_CRANES } from "@/lib/town/cranes";
import { shopText } from "@/lib/town/interactions";
import { acceptQuest } from "../me";
import { QUEST_PICTURE } from "../pictures";
import { useTown } from "../store";
import type { Quest } from "../use-quest";
import TownDialog from "./town-dialog";

/** The neighbour asks for a product. Nobody has to buy it. */
export default function QuestPanel({ quest }: { quest: Quest }) {
  const open = useTown((state) => state.open);
  const { item, shop, accepted, done } = quest;
  const close = () => open(null);
  const picture = item && pictureOf(item);

  if (done || !item) {
    return (
      <TownDialog
        title="Thỏ Bông"
        description={
          done
            ? "Cảm ơn bạn, đúng món tôi cần! Mai bạn ghé lại nhé."
            : "Hôm nay tôi chưa cần gì. Mai bạn ghé lại nhé."
        }
        onClose={close}
      >
        <Button type="button" className="w-full" onClick={close}>
          Tạm biệt
        </Button>
      </TownDialog>
    );
  }
  return (
    <TownDialog
      title="Thỏ Bông"
      description={
        accepted ? "Bạn tìm thấy chưa?" : "Bạn ơi, tìm giúp tôi một món nhé?"
      }
      onClose={close}
    >
      <div className="flex gap-4">
        {picture && (
          <Image
            src={picture}
            alt=""
            {...QUEST_PICTURE}
            className="h-28 w-[84px] shrink-0 rounded-cover bg-white object-contain"
          />
        )}
        <div className="min-w-0 space-y-2 text-sm">
          <p className="break-words text-base font-semibold">{item.title}</p>
          {shop && <p>Tôi nghĩ món này ở {shopText(shop.name)}.</p>}
          <p>
            Tới kệ, mở món đó ra rồi bấm <b>Đây rồi</b>. Bạn không cần mua. Tôi
            tặng bạn {QUEST_CRANES} hạc.
          </p>
        </div>
      </div>
      <Button
        type="button"
        className="w-full"
        onClick={() => {
          acceptQuest();
          close();
        }}
      >
        {accepted ? "Tôi tìm tiếp đây" : "Để tôi tìm"}
      </Button>
    </TownDialog>
  );
}
