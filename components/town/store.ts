import { create } from "zustand";
import type { Interaction } from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";

export type Scene =
  | { kind: "street" }
  | { kind: "shop"; shopKey: string; room: number };

export type Panel =
  | { kind: "product"; slug: string }
  | { kind: "search" }
  | { kind: "character" }
  | null;

type TownState = {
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
  scene: { kind: "street" },
  at: TOWN.spawn,
  facing: Math.PI,
  panel: null,
  near: null,
  go: (scene, at, facing = Math.PI) =>
    set({ scene, at, facing, panel: null, near: null }),
  open: (panel) => set({ panel }),
  setNear: (near) => set({ near }),
}));
