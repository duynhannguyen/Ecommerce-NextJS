"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { Vec2 } from "@/lib/town/shelves";

const CENTER: Vec2 = { x: 0, z: 0 };
/** The way of the knob, in pixels. */
const REACH = 40;

/**
 * For touch. The buttons and the list view do the same without it, so it is
 * hidden from assistive technology.
 */
export default function Joystick({ onMove }: { onMove(value: Vec2): void }) {
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState(CENTER);

  const set = (value: Vec2) => {
    setKnob(value);
    onMove(value);
  };
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / REACH;
    const z = (event.clientY - box.top - box.height / 2) / REACH;
    const length = Math.max(1, Math.hypot(x, z));
    set({ x: x / length, z: z / length });
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointer.current) return;
    pointer.current = null;
    set(CENTER);
  };

  return (
    <div
      aria-hidden="true"
      data-joystick
      className="flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 border-ink/20 bg-white/50"
      onPointerDown={(event) => {
        pointer.current = event.pointerId;
        // The finger can leave the circle and still steer.
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={(event) => {
        if (event.pointerId === pointer.current) follow(event);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="h-14 w-14 rounded-full bg-primary shadow-md"
        style={{
          transform: `translate(${knob.x * REACH}px, ${knob.z * REACH}px)`,
        }}
      />
    </div>
  );
}
