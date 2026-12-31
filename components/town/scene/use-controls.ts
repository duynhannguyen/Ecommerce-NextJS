import { useEffect, useRef, type MutableRefObject } from "react";
import { isMoveKey, keyVector } from "@/lib/town/movement";
import type { Interaction } from "@/lib/town/interactions";
import type { Vec2 } from "@/lib/town/shelves";

/** What the visitor wants now. The scene reads it once for each frame. */
export type Controls = {
  /** On the screen: up is -z. The length is 0 to 1. */
  direction(): Vec2;
  /** 1 turns the view to the left, -1 to the right. */
  turn(): number;
  yaw: number;
  /** Where the face of the visitor looks. The player writes it. */
  heading: number;
  stick: Vec2;
  /** The place that a click asked for. */
  target: Vec2 | null;
  /** What to use on arrival there. */
  then: Interaction | null;
  goTo(target: Vec2, then?: Interaction): void;
  /** Counts the presses, so that one press works once. */
  interact: number;
};

/** Places where the keys belong to something else. */
const OWN_KEYS =
  'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]';
const OWN_ENTER = "a, button";

/**
 * Listens on the window. Not `enabled` while a dialog, the cart or a menu is
 * open: then the visitor stands still.
 */
export function useControls(enabled: boolean): MutableRefObject<Controls> {
  const pressed = useRef(new Set<string>());
  const controls = useRef<Controls>({
    direction() {
      const { stick } = this;
      const moved = stick.x !== 0 || stick.z !== 0;
      return moved ? stick : keyVector(pressed.current);
    },
    turn: () =>
      Number(pressed.current.has("KeyQ")) - Number(pressed.current.has("KeyR")),
    yaw: 0,
    heading: Math.PI,
    stick: { x: 0, z: 0 },
    target: null,
    then: null,
    goTo(target, then) {
      this.target = target;
      this.then = then ?? null;
    },
    interact: 0,
  });

  useEffect(() => {
    if (!enabled) return;
    const keys = pressed.current;
    const current = controls.current;
    const release = () => {
      keys.clear();
      current.stick = { x: 0, z: 0 };
      current.target = null;
    };
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const element = event.target instanceof Element ? event.target : null;
      if (element?.closest(OWN_KEYS)) return;
      if (event.code === "Enter" && element?.closest(OWN_ENTER)) return;
      if (event.code === "KeyE" || event.code === "Enter") {
        if (!event.repeat) current.interact++;
        event.preventDefault();
        return;
      }
      if (isMoveKey(event.code)) {
        current.target = null;
        event.preventDefault();
      }
      keys.add(event.code);
    };
    const up = (event: KeyboardEvent) => keys.delete(event.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    // The key can come up in another window: nobody would tell us.
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      release();
    };
  }, [enabled]);

  return controls;
}
