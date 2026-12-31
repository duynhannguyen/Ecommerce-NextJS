"use client";

import { Gift, Library, Palette, Share2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "../me";
import type { Panel } from "../store";
import { cn } from "@/lib/utils";
import { openMine } from "../use-act";

const ACTIONS: {
  text: string;
  icon: typeof Store;
  panel: NonNullable<Panel>;
}[] = [
  { text: "Trang trí", icon: Palette, panel: { kind: "decorate" } },
  { text: "Đổi hạc lấy đồ", icon: Store, panel: { kind: "decorations" } },
  { text: "Đồ đã mua", icon: Library, panel: { kind: "bought" } },
  { text: "Chia sẻ phòng", icon: Share2, panel: { kind: "share" } },
];

const NARROW = "[@media(max-height:500px)]:sr-only";

/** What the owner does in the study room. */
export default function HomeBar() {
  const rewards = useMe((state) => state.me?.rewards.length ?? 0);
  const ready = useMe((state) =>
    state.me?.rewards.some((reward) => reward.state === "ready"),
  );
  return (
    <ul
      aria-label="Góc học tập"
      // On a phone on its side the row would hide the visitor: a column of icons.
      className="flex flex-wrap justify-center gap-2 [@media(max-height:500px)]:absolute [@media(max-height:500px)]:right-4 [@media(max-height:500px)]:top-[4.75rem] [@media(max-height:500px)]:flex-col"
    >
      {rewards > 0 && (
        <li>
          <Button
            type="button"
            variant={ready ? "sun" : "outline"}
            className={cn(
              "pointer-events-auto h-11 gap-2 rounded-full px-4 shadow-sm",
              !ready && "bg-card/95 text-card-foreground",
            )}
            onClick={() => openMine({ kind: "rewards" })}
          >
            <Gift aria-hidden="true" size={18} />
            <span className={NARROW}>{ready ? "Bạn có quà!" : "Quà tặng"}</span>
          </Button>
        </li>
      )}
      {ACTIONS.map(({ text, icon: Icon, panel }) => (
        <li key={text}>
          <Button
            type="button"
            variant="outline"
            className="pointer-events-auto h-11 gap-2 rounded-full bg-card/95 px-4 text-card-foreground shadow-sm"
            onClick={() => openMine(panel)}
          >
            <Icon aria-hidden="true" size={18} />
            <span className={NARROW}>{text}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
