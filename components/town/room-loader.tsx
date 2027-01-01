"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { decoration } from "@/lib/town/decorations";
import type { SharedRoom } from "@/server/town/share";
import { FullWindow, Guard, hasWebGL } from "./town-loader";

const RoomGame = dynamic(() => import("./room-game"), {
  ssr: false,
  loading: () => (
    <p className="flex h-full items-center justify-center font-display text-xl font-bold">
      Đang mở phòng…
    </p>
  ),
});

export const roomTitle = ({ name }: SharedRoom) =>
  name ? `Góc học tập của ${name}` : "Một góc học tập";

/** The room as 3D, or as a list where 3D does not work. */
export default function RoomLoader({ room }: { room: SharedRoom }) {
  const [state, setState] = useState<"page" | "game" | "failed">("page");
  useEffect(() => setState(hasWebGL() ? "game" : "failed"), []);
  const fail = () => setState("failed");

  if (state === "game") {
    return (
      <FullWindow>
        <Guard onError={fail}>
          <RoomGame room={room} onLost={fail} />
        </Guard>
      </FullWindow>
    );
  }
  const { layout, shown } = room;
  const things = [...layout.floor, ...layout.wall].map(
    ({ id }) => decoration(id)!.name,
  );
  const bought = [...shown.books, ...shown.things].map(({ title }) => title);
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-10">
      <h1 className="break-words text-3xl font-bold">{roomTitle(room)}</h1>
      {state === "failed" && (
        <p role="alert" className="rounded-tile bg-secondary p-4">
          Máy của bạn chưa mở được phòng 3D, nên đây là danh sách đồ trong
          phòng.
        </p>
      )}
      {[
        { title: "Đồ trang trí", items: things },
        { title: "Sách và đồ dùng", items: bought },
      ].map(
        ({ title, items }) =>
          items.length > 0 && (
            <section key={title}>
              <h2 className="text-xl font-bold">{title}</h2>
              <ul className="list-disc pl-5">
                {items.map((item, i) => (
                  <li key={i} className="break-words">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      <Button asChild>
        <Link href="/town">Dạo phố 3D</Link>
      </Button>
    </div>
  );
}
