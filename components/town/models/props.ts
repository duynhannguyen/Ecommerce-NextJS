import type { BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { SHELF } from "@/lib/town/shelves";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { BOOKS, book, pencil } from "./parts";

const prop = (draw: (model: PaperModel) => void): (() => BufferGeometry) =>
  once(() => {
    const model = new PaperModel();
    draw(model);
    return model.build();
  });

/** Things of the street and the shops. They stand on the ground. */
export const PROPS = {
  tree: prop((m) => {
    m.tube([0.1, 0.13, 0.5], 5, C.wood, [0, 0.25, 0]);
    m.cone([0.82, 0.95], 6, C.leafDark, [0, 0.85, 0]);
    m.cone([0.64, 0.85], 6, C.leaf, [0, 1.4, 0], [0, 0.5, 0]);
    m.cone([0.44, 0.75], 6, C.mint, [0, 1.92, 0], [0, 1, 0]);
  }),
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
    for (const z of [-0.7, 0.7]) m.box([0.5, 0.34, 0.12], C.wood, [0, 0.17, z]);
    m.box([0.62, 0.05, 1.9], C.blue, [0, 0.37, 0]);
    m.box([0.56, 0.1, 1.8], C.page, [0, 0.44, 0]);
    m.box([0.02, 0.012, 1.8], C.line, [0, 0.495, 0]);
  }),
  lamp: prop((m) => {
    m.tube([0.16, 0.2, 0.14], 6, C.ink, [0, 0.07, 0]);
    m.tube([0.05, 0.05, 2.3], 6, C.ink, [0, 1.2, 0]);
    m.cone([0.34, 0.26], 6, C.sun, [0, 2.62, 0]);
  }),
  counter: prop((m) => {
    m.box([3.2, 0.9, 0.9], C.blue, [0, 0.45, 0]);
    m.box([3.4, 0.1, 1.06], C.butter, [0, 0.95, 0]);
    for (let i = 0; i < 5; i++) {
      m.box([0.36, 0.5, 0.04], C.blueLight, [-1.2 + i * 0.6, 0.46, -0.46]);
    }
    m.box([0.6, 0.34, 0.46], C.rose, [0.9, 1.17, 0]);
    m.box([0.5, 0.26, 0.06], C.ink, [0.9, 1.45, 0.1], [0.4, 0, 0]);
    book(m, [0.14, 0.4, 0.5], C.leaf, [-0.8, 1.07, 0], [0, 0, Math.PI / 2]);
    for (const x of [-1.6, 1.6]) m.box([0.1, 2.6, 0.1], C.wood, [x, 1.3, 0.36]);
    m.box([3.6, 0.1, 1.5], C.sun, [0, 2.65, 0.1], [0.12, 0, 0]);
  }),
  bannerBoard: prop((m) => {
    for (const x of [-1.5, 1.5]) pencil(m, [x, 0, 0], 2.9, C.sun, 0.12);
    m.box([3, 1.7, 0.12], C.ink, [0, 1.75, 0]);
  }),
  shelf: prop((m) => {
    const { width, depth, low, high } = SHELF;
    m.box([width, high + 0.95, 0.06], C.butter, [0, (high + 0.95) / 2, -0.2]);
    for (const x of [-1, 1]) {
      m.box([0.08, high + 0.95, depth], C.wood, [
        x * (width / 2 - 0.04),
        (high + 0.95) / 2,
        0,
      ]);
    }
    for (const y of [low, high]) {
      m.box([width, 0.07, depth], C.wood, [0, y - 0.035, 0]);
    }
    m.box([width, low - 0.07, depth - 0.1], C.wood, [0, (low - 0.07) / 2, -0.04]);
  }),
  crane: prop((m) => {
    const front: Vec3 = [0, 0, 0.35];
    const back: Vec3 = [0, 0, -0.35];
    const top: Vec3 = [0, 0.13, 0];
    const under: Vec3 = [0, -0.14, 0];
    const neck: Vec3 = [0, 0.4, 0.66];
    for (const s of [-1, 1]) {
      const side: Vec3 = [s * 0.09, 0, 0];
      const tip: Vec3 = [s * 0.95, 0.3, 0.08];
      m.triangles(
        [front, side, top, front, under, side, back, top, side, back, side, under],
        C.white,
      );
      m.triangles([side, front, neck], C.white);
      m.triangles([side, back, [0, 0.42, -0.8]], C.paper);
      m.triangles([[0, 0.06, 0.24], tip, [0, 0.06, -0.24]], s > 0 ? C.sky : C.white);
    }
    m.triangles([neck, [0, 0.31, 0.62], [0, 0.28, 0.86]], C.sun);
  }),
};
