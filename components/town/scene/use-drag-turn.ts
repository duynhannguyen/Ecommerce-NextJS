import { useRef, type MutableRefObject, type PointerEvent } from "react";
import type { Controls } from "./use-controls";

/** Radians for each pixel of a drag. */
const DRAG_TURN = 0.006;

/** A drag over the view turns it. Give the result to the element around it. */
export function useDragTurn(controls: MutableRefObject<Controls>) {
  const drag = useRef<{ id: number; x: number } | null>(null);
  const end = (event: PointerEvent) => {
    if (event.pointerId === drag.current?.id) drag.current = null;
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      drag.current ??= { id: event.pointerId, x: event.clientX };
    },
    onPointerMove: (event: PointerEvent) => {
      if (event.pointerId !== drag.current?.id) return;
      controls.current.yaw -= (event.clientX - drag.current.x) * DRAG_TURN;
      drag.current.x = event.clientX;
    },
    onPointerUp: end,
    onPointerCancel: end,
    onPointerLeave: end,
  };
}
