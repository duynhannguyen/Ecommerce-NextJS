// Pieces that more than one building uses. A front wall looks to +z.
import { ExtrudeGeometry, Path, Shape } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { BUILDING } from "@/lib/town/map";
import type { PaperModel, Vec3 } from "./paper-model";

/** Half the width and half the depth of the walls, and their height. */
export const W = 2;
export const D = 1.5;
export const H = 2.4;
const WALL = 0.14;
const DOOR = { left: 0.5, right: 1.45, top: 1.75 };
const WINDOW = { left: -1.6, right: 0.1, bottom: 0.6, top: 1.7 };

export const BOOKS = [
  C.blue,
  C.sun,
  C.rose,
  C.leaf,
  C.blueLight,
  C.pink,
  C.ink,
  C.butter,
];

/** A wall in the plane of the page: its outline, and the holes in it. */
export function wall(
  model: PaperModel,
  outline: [number, number][],
  color: string,
  z: number,
  holes: [number, number][][] = [],
  depth = WALL,
) {
  const shape = new Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.holes = holes.map((points) => {
    const hole = new Path();
    points.forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y)));
    return hole;
  });
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  model.group([0, 0, z], [0, 0, 0], (m) => m.shape(geometry, color));
}

/** The bottom of a front wall, with the way through the door. */
export const doorway: [number, number][] = [
  [-W, 0],
  [DOOR.left, 0],
  [DOOR.left, DOOR.top],
  [DOOR.right, DOOR.top],
  [DOOR.right, 0],
  [W, 0],
];
export const shopWindow: [number, number][] = [
  [WINDOW.left, WINDOW.bottom],
  [WINDOW.left, WINDOW.top],
  [WINDOW.right, WINDOW.top],
  [WINDOW.right, WINDOW.bottom],
];

/** A closed book that stands up. */
export function book(
  model: PaperModel,
  [w, h, d]: Vec3,
  color: string,
  at: Vec3,
  turn: Vec3 = [0, 0, 0],
) {
  model.group(at, turn, (m) => {
    m.box([w * 0.7, h * 0.94, d * 0.96], C.page, [0, h / 2, 0.02 * d]);
    for (const s of [-1, 1]) {
      m.box([w * 0.15, h, d], color, [s * w * 0.425, h / 2, 0]);
    }
    m.box([w, h, d * 0.06], color, [0, h / 2, -d * 0.5]);
  });
}

/** The floor, the side walls and what the shop window shows. */
export function room(model: PaperModel, walls: string, trim: string) {
  model.box(
    [BUILDING.width - 0.06, 0.16, BUILDING.depth - 0.06],
    C.butter,
    [0, 0.08, 0],
  );
  for (const s of [-1, 1]) {
    model.box([WALL, H, 2 * D], walls, [s * (W - WALL / 2), H / 2, 0]);
    model.box([0.06, 0.9, 0.9], C.sky, [s * (W + 0.02), 1.3, 0.1]);
    const x = s * (W + 0.03);
    model.box([0.09, 0.07, 1.06], trim, [x, 0.82, 0.1]);
    model.box([0.09, 0.07, 1.06], trim, [x, 1.78, 0.1]);
    model.box([0.09, 0.9, 0.06], trim, [x, 1.3, 0.1]);
  }
  model.box([3.7, 0.05, 2.7], C.wood, [0, 0.18, 0]);
  for (const y of [0.75, 1.35]) {
    model.box([3.5, 0.06, 0.36], C.wood, [0, y, -0.28]);
    for (let i = 0; i < 17; i++) {
      const height = 0.32 + ((i * 7) % 5) * 0.035;
      model.box(
        [0.13, height, 0.24],
        BOOKS[(i * 3 + Math.round(y * 5)) % BOOKS.length],
        [-1.6 + i * 0.2, y + 0.03 + height / 2, -0.26],
      );
    }
  }
}

/** The light wall behind the shelves. It glows at night. */
export const lightWall = (model: PaperModel) =>
  model.box([3.7, 2.1, 0.06], "#ffe2a0", [0, 1.25, -0.5]);

/** The frames of the shop window and the door, and the open door. */
export function openings(model: PaperModel, trim: string, door: string) {
  const z = D + 0.02;
  const middle = (WINDOW.left + WINDOW.right) / 2;
  for (const y of [0.58, 1.72]) {
    model.box([1.84, 0.09, 0.14], trim, [middle, y, z]);
  }
  for (const x of [-1.62, 0.12]) {
    model.box([0.09, 1.2, 0.12], trim, [x, 1.15, z]);
  }
  model.box([0.05, 1.2, 0.12], trim, [middle, 1.15, z]);
  for (const x of [0.49, 1.46]) {
    model.box([0.09, 1.8, 0.14], trim, [x, 0.9, z]);
  }
  model.group([1.42, 0.05, D + 0.04], [0, 1.05, 0], (m) =>
    m
      .box([0.86, 1.64, 0.07], door, [-0.43, 0.86, 0])
      .box([0.5, 0.62, 0.09], C.sky, [-0.43, 1.2, 0])
      .box([0.08, 0.08, 0.16], C.ink, [-0.75, 0.75, 0]),
  );
  model.box([0.95, 0.1, 0.4], C.butter, [BUILDING.doorX, 0.05, D + 0.28]);
}

/** A strip of folded paper over the window and the door. */
export function awning(model: PaperModel, color: string, other: string) {
  const folds = 14;
  const step = 3.6 / folds;
  const x = (i: number) => -1.8 + i * step;
  const top = (i: number): Vec3 => [x(i), 2.12, D + 0.01];
  const low = (i: number): Vec3 => [
    x(i),
    1.78 + (i % 2 ? 0.07 : 0),
    D + 0.72,
  ];
  for (let i = 0; i < folds; i++) {
    const tip: Vec3 = [x(i + 0.5), 1.62, D + 0.73];
    model.triangles(
      [top(i), low(i), low(i + 1)]
        .concat([top(i), low(i + 1), top(i + 1)])
        .concat([low(i), tip, low(i + 1)]),
      i % 2 ? other : color,
    );
  }
}

/** A pencil that stands on its end. */
export function pencil(
  model: PaperModel,
  at: Vec3,
  height: number,
  color: string,
  radius = 0.11,
) {
  model.group(at, [0, 0, 0], (m) =>
    m
      .tube([radius, radius, height], 6, color, [0, height / 2, 0])
      .tube(
        [radius * 0.32, radius, radius * 1.8],
        6,
        C.wood,
        [0, height + radius * 0.9, 0],
      )
      .cone([radius * 0.33, radius * 0.7], 6, C.ink, [
        0,
        height + radius * 2.15,
        0,
      ]),
  );
}

/** Two sides of a roof with the ridge from front to back. */
export function gableSides(
  model: PaperModel,
  top: number,
  angle: number,
  side: (model: PaperModel, s: 1 | -1) => void,
) {
  for (const s of [-1, 1] as const) {
    model.group([0, top, 0], [0, 0, -s * angle], (m) => side(m, s));
  }
}
