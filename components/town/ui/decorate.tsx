"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Archive,
  RotateCw,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DECORATIONS, decoration } from "@/lib/town/decorations";
import { HOME, isPlaced } from "@/lib/town/home";
import type { Vec2 } from "@/lib/town/shelves";
import { cn } from "@/lib/utils";
import {
  choose,
  rotate,
  startEdit,
  step,
  stopEdit,
  store,
  useEdit,
} from "../edit";
import { keepRoom, useMe } from "../me";
import { useTown } from "../store";
import DecorationPicture from "./decoration-picture";
import { focusTown } from "./focus-town";

const WAYS: Record<string, Vec2> = {
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
};
const NO_PLACE = "Chỗ đó không đặt được.";

function Tool({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/** The room stays in view: choose a thing, then move it with keys or taps. */
export default function Decorate() {
  const owned = useMe((state) => state.me?.owned);
  const busy = useMe((state) => state.busy);
  const layout = useEdit((state) => state.layout);
  const selected = useEdit((state) => state.selected);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const chosen = selected ? decoration(selected) : undefined;
  const turns = chosen?.kind === "floor" || chosen?.kind === "rug";

  useEffect(() => {
    startEdit();
    heading.current?.focus();
    return stopEdit;
  }, []);

  // The camera keeps the room above this list.
  useEffect(() => {
    if (!panel) return;
    const measure = () => useEdit.setState({ covered: panel.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [panel]);

  const close = () => {
    stopEdit();
    // A thing can stand now where the visitor was.
    useTown.getState().go({ kind: "home" }, HOME.entry);
    setTimeout(focusTown, 0);
  };
  const tell = (worked: boolean, text: string) =>
    setMessage(worked ? text : NO_PLACE);
  const go = (way: Vec2) => tell(step(way), `Đã dời ${chosen?.name}.`);
  const spin = () => tell(rotate(), `Đã xoay ${chosen?.name}.`);
  const putAway = () => {
    store();
    // The tools of this thing are gone.
    heading.current?.focus();
    setMessage(`Đã cất ${chosen?.name}.`);
  };
  const save = async () => {
    const { layout: wanted } = useEdit.getState();
    if (wanted && (await keepRoom(wanted))) close();
  };

  // On the window: a click on the 3D view takes the focus from the list.
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (!chosen) return;
    const way = WAYS[event.code];
    if (way && chosen.kind !== "paint") go(way);
    else if (event.code === "KeyR" && turns) spin();
    else if (event.code === "Delete") putAway();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (!layout || !owned) return null;
  const mine = DECORATIONS.filter(({ id }) => owned.includes(id));

  return (
    <section
      ref={setPanel}
      aria-labelledby="decorate-title"
      className="absolute inset-x-0 bottom-0 max-h-[52dvh] space-y-3 overflow-y-auto overscroll-contain rounded-t-tile border-t bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-card-foreground shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="decorate-title"
          ref={heading}
          tabIndex={-1}
          className="font-display text-lg font-bold outline-none"
        >
          Trang trí phòng
        </h2>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            Bỏ thay đổi
          </Button>
          <Button type="button" aria-disabled={busy} onClick={save}>
            {busy ? "Đang lưu…" : "Xong"}
          </Button>
        </div>
      </div>
      {mine.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm">
            Bạn chưa có đồ trang trí nào. Đổi hạc giấy lấy món đầu tiên nhé.
          </p>
          <Button
            type="button"
            onClick={() => {
              stopEdit();
              useTown.getState().open({ kind: "decorations" });
            }}
          >
            Đổi hạc lấy đồ
          </Button>
        </div>
      ) : (
        <>
          <div className="flex min-h-11 flex-wrap items-center gap-2">
            {chosen ? (
              <>
                <span className="mr-1 text-sm font-semibold">
                  {chosen.name}
                </span>
                {chosen.kind !== "paint" && (
                  <>
                    <Tool label="Sang trái" onClick={() => go(WAYS.ArrowLeft)}>
                      <ArrowLeft aria-hidden="true" size={18} />
                    </Tool>
                    <Tool label="Sang phải" onClick={() => go(WAYS.ArrowRight)}>
                      <ArrowRight aria-hidden="true" size={18} />
                    </Tool>
                  </>
                )}
                {turns && (
                  <>
                    <Tool label="Vào trong" onClick={() => go(WAYS.ArrowUp)}>
                      <ArrowUp aria-hidden="true" size={18} />
                    </Tool>
                    <Tool label="Ra ngoài" onClick={() => go(WAYS.ArrowDown)}>
                      <ArrowDown aria-hidden="true" size={18} />
                    </Tool>
                    <Tool label="Xoay" onClick={spin}>
                      <RotateCw aria-hidden="true" size={18} />
                    </Tool>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2"
                  onClick={putAway}
                >
                  <Archive aria-hidden="true" size={18} />
                  Cất đi
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Chọn một món. Sau đó bấm vào sàn, hoặc dùng phím mũi tên để dời.
              </p>
            )}
          </div>
          <ul className="flex gap-2 overflow-x-auto p-1">
            {mine.map((item) => {
              const placed = isPlaced(layout, item.id);
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={item.id === selected}
                    className={cn(
                      "flex w-28 flex-col items-center gap-1 rounded-tile border-2 p-2 text-center text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      item.id === selected ? "border-primary" : "border-border",
                    )}
                    onClick={() =>
                      setMessage(
                        choose(item.id)
                          ? `Đang chọn ${item.name}.`
                          : "Phòng hết chỗ cho món này.",
                      )
                    }
                  >
                    <DecorationPicture item={item} />
                    <span className="line-clamp-2 min-h-8">{item.name}</span>
                    <span className="font-normal text-muted-foreground">
                      {placed ? "Trong phòng" : "Trong kho"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p role="status" className="min-h-5 text-sm">
        {message}
      </p>
    </section>
  );
}
