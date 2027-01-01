import type { BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { SHELF } from "@/lib/town/shelves";
import { dice, leaves } from "./land";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { BOOKS, book, pencil } from "./parts";
import { pot } from "./plants";

const prop = (
  draw: (model: PaperModel) => void,
  split = 0.8,
): (() => BufferGeometry) =>
  once(() => {
    const model = new PaperModel();
    draw(model);
    return model.shade({ cell: 0.1, reach: 0.9, split }).build();
  });

/** The middle of the light of a street lamp. */
export const LAMP_LIGHT = 2.74;

/** Things of the street and the shops. They stand on the ground. */
export const PROPS = {
  tree: prop((m) => {
    m.limb([0, 0.12, 0], [0.03, 1.5, 0], C.trunk, 0.13, 0.08);
    m.limb([0.02, 1.05, 0], [0.36, 1.6, 0.1], C.trunk, 0.06, 0.04);
    leaves(m, [0, 2.05, 0], 0.98, dice(11), 6);
  }, 0),
  bush: prop((m) => leaves(m, [0, 0.33, 0], 0.5, dice(5), 4, 10), 0),
  grass: prop((m) => {
    for (let i = 0; i < 5; i++) {
      const turn = i * 1.3;
      m.prism(
        [0.004, 0.03, 0.22 + (i % 3) * 0.06],
        3,
        i % 2 ? C.treeLight : C.tree,
        [Math.cos(turn) * 0.06, 0.12, Math.sin(turn) * 0.06],
        [Math.sin(turn) * 0.3, turn, -Math.cos(turn) * 0.3],
      );
    }
  }),
  daisy: prop((m) => {
    m.prism([0.012, 0.012, 0.2], 4, C.tree, [0, 0.1, 0]);
    m.ball([0.075, 0.03, 0.075], C.white, [0, 0.21, 0]);
    m.ball([0.032, 0.035, 0.032], C.sun, [0, 0.23, 0]);
  }),
  pot: prop((m) => pot(m, [0, 0, 0], 1, C.pink)),
  pencil: prop((m) => pencil(m, [0, 0, 0], 0.8, C.sun)),
  crate: prop((m) => {
    m.box([1.2, 0.36, 0.55], C.wood, [0, 0.2, 0]);
    for (let i = 0; i < 7; i++) {
      book(
        m,
        [0.12, 0.36 + (i % 3) * 0.05, 0.34],
        BOOKS[(i * 3) % BOOKS.length],
        [-0.45 + i * 0.15, 0.26, 0],
        [0, 0, i === 6 ? -0.2 : 0],
      );
    }
  }),
  /** The seat is a book, open on its back. Long side: z. */
  bench: prop((m) => {
    for (const z of [-0.68, 0.68]) {
      m.box([0.5, 0.06, 0.16], C.timberDark, [0, 0.03, z]);
      m.box([0.12, 0.34, 0.12], C.timber, [0, 0.19, z]);
      m.box([0.5, 0.06, 0.14], C.timber, [0, 0.33, z]);
    }
    m.box([0.66, 0.05, 1.9], C.tile, [0, 0.38, 0]);
    for (const s of [-1, 1]) {
      m.box([0.3, 0.1, 1.82], C.page, [s * 0.155, 0.45, 0], [0, 0, s * 0.06]);
      for (let i = 0; i < 6; i++) {
        m.box(
          [0.18, 0.006, 0.03],
          C.line,
          [s * 0.16, 0.51, -0.6 + i * 0.24],
          [0, 0, s * 0.06],
        );
      }
    }
    m.box([0.07, 0.012, 1.1], C.red, [0.05, 0.51, 0.42]);
  }),
  lamp: prop((m) => {
    m.tube([0.2, 0.26, 0.12], 16, C.stoneDark, [0, 0.06, 0]);
    m.tube([0.09, 0.15, 0.3], 12, C.case, [0, 0.27, 0]);
    m.tube([0.045, 0.06, 2.1], 10, C.case, [0, 1.45, 0]);
    m.ball([0.08, 0.05, 0.08], C.sun, [0, 2.5, 0]);
    m.tube([0.17, 0.1, 0.07], 12, C.case, [0, 2.57, 0]);
    m.spin(
      [
        [0.03, 0.2, 0.6, 1],
        [0.1, 0.13, 0.7, 1],
        [0.27, 0, 0.5, 1],
        [0.28, -0.03, 1, 0],
        [0.2, -0.04, 0, -1],
        [0, -0.04, 0, -1],
      ],
      C.red,
      [0, 2.94, 0],
    );
    m.ball([0.045, 0.06, 0.045], C.sun, [0, 3.17, 0]);
  }),
  counter: prop((m) => {
    m.box([3.2, 0.9, 0.9], C.tile, [0, 0.45, 0]);
    m.box([3.3, 0.14, 1], C.tileDark, [0, 0.07, 0]);
    m.box([3.44, 0.1, 1.1], C.wood, [0, 0.95, 0]);
    for (let i = 0; i < 5; i++) {
      m.box([0.5, 0.56, 0.05], C.plaster, [-1.24 + i * 0.62, 0.5, -0.45]);
      m.box([0.38, 0.44, 0.05], C.blueLight, [-1.24 + i * 0.62, 0.5, -0.47]);
    }
    m.box([0.6, 0.3, 0.46], C.red, [0.9, 1.15, 0]);
    m.box([0.5, 0.28, 0.06], C.case, [0.9, 1.43, 0.1], [0.4, 0, 0]);
    for (let i = 0; i < 6; i++) {
      m.ball([0.035, 0.02, 0.035], C.white, [
        0.74 + (i % 3) * 0.16,
        1.31,
        -0.16 + Math.floor(i / 3) * 0.13,
      ]);
    }
    book(m, [0.14, 0.4, 0.5], C.leaf, [-0.8, 1.07, 0], [0, 0, Math.PI / 2]);
    book(
      m,
      [0.1, 0.36, 0.46],
      C.sun,
      [-0.78, 1.19, 0.02],
      [0, 0.2, Math.PI / 2],
    );
    pot(m, [-1.4, 1, 0.05], 0.7, C.pink);
    // No roof: it would be between the camera and the square.
  }),
  bannerBoard: prop((m) => {
    for (const x of [-1.62, 1.62]) {
      m.tube([0.26, 0.3, 0.14], 16, C.stoneDark, [x, 0.07, 0]);
      pencil(m, [x, 0.1, 0], 2.9, C.sun, 0.13);
      m.tube([0.14, 0.14, 0.12], 6, C.metal, [x, 0.5, 0]);
    }
    m.box([3.06, 1.76, 0.1], C.timber, [0, 1.75, 0]);
    m.box([3.24, 0.14, 0.34], C.red, [0, 2.72, 0]);
    m.box([3.04, 0.1, 0.24], C.redDark, [0, 2.83, 0]);
    for (const x of [-1, 0, 1]) pot(m, [x, 0, 0.1], 0.95, x ? C.pink : C.sun);
  }),
  shelf: prop((m) => {
    const { width, depth, low, high } = SHELF;
    const top = high + 0.95;
    m.box([width - 0.1, top - 0.04, 0.06], C.butter, [0, top / 2, -0.2]);
    for (const x of [-1, 1]) {
      m.box([0.1, top, depth], C.wood, [x * (width / 2 - 0.05), top / 2, 0]);
    }
    m.box([width + 0.1, 0.09, depth + 0.08], C.trunk, [0, top + 0.03, 0]);
    for (const y of [low, high]) {
      m.box([width, 0.07, depth], C.wood, [0, y - 0.035, 0]);
      m.box([width - 0.2, 0.05, 0.03], C.trunk, [0, y - 0.05, depth / 2]);
    }
    m.box([width - 0.1, low - 0.07, depth - 0.12], C.wood, [
      0,
      (low - 0.07) / 2,
      -0.04,
    ]);
    // Doors under the lowest board.
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * ((width - 0.24) / 4);
      m.box([(width - 0.24) / 4 - 0.05, low - 0.24, 0.04], C.plank, [
        x,
        0.35,
        0.16,
      ]);
      m.ball([0.03, 0.03, 0.03], C.trunk, [
        x + (i % 2 ? -0.38 : 0.38),
        0.4,
        0.2,
      ]);
    }
    m.box([width, 0.08, depth], C.trunk, [0, 0.04, 0]);
  }, 0.65),
  crane: once(() => {
    const m = new PaperModel();
    const front: Vec3 = [0, 0, 0.35];
    const back: Vec3 = [0, 0, -0.35];
    const top: Vec3 = [0, 0.13, 0];
    const under: Vec3 = [0, -0.14, 0];
    const neck: Vec3 = [0, 0.4, 0.66];
    for (const s of [-1, 1]) {
      const side: Vec3 = [s * 0.09, 0, 0];
      const tip: Vec3 = [s * 0.95, 0.3, 0.08];
      m.triangles(
        [
          front,
          side,
          top,
          front,
          under,
          side,
          back,
          top,
          side,
          back,
          side,
          under,
        ],
        C.red,
      );
      m.triangles([side, front, neck], C.red);
      m.triangles([side, back, [0, 0.42, -0.8]], C.pink);
      m.triangles(
        [[0, 0.06, 0.24], tip, [0, 0.06, -0.24]],
        s > 0 ? C.sun : C.orange,
      );
    }
    m.triangles([neck, [0, 0.31, 0.62], [0, 0.28, 0.86]], C.ink);
    return m.build();
  }),
};
