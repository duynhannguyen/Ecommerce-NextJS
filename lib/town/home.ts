// The study room: 8 x 8 cells of one unit. North is -z, the door is south.
import {
  decoration,
  middleOf,
  type Decoration,
  type Size,
} from "./decorations";
import type { Spot } from "./interactions";
import { rectAt, type Rect, type Vec2 } from "./shelves";

export const CELLS = 8;
const HALF = CELLS / 2;

export type OnFloor = { id: string; col: number; row: number; turn: number };
export type OnWall = { id: string; slot: number };
export type Layout = {
  paint: string | null;
  floor: OnFloor[];
  wall: OnWall[];
  /** Bought products that the customer does not want to show. */
  hidden: number[];
};
export const EMPTY_LAYOUT: Layout = {
  paint: null,
  floor: [],
  wall: [],
  hidden: [],
};

type Cells = { col: number; row: number; width: number; depth: number };
/** The desk with its chair, the bookshelf, and the way in. */
const TAKEN: Cells[] = [
  { col: 1, row: 0, width: 2, depth: 2 },
  { col: 4, row: 0, width: 3, depth: 1 },
  { col: 3, row: 5, width: 2, depth: 3 },
];

export const DESK: Vec2 = { x: -2, z: -3.5 };
export const CHAIR: Vec2 = { x: -2, z: -2.6 };
export const BOOKSHELF: Vec2 = { x: 1.5, z: -3.7 };

export const HOME = {
  bounds: { minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF } satisfies Rect,
  /** Out of reach of the door: a second press must not go out again. */
  entry: { x: 0, z: 2.2 } satisfies Vec2,
  exit: { x: 0, z: 3.65 } satisfies Vec2,
  deskStand: { x: -2, z: -1.7 } satisfies Vec2,
  shelfStand: { x: 1.5, z: -2.6 } satisfies Vec2,
  furniture: [
    rectAt(DESK, 2, 0.9),
    rectAt(CHAIR, 0.7, 0.6),
    rectAt(BOOKSHELF, 3, 0.6),
  ],
};

/** Places on the walls, from the south end of the west wall around the room. */
export const WALL_PLACES: { at: Vec2; rotationY: number }[] = [
  ...[2.6, 0.9, -0.8, -2.5].map((z) => ({
    at: { x: -HALF, z },
    rotationY: Math.PI / 2,
  })),
  ...[-3.2, -2, -0.8].map((x) => ({ at: { x, z: -HALF }, rotationY: 0 })),
  ...[-2.5, -0.8, 0.9, 2.6].map((z) => ({
    at: { x: HALF, z },
    rotationY: -Math.PI / 2,
  })),
];

const cellsOf = (
  [w, d]: Size,
  { col, row, turn }: Omit<OnFloor, "id">,
): Cells =>
  turn % 2
    ? { col, row, width: d, depth: w }
    : { col, row, width: w, depth: d };

const overlap = (a: Cells, b: Cells) =>
  a.col < b.col + b.width &&
  b.col < a.col + a.width &&
  a.row < b.row + b.depth &&
  b.row < a.row + a.depth;

type Standing = Extract<Decoration, { size: Size }>;
const standing = (id: string): Standing | null => {
  const item = decoration(id);
  return item && "size" in item ? item : null;
};

function fits(layout: Layout, thing: OnFloor): boolean {
  const item = standing(thing.id);
  if (!item) return false;
  const { col, row, turn } = thing;
  if (![col, row, turn].every(Number.isInteger) || turn < 0 || turn > 3) {
    return false;
  }
  const cells = cellsOf(item.size, thing);
  if (
    col < 0 ||
    row < 0 ||
    col + cells.width > CELLS ||
    row + cells.depth > CELLS
  ) {
    return false;
  }
  if (item.kind === "floor" && TAKEN.some((taken) => overlap(cells, taken))) {
    return false;
  }
  return !layout.floor.some((other) => {
    if (other.id === thing.id) return false;
    const there = standing(other.id)!;
    return (
      there.kind === item.kind && overlap(cells, cellsOf(there.size, other))
    );
  });
}

const slotFree = (layout: Layout, { id, slot }: OnWall) =>
  decoration(id)?.kind === "wall" &&
  Number.isInteger(slot) &&
  slot >= 0 &&
  slot < WALL_PLACES.length &&
  !layout.wall.some((other) => other.id !== id && other.slot === slot);

const without = <T extends { id: string }>(things: T[], id: string) =>
  things.filter((thing) => thing.id !== id);

/** The layout with the thing there, or null when it cannot stand there. */
export const placeOnFloor = (layout: Layout, thing: OnFloor): Layout | null =>
  fits(layout, thing)
    ? { ...layout, floor: [...without(layout.floor, thing.id), thing] }
    : null;

const hang = (layout: Layout, thing: OnWall): Layout | null =>
  slotFree(layout, thing)
    ? { ...layout, wall: [...without(layout.wall, thing.id), thing] }
    : null;

/** Near the middle of the room first. */
const CELLS_IN_ORDER = Array.from({ length: CELLS * CELLS }, (_, index) => ({
  col: index % CELLS,
  row: Math.floor(index / CELLS),
})).sort(
  (a, b) => Math.hypot(a.col - 3, a.row - 3) - Math.hypot(b.col - 3, b.row - 3),
);

/** Puts a thing at the first free place. Null: the room is full. */
export function firstPlace(layout: Layout, id: string): Layout | null {
  const item = decoration(id);
  if (!item) return null;
  if (item.kind === "paint") return { ...layout, paint: id };
  if (item.kind === "wall") {
    for (let slot = 0; slot < WALL_PLACES.length; slot++) {
      // The back wall first: the camera always sees it.
      const next = hang(layout, { id, slot: (slot + 4) % WALL_PLACES.length });
      if (next) return next;
    }
    return null;
  }
  for (const turn of [0, 1]) {
    for (const { col, row } of CELLS_IN_ORDER) {
      const next = placeOnFloor(layout, { id, col, row, turn });
      if (next) return next;
    }
  }
  return null;
}

/** Moves a thing to the next free place in a direction. Null: there is none. */
export function moveBy(
  layout: Layout,
  id: string,
  { x, z }: Vec2,
): Layout | null {
  const hung = layout.wall.find((thing) => thing.id === id);
  if (hung) {
    const step = x || -z;
    for (let slot = hung.slot + step; WALL_PLACES[slot]; slot += step) {
      const next = hang(layout, { id, slot });
      if (next) return next;
    }
    return null;
  }
  const thing = layout.floor.find((other) => other.id === id);
  if (!thing) return null;
  for (let step = 1; step < CELLS; step++) {
    const next = placeOnFloor(layout, {
      ...thing,
      col: thing.col + x * step,
      row: thing.row + z * step,
    });
    if (next) return next;
  }
  return null;
}

/** Turns a thing by 90 degrees, or further when it does not fit so. */
export function turn(layout: Layout, id: string): Layout | null {
  const thing = layout.floor.find((other) => other.id === id);
  if (!thing) return null;
  for (let step = 1; step < 4; step++) {
    const next = placeOnFloor(layout, {
      ...thing,
      turn: (thing.turn + step) % 4,
    });
    if (next) return next;
  }
  return null;
}

/** Puts a thing under a click: its middle comes as near as the cells allow. */
export function putAt(layout: Layout, id: string, at: Vec2): Layout | null {
  const thing = layout.floor.find((other) => other.id === id);
  const item = standing(id);
  if (!thing || !item) return null;
  const { width, depth } = cellsOf(item.size, thing);
  const near = (value: number, size: number) =>
    Math.min(CELLS - size, Math.max(0, Math.round(value + HALF - size / 2)));
  return placeOnFloor(layout, {
    ...thing,
    col: near(at.x, width),
    row: near(at.z, depth),
  });
}

export const putAway = (layout: Layout, id: string): Layout => ({
  ...layout,
  paint: layout.paint === id ? null : layout.paint,
  floor: without(layout.floor, id),
  wall: without(layout.wall, id),
});

export const isPlaced = ({ paint, floor, wall }: Layout, id: string) =>
  paint === id || [...floor, ...wall].some((thing) => thing.id === id);

const MAX_HIDDEN = 500;
const listOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v) => v && typeof v === "object") : [];

/**
 * A saved or sent room. What is not owned, does not fit or no longer exists is
 * dropped, and the rest stays.
 */
export function cleanLayout(value: unknown, owned: string[]): Layout {
  const raw = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const mine = (id: unknown): id is string =>
    typeof id === "string" && owned.includes(id);
  let layout: Layout = {
    ...EMPTY_LAYOUT,
    paint:
      mine(raw.paint) && decoration(raw.paint)?.kind === "paint"
        ? raw.paint
        : null,
    hidden: Array.isArray(raw.hidden)
      ? Array.from(new Set(raw.hidden))
          .filter((id): id is number => Number.isInteger(id) && id > 0)
          .slice(0, MAX_HIDDEN)
      : [],
  };
  for (const { id, col, row, turn } of listOf(raw.floor)) {
    if (!mine(id) || isPlaced(layout, id)) continue;
    const thing = { id, col, row, turn } as OnFloor;
    layout = placeOnFloor(layout, thing) ?? layout;
  }
  for (const { id, slot } of listOf(raw.wall)) {
    if (!mine(id) || isPlaced(layout, id)) continue;
    layout = hang(layout, { id, slot } as OnWall) ?? layout;
  }
  return layout;
}

/** Where a thing stands, for the model and for the walls of a walk. */
export function floorPlace(thing: OnFloor): { at: Vec2; size: Size } {
  const { size } = standing(thing.id)!;
  const { width, depth } = cellsOf(size, thing);
  return { at: middleOf(size, thing, CELLS), size: [width, depth] };
}

/** What a visitor cannot walk through. */
export function homeBoxes({ floor }: Layout): Rect[] {
  const things = floor
    .filter(({ id }) => standing(id)?.kind === "floor")
    .map((thing) => {
      const { at, size } = floorPlace(thing);
      return rectAt(at, size[0] - 0.3, size[1] - 0.3);
    });
  return [...HOME.furniture, ...things];
}

/** What the owner can use in the room, or a guest of a shared one. */
export const homeSpots = (own: boolean): Spot[] => [
  ...(own
    ? ([
        { at: HOME.deskStand, interaction: { kind: "decorate" } },
        { at: HOME.shelfStand, interaction: { kind: "bought" } },
      ] satisfies Spot[])
    : []),
  { at: HOME.exit, interaction: { kind: "leave-home" } },
];
