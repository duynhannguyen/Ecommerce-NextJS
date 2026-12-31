"use client";

import { Library, Palette, Share2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Panel } from "../store";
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

/** What the owner does in the study room. */
export default function HomeBar() {
  return (
    <ul
      aria-label="Góc học tập"
      className="flex flex-wrap justify-center gap-2"
    >
      {ACTIONS.map(({ text, icon: Icon, panel }) => (
        <li key={text}>
          <Button
            type="button"
            variant="outline"
            className="pointer-events-auto h-11 gap-2 rounded-full bg-card/95 px-4 text-card-foreground shadow-sm"
            onClick={() => openMine(panel)}
          >
            <Icon aria-hidden="true" size={18} />
            {text}
          </Button>
        </li>
      ))}
    </ul>
  );
}
