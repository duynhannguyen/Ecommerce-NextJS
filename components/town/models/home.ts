import { CircleGeometry, PlaneGeometry, type BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { BOOKSHELF, CELLS, CHAIR, DESK } from "@/lib/town/home";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { pencil } from "./parts";

const HALF = CELLS / 2;
const HIGH = 3.3;
const FLAT: Vec3 = [-Math.PI / 2, 0, 0];

/** The top of the desk, and of each board of the bookshelf. */
export const DESK_TOP = 0.78;
export const BOARDS = [1.62, 0.96, 0.3];
export const BOOKS_ON_BOARD = 8;

/** Bought things are smaller here than the models in the shop. */
export const SHELF_SCALE = 0.66;
export const DESK_SCALE = 0.5;

export const shelfPlace = (i: number): Vec3 => [
  BOOKSHELF.x - 1.23 + (i % BOOKS_ON_BOARD) * 0.352,
  BOARDS[Math.floor(i / BOOKS_ON_BOARD)],
  BOOKSHELF.z + 0.08,
];

/** Three in a row, between the lamp and the cup. */
export const deskPlace = (i: number): Vec3 => [
  DESK.x - 0.4 + (i % 3) * 0.42,
  DESK_TOP,
  DESK.z - 0.14 + Math.floor(i / 3) * 0.32,
];

function furniture(m: PaperModel) {
  const { x, z } = DESK;
  m.box([2, 0.08, 0.86], C.plank, [x, DESK_TOP - 0.04, z]);
  for (const s of [-1, 1]) {
    m.box([0.08, 0.7, 0.76], C.wood, [x + s * 0.9, 0.35, z]);
  }
  m.box([0.5, 0.2, 0.7], C.wood, [x + 0.6, 0.6, z]);
  m.box([0.14, 0.04, 0.04], C.ink, [x + 0.6, 0.6, z + 0.37]);
  // The lamp.
  m.tube([0.13, 0.15, 0.04], 8, C.ink, [x - 0.8, 0.8, z - 0.25]);
  m.box([0.035, 0.5, 0.035], C.ink, [x - 0.8, 1.04, z - 0.25], [0, 0, 0.15]);
  m.tube(
    [0.08, 0.18, 0.18],
    8,
    C.rose,
    [x - 0.78, 1.32, z - 0.18],
    [-0.4, 0, -0.3],
  );
  // Pencils in a cup.
  m.tube([0.08, 0.07, 0.16], 7, C.blue, [x + 0.82, 0.86, z - 0.28]);
  pencil(m, [x + 0.8, 0.86, z - 0.28], 0.14, C.sun, 0.02);
  pencil(m, [x + 0.85, 0.86, z - 0.26], 0.1, C.rose, 0.02);

  // The chair looks to the desk.
  m.box([0.56, 0.07, 0.5], C.blue, [CHAIR.x, 0.44, CHAIR.z]);
  m.box([0.56, 0.5, 0.06], C.blue, [CHAIR.x, 0.74, CHAIR.z + 0.24]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.box([0.06, 0.42, 0.06], C.wood, [
        CHAIR.x + sx * 0.23,
        0.21,
        CHAIR.z + sz * 0.2,
      ]);
    }
  }

  const shelf = BOOKSHELF;
  const top = BOARDS[0] + 0.68;
  m.box([3, top, 0.05], C.butter, [shelf.x, top / 2, shelf.z - 0.24]);
  for (const s of [-1, 1]) {
    m.box([0.07, top, 0.5], C.wood, [shelf.x + s * 1.47, top / 2, shelf.z]);
  }
  for (const y of [...BOARDS, top]) {
    m.box([3, 0.06, 0.5], C.wood, [shelf.x, y - 0.03, shelf.z]);
  }
  m.box([2.9, BOARDS[2] - 0.06, 0.42], C.wood, [
    shelf.x,
    (BOARDS[2] - 0.06) / 2,
    shelf.z - 0.02,
  ]);
}

/** The floor and the furniture that every room has. */
export const homeFloor = once((): BufferGeometry => {
  const m = new PaperModel();
  for (let i = 0; i < 8; i++) {
    m.box([CELLS, 0.1, 0.97], i % 2 ? C.wood : C.plank, [
      0,
      -0.05,
      -HALF + 0.5 + i,
    ]);
  }
  m.box([CELLS + 0.4, 0.4, CELLS + 0.4], C.page, [0, -0.31, 0]);
  m.box([CELLS + 0.6, 0.14, CELLS + 0.6], C.ink, [0, -0.58, 0]);
  m.group([0, 0.012, HALF - 0.45], FLAT, (g) =>
    g.shape(new PlaneGeometry(1.5, 0.7), C.blue),
  );
  furniture(m);
  return m.build();
});

/** Walls that only show their front, so that the camera looks through them. */
export function homeWalls(paper: string): BufferGeometry {
  const m = new PaperModel();
  const wall = (at: Vec3, turn: number) =>
    m.group(at, [0, turn, 0], (g) => {
      g.group([0, HIGH / 2, 0], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(CELLS, HIGH), paper),
      );
      g.group([0, 0.12, 0.01], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(CELLS, 0.24), C.white),
      );
      g.group([0, HIGH - 0.1, 0.01], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(CELLS, 0.2), C.wood),
      );
    });
  wall([0, 0, -HALF], 0);
  wall([-HALF, 0, 0], Math.PI / 2);
  wall([HALF, 0, 0], -Math.PI / 2);
  // The round window of an attic, over the bookshelf.
  const round = (radius: number, color: string, z: number) =>
    m.group([BOOKSHELF.x, 2.78, -HALF + z], [0, 0, Math.PI / 8], (g) =>
      g.shape(new CircleGeometry(radius, 8), color),
    );
  round(0.42, C.white, 0.02);
  round(0.33, C.sky, 0.03);
  return m.build();
}
