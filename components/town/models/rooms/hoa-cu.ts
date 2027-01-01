// A painter's studio: white walls, splashes of paint, and a half-done picture.
import { CircleGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import { dice } from "../land";
import type { PaperModel, Vec3 } from "../paper-model";
import { FLAT, panels, plainTable, ROOM_HIGH, sheet, type RoomLook } from "./kit";

const RAINBOW = [C.red, C.orange, C.sun, C.leaf, C.tile, C.blueLight, C.rose];
const paint = (i: number) => RAINBOW[i % RAINBOW.length];
const ACROSS: Vec3 = [0, 0, Math.PI / 2];

/** A round spot or a part of it, looking to +z. */
const disc = (m: PaperModel, r: number, color: string, at: Vec3, from = 0, long = Math.PI * 2, sides = 14) =>
  m.group(at, [0, 0, 0], (g) => g.shape(new CircleGeometry(r, sides, from, long), color));

/**
 * A floor of flat boards with thin gaps. It needs far fewer triangles than
 * boards with thickness.
 */
export function boards(m: PaperModel, w: number, d: number, rows: number, colors: string[], gap: string = C.line) {
  const next = dice(29);
  const wide = d / rows;
  m.group([0, -0.012, 0], FLAT, (g) => sheet(g, w, d, gap, [0, 0, 0]));
  for (let row = 0; row < rows; row++) {
    const z = -d / 2 + (row + 0.5) * wide;
    for (let from = -w / 2 - next() * 2; from < w / 2; from += 2.8) {
      const left = Math.max(from, -w / 2);
      const to = Math.min(from + 2.8, w / 2);
      const color = colors[Math.floor(next() * colors.length)];
      if (to - left < 0.1) continue;
      m.group([(left + to) / 2, 0, z], FLAT, (g) => sheet(g, to - left - 0.02, wide - 0.02, color, [0, 0, 0]));
    }
  }
}

/** A canvas without a frame. `kind`: hills, sun or flower. Its back is at z 0. */
function canvas(m: PaperModel, w: number, h: number, kind: number, at: Vec3) {
  m.group(at, [0, 0, 0], (g) => {
    g.box([w, h, 0.05], C.page, [0, 0, 0.025]);
    const u = Math.min(w, h);
    sheet(g, w - 0.08, h - 0.08, [C.sky, C.butter, C.mint][kind % 3], [0, 0, 0.056]);
    if (kind % 3 === 0) {
      disc(g, w * 0.3, C.leaf, [-w * 0.15, -h / 2 + 0.04, 0.062], 0, Math.PI);
      disc(g, w * 0.26, C.leafDark, [w * 0.19, -h / 2 + 0.04, 0.068], 0, Math.PI);
      disc(g, u * 0.13, C.sun, [w * 0.22, h * 0.2, 0.062]);
    } else if (kind % 3 === 1) {
      disc(g, u * 0.24, C.orange, [0, -h * 0.05, 0.062], 0, Math.PI);
      for (let i = 0; i < 5; i++) {
        const a = 0.3 + i * 0.63;
        g.box([u * 0.14, 0.035, 0.006], C.orange, [Math.cos(a) * u * 0.34, -h * 0.05 + Math.sin(a) * u * 0.34, 0.062], [0, 0, a], 0);
      }
      sheet(g, w - 0.08, h * 0.3, C.tile, [0, -h * 0.35 + 0.04, 0.068]);
    } else {
      g.box([0.035, h * 0.45, 0.006], C.leafDark, [0, -h * 0.2, 0.062], undefined, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        disc(g, u * 0.12, C.rose, [Math.cos(a) * u * 0.15, h * 0.12 + Math.sin(a) * u * 0.15, 0.062 + (i % 2) * 0.006]);
      }
      disc(g, u * 0.09, C.sun, [0, h * 0.12, 0.076]);
    }
  });
}

function colorWheel(m: PaperModel, r: number) {
  disc(m, r + 0.08, C.wood, [0, 0, 0.012], 0, Math.PI * 2, 36);
  const wheel = [C.red, C.redDark, C.orange, C.sun, C.butter, C.treeLight, C.leaf, C.leafDark, C.tile, C.blue, C.blueLight, C.rose];
  wheel.forEach((color, i) => disc(m, r, color, [0, 0, 0.022], (i / 12) * Math.PI * 2, Math.PI / 6, 3));
  disc(m, r * 0.3, C.white, [0, 0, 0.03]);
}

/** A jar with brushes. */
function jar(m: PaperModel, at: Vec3, seed = 0, color: string = C.glass) {
  m.group(at, [0, 0, 0], (g) => {
    g.tube([0.085, 0.075, 0.18], 10, color, [0, 0.09, 0]);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.045;
      const z = i % 2 ? 0.025 : -0.025;
      const tip: Vec3 = [x * 2.6, 0.38 + ((i + seed) % 3) * 0.03, z * 2];
      g.box([0.022, tip[1] - 0.1, 0.022], C.wood, [(x + tip[0]) / 2, (tip[1] + 0.12) / 2, (z + tip[2]) / 2], [(tip[2] - z) / (tip[1] - 0.12), 0, -(tip[0] - x) / (tip[1] - 0.12)], 0);
      g.ball([0.022, 0.045, 0.022], paint(i + seed), [tip[0] * 1.07, tip[1] + 0.04, tip[2]], undefined, undefined, 5);
    }
  });
}

/** A pot of paint: the paint shows at the top and runs down. */
function tin(m: PaperModel, [x, y, z]: Vec3, color: string, r = 0.1) {
  m.tube([r, r, r * 1.5], 12, C.metal, [x, y + r * 0.75, z]);
  m.tube([r * 0.9, r * 0.9, 0.02], 12, color, [x, y + r * 1.5 + 0.006, z]);
  m.box([r * 0.5, r * 0.8, 0.02], color, [x, y + r * 1.1, z + r], undefined, 0);
}

function palette(m: PaperModel, at: Vec3, turn: Vec3) {
  m.group(at, turn, (g) => {
    g.ball([0.24, 0.025, 0.17], C.wood, [0, 0, 0], undefined, undefined, 16);
    for (let i = 0; i < 5; i++) {
      const a = 0.4 + i * 0.75;
      g.ball([0.038, 0.02, 0.038], paint(i), [Math.cos(a) * 0.15, 0.022, Math.sin(a) * 0.1], undefined, undefined, 6);
    }
  });
}

/** The back is at z 0, and it comes out up to z 0.85. */
const SPARES: ((m: PaperModel) => void)[] = [
  // A rack with rolls of paper in all colors.
  (m) => {
    for (const x of [-1.75, 0, 1.75]) {
      m.box([0.1, 2.1, 0.12], C.wood, [x, 1.05, 0.1]);
      m.box([0.14, 0.09, 0.7], C.trunk, [x, 0.045, 0.38]);
    }
    for (let row = 0; row < 4; row++) {
      for (const s of [-1, 1]) {
        const y = 0.5 + row * 0.47;
        const color = paint(row * 2 + (s > 0 ? 1 : 0));
        m.tube([0.16, 0.16, 1.45], 16, color, [s * 0.875, y, 0.27], ACROSS);
        for (const e of [-1, 1]) {
          m.tube([0.1, 0.1, 0.02], 10, C.paper, [s * 0.875 + e * 0.735, y, 0.27], ACROSS);
          m.tube([0.035, 0.035, 0.03], 8, C.trunk, [s * 0.875 + e * 0.745, y, 0.27], ACROSS);
        }
        // A loose end of the paper.
        if ((row + s + 1) % 3 === 0) m.box([0.7, 0.34, 0.015], color, [s * 0.9, y - 0.2, 0.43], undefined, 0);
      }
    }
  },
  // A board with brushes, over a cabinet with drawers.
  (m) => {
    m.box([3.5, 1.15, 0.06], C.plankLight, [0, 1.6, 0.04]);
    for (const y of [1.02, 2.18]) m.box([3.62, 0.08, 0.1], C.trunk, [0, y, 0.05]);
    for (let i = 0; i < 13; i++) {
      const x = -1.56 + i * 0.26;
      const long = 0.42 + ((i * 5) % 4) * 0.07;
      m.ball([0.025, 0.025, 0.04], C.ink, [x, 2.05, 0.1], undefined, undefined, 6);
      m.box([0.045, long, 0.04], i % 3 ? C.wood : paint(i), [x, 2.02 - long / 2, 0.11], undefined, 0);
      m.box([0.065, 0.08, 0.05], C.metal, [x, 1.98 - long, 0.11], undefined, 0);
      m.ball([0.045 + (i % 3) * 0.008, 0.08, 0.03], paint(i), [x, 1.88 - long, 0.11], undefined, undefined, 8);
    }
    m.box([3.3, 0.72, 0.55], C.white, [0, 0.38, 0.34]);
    m.box([3.45, 0.08, 0.66], C.wood, [0, 0.78, 0.36]);
    for (let i = 0; i < 8; i++) {
      const x = -1.2 + (i % 4) * 0.8;
      const y = i < 4 ? 0.57 : 0.24;
      m.box([0.72, 0.27, 0.03], paint(i), [x, y, 0.625], undefined, 0);
      m.box([0.2, 0.05, 0.04], C.white, [x, y + 0.04, 0.65], undefined, 0);
    }
    for (let i = 0; i < 3; i++) jar(m, [-1.3 + i * 0.4, 0.82, 0.34], i * 2, paint(i + 3));
    palette(m, [0.6, 0.85, 0.4], [0, 0.4, 0]);
    for (let i = 0; i < 3; i++) tin(m, [1.1 + i * 0.24, 0.82, 0.3 + (i % 2) * 0.14], paint(i + 1), 0.09);
  },
  // A big window to the garden.
  (m) => {
    m.box([3, 1.42, 0.05], C.wood, [0, 1.47, 0.03]);
    sheet(m, 2.84, 1.26, C.sky, [0, 1.47, 0.062]);
    disc(m, 0.75, C.hill, [-0.65, 0.84, 0.068], 0, Math.PI);
    disc(m, 0.6, C.grassDeep, [0.75, 0.84, 0.074], 0, Math.PI);
    disc(m, 0.17, C.sun, [0.7, 1.75, 0.068]);
    for (const [x, y] of [[-0.8, 1.8], [-0.62, 1.86], [-0.46, 1.79]]) disc(m, 0.12, C.white, [x, y, 0.08 + x * 0.02]);
    for (const x of [-1.46, -0.48, 0.48, 1.46]) m.box([0.08, 1.42, 0.07], C.white, [x, 1.47, 0.1]);
    for (const y of [0.8, 1.52, 2.14]) m.box([3, 0.08, 0.08], C.white, [0, y, 0.1]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) m.limb([s * (1.6 + i * 0.13), 2.16, 0.17], [s * (1.72 + i * 0.07), 0.9, 0.18], i % 2 ? C.butter : C.sun, 0.09, 0.07);
    }
    m.tube([0.035, 0.035, 3.9], 8, C.trunk, [0, 2.22, 0.17], ACROSS);
    m.box([3.3, 0.1, 0.5], C.white, [0, 0.72, 0.27]);
    for (const x of [-1.5, 1.5]) m.box([0.1, 0.68, 0.36], C.white, [x, 0.34, 0.26]);
    m.box([3, 0.07, 0.36], C.wood, [0, 0.25, 0.26]);
    for (let i = 0; i < 6; i++) tin(m, [-1.15 + i * 0.46, 0.285, 0.28], paint(i + 2), 0.14);
    for (let i = 0; i < 3; i++) jar(m, [-1.1 + i * 0.34, 0.77, 0.3], i, paint(i + 4));
    for (let i = 0; i < 4; i++) m.box([0.55, 0.05, 0.38], paint(i), [0.75 + (i % 2) * 0.04, 0.8 + i * 0.052, 0.3], [0, i * 0.12 - 0.15, 0]);
  },
  // A sink with jars, and wet pictures on a line.
  (m) => {
    sheet(m, 2.2, 0.55, C.sky, [-0.5, 1.15, 0.012]);
    for (let i = 0; i < 8; i++) sheet(m, 0.02, 0.55, C.white, [-1.46 + i * 0.28, 1.15, 0.02]);
    m.box([2.2, 0.8, 0.56], C.blueLight, [-0.5, 0.4, 0.32]);
    for (const x of [-1.05, 0.05]) {
      m.box([0.98, 0.64, 0.03], C.white, [x, 0.4, 0.61]);
      m.ball([0.04, 0.04, 0.04], C.sun, [x + (x < -0.5 ? 0.38 : -0.38), 0.45, 0.64], undefined, undefined, 8);
    }
    m.box([2.3, 0.09, 0.66], C.white, [-0.5, 0.84, 0.35]);
    m.box([0.85, 0.03, 0.44], C.metal, [-0.6, 0.9, 0.4]);
    m.box([0.72, 0.012, 0.32], C.blueLight, [-0.6, 0.922, 0.4], undefined, 0);
    m.limb([-0.6, 0.86, 0.1], [-0.6, 1.2, 0.12], C.metal, 0.035);
    m.limb([-0.6, 1.2, 0.12], [-0.6, 1.14, 0.34], C.metal, 0.03);
    for (const s of [-1, 1]) m.ball([0.05, 0.05, 0.05], s < 0 ? C.red : C.tile, [-0.6 + s * 0.2, 0.99, 0.12], undefined, undefined, 8);
    for (let i = 0; i < 2; i++) jar(m, [-1.4 + i * 0.22, 0.88, 0.3 + i * 0.2], i * 3, paint(i));
    for (let i = 0; i < 2; i++) jar(m, [0.1 + i * 0.28, 0.88, 0.36], i * 2 + 1, paint(i + 5));
    // The drying rack.
    for (const x of [0.95, 1.85]) for (const z of [0.15, 0.7]) m.box([0.06, 1.3, 0.06], C.wood, [x, 0.65, z]);
    for (let i = 0; i < 5; i++) {
      m.box([0.98, 0.035, 0.62], C.wood, [1.4, 0.22 + i * 0.25, 0.42]);
      m.box([0.72, 0.02, 0.45], [C.sky, C.pink, C.butter, C.mint, C.white][i], [1.4, 0.25 + i * 0.25, 0.46]);
    }
    m.box([3.7, 0.022, 0.022], C.ink, [0, 2.08, 0.08], undefined, 0);
    for (let i = 0; i < 6; i++) {
      const x = -1.5 + i * 0.6;
      canvas(m, 0.44, 0.52, i, [x, 1.76 - (i % 2) * 0.05, 0.02]);
      m.box([0.06, 0.14, 0.05], paint(i), [x, 2.06, 0.1]);
    }
  },
];

function easel(m: PaperModel) {
  for (const s of [-1, 1]) m.limb([s * 0.52, 0.03, 0.22], [s * 0.1, 1.66, -0.06], C.wood, 0.035);
  m.limb([0, 0.03, -0.55], [0, 1.62, -0.08], C.wood, 0.035);
  m.ball([0.07, 0.06, 0.07], C.trunk, [0, 1.66, -0.06]);
  m.box([1.1, 0.07, 0.16], C.trunk, [0, 0.6, 0.2]);
  m.group([0, 1.08, 0.14], [-0.12, 0, 0], (g) => {
    g.box([1.15, 0.9, 0.05], C.page, [0, 0, 0]);
    sheet(g, 1.06, 0.82, C.white, [0, 0, 0.032]);
    // Painted on the left, only lines on the right.
    sheet(g, 0.7, 0.5, C.sky, [-0.16, 0.14, 0.039]);
    disc(g, 0.36, C.hill, [-0.17, -0.38, 0.052], 0, Math.PI);
    disc(g, 0.22, C.leafDark, [0.03, -0.39, 0.06], 0, Math.PI);
    sheet(g, 0.68, 0.07, C.grass, [-0.18, -0.37, 0.067]);
    disc(g, 0.1, C.sun, [-0.3, 0.2, 0.047]);
    for (const [x, y, a, long] of [[0.24, -0.16, 0.6, 0.3], [0.41, -0.15, -0.55, 0.3], [0.28, 0.12, 0, 0.16], [0.4, 0.17, 0.5, 0.12]]) {
      g.box([long, 0.014, 0.004], C.stoneDark, [x, y, 0.036], [0, 0, a], 0);
    }
  });
  jar(m, [0.44, 0.63, 0.22]);
}

export const hoaCu: RoomLook = {
  floor(m, w, d) {
    boards(m, w, d, 18, [C.paper, C.plaster, C.white, C.plaster]);
    const next = dice(11);
    for (let i = 0; i < 46; i++) {
      const x = (next() - 0.5) * (w - 1);
      const z = (next() - 0.5) * (d - 1);
      const r = 0.07 + next() * 0.13;
      const y = 0.006 + (i % 4) * 0.006;
      m.group([x, y, z], FLAT, (g) => {
        disc(g, r, paint(i), [0, 0, 0], 0, Math.PI * 2, 12);
        for (let k = 0; k < 4; k++) {
          const a = next() * 6.3;
          const out = r * (1.1 + next());
          disc(g, r * (0.15 + next() * 0.25), paint(i), [Math.cos(a) * out, Math.sin(a) * out, 0], 0, Math.PI * 2, 7);
        }
      });
    }
  },
  wall(m, long) {
    sheet(m, long, ROOM_HIGH, C.white, [0, ROOM_HIGH / 2, 0]);
    panels(m, long, 0.7, C.plaster, C.wood);
    // Wet paint runs down from the top.
    const count = Math.round(long / 0.7);
    const wide = long / count;
    const next = dice(5);
    for (let i = 0; i < count; i++) {
      const x = -long / 2 + (i + 0.5) * wide;
      sheet(m, wide, 0.16, paint(i), [x, ROOM_HIGH - 0.08, 0.014]);
      for (const s of [-0.28, 0.05, 0.3]) {
        const drop = 0.05 + next() * 0.24;
        const thin = wide * (0.1 + next() * 0.07);
        sheet(m, thin, drop, paint(i), [x + s * wide, ROOM_HIGH - 0.16 - drop / 2, 0.014]);
        disc(m, thin / 2, paint(i), [x + s * wide, ROOM_HIGH - 0.16 - drop, 0.014], Math.PI, Math.PI, 6);
      }
    }
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, low, 0.06], C.butter, [0, low / 2, -0.2], undefined, 0);
    m.box([width - 0.1, high - low, 0.06], C.sky, [0, (low + high) / 2, -0.2], undefined, 0);
    m.box([width - 0.1, up - high, 0.06], C.pink, [0, (high + up) / 2, -0.2], undefined, 0);
    for (const x of [-1, 1]) m.box([0.1, up, depth], C.white, [x * (width / 2 - 0.05), up / 2, 0]);
    m.box([width + 0.1, 0.09, depth + 0.08], C.sun, [0, up + 0.03, 0]);
    for (const [y, color] of [[low, C.tile], [high, C.rose]] as const) {
      m.box([width, 0.07, depth], C.white, [0, y - 0.035, 0]);
      m.box([width, 0.08, 0.03], color, [0, y - 0.045, depth / 2 + 0.01], undefined, 0);
    }
    for (let i = 0; i < 4; i++) {
      const x = -1.575 + i * 1.05;
      m.box([1, low - 0.18, depth - 0.08], paint(i * 2 + 1), [x, (low - 0.1) / 2, -0.01], undefined, 0);
      m.ball([0.045, 0.045, 0.045], C.white, [x, low - 0.24, depth / 2 - 0.02], undefined, undefined, 6);
    }
  },
  table(m) {
    plainTable(m, C.white, C.plankLight);
    const { width, depth, low } = TABLE;
    m.box([width, 0.08, 0.03], C.tile, [0, low - 0.045, depth / 2 + 0.01]);
    for (let i = 0; i < 16; i++) {
      disc(m, 0.05 + ((i * 7) % 4) * 0.022, paint(i * 3), [-1.9 + i * 0.25, 0.15 + ((i * 5) % 6) * 0.06, depth / 2 - 0.068 + (i % 2) * 0.006], 0, Math.PI * 2, 10);
    }
  },
  counter(m) {
    m.box([1.5, 0.82, 0.7], C.white, [0, 0.41, 0]);
    m.box([1.62, 0.09, 0.82], C.wood, [0, 0.86, 0]);
    RAINBOW.forEach((color, i) => {
      m.box([0.19, 0.5 + ((i * 3) % 4) * 0.06, 0.03], color, [-0.6 + i * 0.2, 0.4, 0.35]);
    });
    jar(m, [-0.6, 0.9, 0.1], 1, C.tile);
    palette(m, [0.5, 0.93, 0.15], [0.1, 0.3, 0]);
    tin(m, [-0.36, 0.9, 0.22], C.rose, 0.07);
  },
  spare(m, index, shelf) {
    const back = Math.abs(shelf.center.x) > 6 ? -0.29 : -0.39;
    m.group([0, 0, back], [0, 0, 0], SPARES[index % SPARES.length]);
  },
  decor(m, room) {
    const { easel: place, paints } = ROOM_PLANS["hoa-cu"].things;
    const ex = (place.minX + place.maxX) / 2;
    const ez = (place.minZ + place.maxZ) / 2;
    m.group([ex + 0.2, 0, ez - 0.1], [0, -0.55, 0], easel);
    // The stool of the painter.
    m.group([ex - 0.55, 0, ez + 0.45], [0, 0, 0], (g) => {
      g.tube([0.24, 0.24, 0.09], 16, C.rose, [0, 0.52, 0]);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        g.limb([Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2], [Math.cos(a) * 0.1, 0.5, Math.sin(a) * 0.1], C.wood, 0.03);
      }
      palette(g, [0, 0.59, 0], [0, -0.5, 0]);
    });
    // The trolley with paint.
    m.group([(paints.minX + paints.maxX) / 2, 0, (paints.minZ + paints.maxZ) / 2], [0, 0, 0], (g) => {
      for (const x of [-0.52, 0.52]) {
        for (const z of [-0.36, 0.36]) {
          g.box([0.06, 0.82, 0.06], C.tile, [x, 0.53, z]);
          g.tube([0.09, 0.09, 0.06], 12, C.case, [x, 0.09, z], ACROSS);
        }
      }
      for (const y of [0.3, 0.82]) {
        g.box([1.16, 0.05, 0.84], C.wood, [0, y, 0]);
        for (const z of [-0.41, 0.41]) g.box([1.16, 0.08, 0.04], C.tile, [0, y + 0.05, z]);
      }
      for (let i = 0; i < 6; i++) tin(g, [-0.34 + (i % 3) * 0.33, 0.325, i < 3 ? -0.18 : 0.18], paint(i), 0.13);
      jar(g, [-0.34, 0.845, -0.14], 0, C.sun);
      jar(g, [0.34, 0.845, -0.18], 4, C.rose);
      jar(g, [0.02, 0.845, -0.05], 2);
      for (let i = 0; i < 4; i++) tin(g, [-0.36 + i * 0.24, 0.845, 0.23], paint(i + 2), 0.085);
    });

    // North wall: the color wheel, a large picture, and a round window.
    m.group([-6.1, 1.75, -5.99], [0, 0, 0], (g) => colorWheel(g, 0.68));
    canvas(m, 1.25, 0.95, 0, [6.1, 2.05, -5.99]);
    canvas(m, 0.85, 0.7, 2, [6.05, 1.05, -5.99]);
    if (!room.next) canvas(m, 1.1, 1.35, 1, [0, 1.65, -5.99]);
    for (const s of [-1, 1]) {
      [2.3, 3.4, 4.5].forEach((x, i) => canvas(m, i === 1 ? 0.75 : 0.5, 0.4, i + (s > 0 ? 1 : 0), [s * x, 3.01 - (i % 2) * 0.03, -5.99]));
    }
    // West wall: pictures behind the keeper, and small ones over the shelves.
    m.group([-6.99, 0, 0], [0, Math.PI / 2, 0], (g) => {
      canvas(g, 1.2, 1.5, 2, [-1.2, 1.75, 0]);
      canvas(g, 1.5, 1.05, 0, [-2.95, 2.05, 0]);
      canvas(g, 0.9, 0.9, 1, [-4.65, 1.6, 0]);
      for (let i = 0; i < 3; i++) canvas(g, 0.65, 0.45, i, [0.9 + i * 1.2, 3.02, 0]);
    });
    m.group([6.99, 0, 0], [0, -Math.PI / 2, 0], (g) => {
      for (let i = 0; i < 6; i++) canvas(g, 0.6 + (i % 2) * 0.2, 0.45, i + 1, [-3.6 + i * 1.5, 3.01, 0]);
    });
  },
};
