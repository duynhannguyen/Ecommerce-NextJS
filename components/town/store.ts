import { create } from "zustand";
import { lookText, parseLook, type Look } from "@/lib/town/character";
import type { Interaction } from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";

export type Scene =
  | { kind: "street" }
  /** The study room of the visitor. */
  | { kind: "home" }
  | { kind: "shop"; shopKey: string; room: number };

export type Panel =
  | { kind: "product"; slug: string }
  | { kind: "search" }
  | { kind: "character" }
  /** The cranes and the quest of the day. */
  | { kind: "today" }
  | { kind: "quest" }
  /** A guest wants something that needs an account. */
  | { kind: "sign-in" }
  /** Not a dialog: the room stays in view. */
  | { kind: "decorate" }
  | { kind: "decorations" }
  | { kind: "bought" }
  | { kind: "share" }
  | { kind: "rewards" }
  | null;

const LOOK_KEY = "town-character";

/** The browser remembers the look. Without storage it is the first choice. */
function savedLook(): Look {
  try {
    return parseLook(localStorage.getItem(LOOK_KEY));
  } catch {
    return parseLook(null);
  }
}

type TownState = {
  look: Look;
  setLook(look: Look): void;
  scene: Scene;
  /** Where the visitor enters the scene. The player moves on from there. */
  at: Vec2;
  /** The direction of the face there. 0 looks south (+z). */
  facing: number;
  panel: Panel;
  near: Interaction | null;
  /** Enters a scene, or another place of the same scene. */
  go(scene: Scene, at: Vec2, facing?: number): void;
  open(panel: Panel): void;
  setNear(near: Interaction | null): void;
};

export const useTown = create<TownState>()((set) => ({
  look: savedLook(),
  setLook: (look) => {
    set({ look });
    try {
      localStorage.setItem(LOOK_KEY, lookText(look));
    } catch {
      // Blocked storage: the look lasts for this visit.
    }
  },
  scene: { kind: "street" },
  at: TOWN.spawn,
  facing: Math.PI,
  panel: null,
  near: null,
  go: (scene, at, facing = Math.PI) =>
    // A copy: the player looks for a new object, and two rooms can have the
    // same place.
    set({ scene, at: { ...at }, facing, panel: null, near: null }),
  open: (panel) => set({ panel }),
  setNear: (near) => set({ near }),
}));
