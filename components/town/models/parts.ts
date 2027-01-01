// Pieces that more than one building uses. A front wall looks to +z.
import { ExtrudeGeometry, Path, Shape } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { BUILDING } from "@/lib/town/map";
import type { PaperModel, Vec3 } from "./paper-model";
import { flowers } from "./plants";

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

/** A window in a side wall: glass with a stripe of light, and its frame. */
function sideWindow(model: PaperModel, s: number, trim: string) {
  const x = s * (W + 0.01);
  model.box([0.05, 0.98, 1], C.glass, [x, 1.32, 0.1]);
  for (const [z, wide] of [[-0.12, 0.16], [0.14, 0.07]]) {
    model.box([0.012, 1.02, wide], C.glassLight, [x + s * 0.027, 1.32, z], [0.5, 0, 0]);
  }
  const out = s * (W + 0.05);
  for (const z of [-0.45, 0.1, 0.65]) {
    model.box([0.1, 1.1, 0.09], trim, [out, 1.32, z]);
  }
  for (const y of [0.83, 1.36, 1.84]) {
    model.box([0.1, 0.08, 1.16], trim, [out, y, 0.1]);
  }
  model.box([0.24, 0.07, 1.36], C.stone, [s * (W + 0.1), 0.76, 0.1]);
}

/** The floor, the side walls and what the shop window shows. */
export function room(model: PaperModel, walls: string, trim: string) {
  const { width, depth, doorX } = BUILDING;
  model.box([width - 0.06, 0.16, depth - 0.06], C.stoneDark, [0, 0.08, 0]);
  // A foot of stones all around, open at the door.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      model.box([0.12, 0.34, 0.6], i % 2 ? C.stoneCool : C.stone, [
        s * (W + 0.03),
        0.24,
        -1.24 + i * 0.62,
      ]);
    }
  }
  for (let i = 0; i < 4; i++) {
    model.box([0.58, 0.34, 0.12], i % 2 ? C.stone : C.stoneCool, [
      -1.72 + i * 0.6,
      0.24,
      D + 0.02,
    ]);
  }
  model.box([0.52, 0.34, 0.12], C.stone, [W - 0.24, 0.24, D + 0.02]);
  for (const s of [-1, 1]) {
    model.box([WALL, H, 2 * D], walls, [s * (W - WALL / 2), H / 2, 0]);
    sideWindow(model, s, trim);
    // The posts at the corners, and the beam between them.
    for (const z of [-1, 1]) {
      model.box([0.18, H, 0.18], C.timber, [s * (W - 0.03), H / 2, z * (D - 0.03)]);
    }
    model.box([0.16, 0.16, 2 * D], C.timber, [s * (W - 0.02), H - 0.06, 0]);
  }
  model.box([2 * W, 0.16, 0.16], C.timber, [0, H - 0.06, -D + 0.02]);
  model.box([3.7, 0.05, 2.7], C.wood, [0, 0.18, 0]);
  for (const y of [0.75, 1.35]) {
    model.box([3.5, 0.06, 0.36], C.timber, [0, y, -0.28]);
    for (let i = 0; i < 17; i++) {
      const height = 0.32 + ((i * 7) % 5) * 0.035;
      model.box(
        [0.15, height, 0.24],
        BOOKS[(i * 3 + Math.round(y * 5)) % BOOKS.length],
        [-1.6 + i * 0.2, y + 0.03 + height / 2, -0.26],
        undefined,
        0,
      );
    }
  }
  // Two steps at the door.
  model.box([1.24, 0.1, 0.62], C.stone, [doorX, 0.05, D + 0.3]);
  model.box([1.04, 0.1, 0.34], C.stoneWarm, [doorX, 0.14, D + 0.16]);
}

/** The light wall behind the shelves. It glows at night. */
export const lightWall = (model: PaperModel) =>
  model.box([3.7, 2.1, 0.06], C.glow, [0, 1.25, -0.5]);

/** A small lamp at the door. The glass is a part of `glow`. */
function doorLamp(model: PaperModel, x: number) {
  const z = D + 0.2;
  model.box([0.05, 0.05, 0.26], C.case, [x, 1.72, D + 0.1]);
  model.cone([0.12, 0.1], 10, C.case, [x, 1.68, z]);
  model.ball([0.075, 0.095, 0.075], C.glow, [x, 1.57, z]);
}

/** The frames of the shop window and the door, and the open door. */
export function openings(model: PaperModel, trim: string, door: string) {
  const z = D + 0.02;
  const middle = (WINDOW.left + WINDOW.right) / 2;
  for (const y of [0.6, 1.72]) {
    model.box([1.88, 0.1, 0.16], trim, [middle, y, z]);
  }
  for (const x of [-1.62, 0.12]) {
    model.box([0.1, 1.22, 0.14], trim, [x, 1.15, z]);
  }
  for (const x of [-1.03, -0.47]) {
    model.box([0.045, 1.14, 0.08], trim, [x, 1.15, z]);
  }
  model.box([1.72, 0.045, 0.08], trim, [middle, 1.4, z]);
  // A box with flowers under the window.
  model.box([1.9, 0.07, 0.3], C.stone, [middle, 0.53, D + 0.13]);
  model.box([1.66, 0.2, 0.24], C.timber, [middle, 0.4, D + 0.2]);
  flowers(model, [middle, 0.55, D + 0.24], 1.6);

  for (const x of [0.48, 1.47]) {
    model.box([0.1, 1.82, 0.16], trim, [x, 0.91, z]);
  }
  model.box([1.16, 0.11, 0.18], trim, [0.975, 1.8, z]);
  doorLamp(model, 1.72);
  model.group([1.42, 0.05, D + 0.04], [0, 1.05, 0], (m) => {
    m.box([0.86, 1.64, 0.07], door, [-0.43, 0.94, 0]);
    m.box([0.62, 0.76, 0.09], C.white, [-0.43, 1.3, 0]);
    m.box([0.52, 0.66, 0.1], C.glass, [-0.43, 1.3, 0]);
    m.box([0.06, 0.66, 0.11], C.white, [-0.43, 1.3, 0]);
    m.box([0.58, 0.44, 0.09], trim, [-0.43, 0.56, 0]);
    m.ball([0.05, 0.05, 0.09], C.sun, [-0.76, 0.86, 0]);
  });
}

/** Striped cloth over the window and the door, with round ends. */
export function awning(model: PaperModel, color: string, other: string) {
  const stripes = 9;
  const step = 3.78 / stripes;
  const drop = 0.36;
  const out = 0.78;
  const long = Math.hypot(drop, out);
  const angle = Math.atan2(drop, out);
  const high = 2.16;
  for (let i = 0; i < stripes; i++) {
    const paint = i % 2 ? other : color;
    const x = -1.89 + (i + 0.5) * step;
    model.box(
      [step, 0.045, long],
      paint,
      [x, high - drop / 2, D + 0.02 + out / 2],
      [angle, 0, 0],
      0.012,
    );
    const z = D + 0.02 + out;
    model.box([step, 0.13, 0.04], paint, [x, high - drop - 0.06, z], undefined, 0.01);
    model.tube([step / 2, step / 2, 0.04], 14, paint, [x, high - drop - 0.12, z], [
      Math.PI / 2,
      0,
      0,
    ]);
  }
  model.box([3.86, 0.09, 0.1], C.timber, [0, high + 0.02, D + 0.03]);
}

/** A pencil that stands on its end. */
export function pencil(
  model: PaperModel,
  at: Vec3,
  height: number,
  color: string,
  radius = 0.11,
) {
  const tip = height + radius * 1.8;
  model.group(at, [0, 0, 0], (m) =>
    m
      .prism([radius, radius, height], 6, color, [0, height / 2, 0])
      .prism([radius * 0.32, radius, radius * 1.8], 6, C.wood, [
        0,
        height + radius * 0.9,
        0,
      ])
      .cone([radius * 0.33, radius * 0.7], 6, C.ink, [0, tip + radius * 0.35, 0]),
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

/** Rows of round tiles on one side of a roof. `long` is from ridge to eave. */
export function tiles(
  model: PaperModel,
  s: 1 | -1,
  long: number,
  wide: number,
  color: string,
  dark: string,
) {
  model.box([long, 0.12, wide], dark, [(s * long) / 2, 0.06, 0]);
  const rows = Math.round(wide / 0.27);
  for (let i = 0; i < rows; i++) {
    const z = -wide / 2 + ((i + 0.5) * wide) / rows;
    for (const [from, to, lift] of [
      [0.02, long * 0.36, 0.2],
      [long * 0.34, long * 0.69, 0.17],
      [long * 0.67, long + 0.05, 0.14],
    ]) {
      model.limb([s * from, lift - 0.03, z], [s * to, lift - 0.07, z], color, 0.085, 0.095);
    }
  }
  model.box([0.1, 0.16, wide + 0.06], C.timber, [s * (long - 0.02), 0, 0]);
  for (const end of [-1, 1]) {
    model.box([long, 0.2, 0.1], C.plaster, [(s * long) / 2, 0.03, end * (wide / 2 + 0.03)]);
  }
}

/** The ridge that covers where two sides of a roof meet. */
export function ridge(model: PaperModel, y: number, wide: number, color: string) {
  const lying: Vec3 = [Math.PI / 2, 0, 0];
  model.tube([0.15, 0.15, wide + 0.2], 16, color, [0, y, 0], lying);
  for (const end of [-1, 1]) {
    model.tube([0.2, 0.2, 0.12], 16, color, [0, y, end * (wide / 2 + 0.08)], lying);
  }
}
