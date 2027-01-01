// What the rooms share. Each shop has its own file with its own look.
import { CircleGeometry, PlaneGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import type { Room } from "@/lib/town/rooms";
import { SHELF, TABLE, type Shelf } from "@/lib/town/shelves";
import { dice } from "../land";
import type { PaperModel, Vec3 } from "../paper-model";

export const ROOM_HIGH = 3.4;
export const FLAT: Vec3 = [-Math.PI / 2, 0, 0];

export type Side = "north" | "west" | "east";

/**
 * How a shop looks inside. Everything but `floor` and `decor` draws around its
 * own origin on the ground, and its front looks to +z.
 */
export type RoomLook = {
  /** The top of the floor is at y 0. The middle of the room is the origin. */
  floor(m: PaperModel, width: number, depth: number): void;
  /**
   * One wall. +z is into the room, and x goes along the wall. Use `sheet` for
   * the wall itself: it only shows its front, and the camera looks through it
   * from outside. `color` is the color of the category.
   */
  wall(m: PaperModel, long: number, side: Side, color: string): void;
  /** A shelf at a wall. Its boards are at SHELF.low and SHELF.high. */
  shelf(m: PaperModel): void;
  /** A table with a step at TABLE.low and TABLE.high. */
  table(m: PaperModel): void;
  /** The top is about 0.9 high. The keeper is behind it, at -z. */
  counter(m: PaperModel): void;
  /** In the place of a shelf or table that has no products yet. */
  spare(m: PaperModel, index: number, shelf: Shelf): void;
  /** The large things of the plan, rugs, and what hangs on the walls. */
  decor(m: PaperModel, room: Room): void;
};

/** A flat sheet that looks to +z. `at` is its middle. */
export const sheet = (
  m: PaperModel,
  w: number,
  h: number,
  color: string,
  [x, y, z]: Vec3,
) =>
  m.group([x, y, z], [0, 0, 0], (g) =>
    g.shape(new PlaneGeometry(w, h), color),
  );

/** Round rings on the ground, the largest first. */
export const rug = (
  m: PaperModel,
  x: number,
  z: number,
  rings: [radius: number, color: string][],
) =>
  rings.forEach(([radius, color], i) =>
    m.group([x, 0.012 + i * 0.005, z], FLAT, (g) =>
      g.shape(new CircleGeometry(radius, 48), color),
    ),
  );

/** A floor of boards with soft edges. Its top is at 0. */
export function planks(
  m: PaperModel,
  w: number,
  d: number,
  rows: number,
  colors: string[] = [C.wood, C.plank, C.wood, C.plankLight],
) {
  const next = dice(29);
  const wide = d / rows;
  for (let row = 0; row < rows; row++) {
    for (let from = -w / 2 - next() * 1.6; from < w / 2;) {
      const left = Math.max(from, -w / 2);
      const to = Math.min(from + 2.4, w / 2);
      if (to - left > 0.1) {
        m.box(
          [to - left - 0.015, 0.1, wide - 0.015],
          colors[Math.floor(next() * colors.length)],
          [(left + to) / 2, -0.05, -d / 2 + (row + 0.5) * wide],
          undefined,
          0.014,
        );
      }
      from += 2.4;
    }
  }
}

/** Painted boards on the lower part of a wall. They only show their front. */
export function panels(
  m: PaperModel,
  long: number,
  high: number,
  paint: string = C.plaster,
  trim: string = C.trunk,
  line: string = C.line,
) {
  sheet(m, long, high, paint, [0, high / 2, 0.01]);
  const count = Math.round(long / 0.5);
  for (let i = 1; i < count; i++) {
    const x = -long / 2 + (i * long) / count;
    sheet(m, 0.022, high - 0.24, line, [x, high / 2, 0.016]);
  }
  sheet(m, long, 0.16, trim, [0, 0.08, 0.02]);
  sheet(m, long, 0.09, trim, [0, high, 0.02]);
}

/** A plain shelf in any colors. */
export function plainShelf(
  m: PaperModel,
  { side, back, top, door }: Record<"side" | "back" | "top" | "door", string>,
) {
  const { width, depth, low, high } = SHELF;
  const up = high + 0.95;
  m.box([width - 0.1, up - 0.04, 0.06], back, [0, up / 2, -0.2]);
  for (const x of [-1, 1]) {
    m.box([0.1, up, depth], side, [x * (width / 2 - 0.05), up / 2, 0]);
  }
  m.box([width + 0.1, 0.09, depth + 0.08], top, [0, up + 0.03, 0]);
  for (const y of [low, high]) {
    m.box([width, 0.07, depth], side, [0, y - 0.035, 0]);
  }
  m.box([width - 0.1, low - 0.07, depth - 0.08], door, [
    0,
    (low - 0.07) / 2,
    -0.02,
  ]);
}

/** A plain table in any colors. The back of its step is at -z. */
export function plainTable(m: PaperModel, top: string, body: string) {
  const { width, depth, low, high } = TABLE;
  const half = depth / 2;
  m.box([width, 0.07, half], top, [0, low - 0.035, half / 2]);
  m.box([width, 0.07, half], top, [0, high - 0.035, -half / 2]);
  m.box([width - 0.16, low - 0.07, half - 0.08], body, [
    0,
    (low - 0.07) / 2,
    half / 2 - 0.04,
  ]);
  m.box([width - 0.16, high - 0.07, half - 0.08], body, [
    0,
    (high - 0.07) / 2,
    -half / 2 + 0.04,
  ]);
}
