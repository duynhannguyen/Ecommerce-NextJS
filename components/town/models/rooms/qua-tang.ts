// A gift shop that has a small party: flags, balloons and presents.
import { CircleGeometry, Shape, ShapeGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { boards } from "./hoa-cu";
import { plainTable, ROOM_HIGH, rug, sheet, type RoomLook } from "./kit";

const PARTY = [C.rose, C.sun, C.tile, C.leaf, C.orange, C.blueLight, C.red];
const party = (i: number) => PARTY[i % PARTY.length];

const HEART = (() => {
  const s = new Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.3, -0.55, -0.08, -0.52, 0.18);
  s.bezierCurveTo(-0.5, 0.5, -0.1, 0.55, 0, 0.24);
  s.bezierCurveTo(0.1, 0.55, 0.5, 0.5, 0.52, 0.18);
  s.bezierCurveTo(0.55, -0.08, 0.15, -0.3, 0, -0.5);
  return new ShapeGeometry(s, 6);
})();
const STAR = (() => {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.22 : 0.5;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ShapeGeometry(s);
})();
/** A flat heart or star of this size, looking to +z. */
const cut = (m: PaperModel, shape: ShapeGeometry, size: number, color: string, at: Vec3, turn = 0) =>
  m.group(at, [0, 0, turn], (g) => g.shape(shape, color), size);

const half = (m: PaperModel, r: number, color: string, at: Vec3) =>
  m.group(at, [0, 0, 0], (g) => g.shape(new CircleGeometry(r, 8, Math.PI, Math.PI), color));

/** A bow of ribbon. `at` is its knot. */
function bow(m: PaperModel, [x, y, z]: Vec3, size: number, color: string) {
  for (const s of [-1, 1]) {
    m.ball([size, size * 0.52, size * 0.45], color, [x + s * size * 0.85, y + size * 0.3, z], [0, 0, s * 0.45], undefined, 8);
    m.box([size * 0.4, size * 1.1, size * 0.25], color, [x + s * size * 0.65, y - size * 0.35, z], [0, 0, s * 0.8], 0);
  }
  m.ball([size * 0.42, size * 0.42, size * 0.5], color, [x, y + size * 0.1, z], undefined, undefined, 8);
}

/** A wrapped present that stands at `at`. */
function present(m: PaperModel, at: Vec3, [w, h, d]: Vec3, color: string, ribbon: string, turn = 0, tied = true) {
  m.group(at, [0, turn, 0], (g) => {
    g.box([w, h, d], color, [0, h / 2, 0]);
    g.box([w + 0.05, h * 0.22, d + 0.05], color, [0, h * 0.89, 0]);
    g.box([w * 0.16, h + 0.012, d + 0.07], ribbon, [0, h / 2 + 0.006, 0], undefined, 0);
    g.box([w + 0.07, h + 0.008, d * 0.16], ribbon, [0, h / 2 + 0.004, 0], undefined, 0);
    if (tied) bow(g, [0, h + 0.04, 0], Math.min(w, d) * 0.2, ribbon);
  });
}

/** A sitting teddy bear, about 0.7 high. */
function teddy(m: PaperModel) {
  const fur = C.capybaraFur;
  m.ball([0.19, 0.22, 0.17], fur, [0, 0.22, 0], undefined, undefined, 14);
  m.ball([0.11, 0.13, 0.05], C.butter, [0, 0.21, 0.135], undefined, undefined, 10);
  m.ball([0.17, 0.15, 0.15], fur, [0, 0.52, 0.01], undefined, undefined, 14);
  m.ball([0.08, 0.06, 0.06], C.butter, [0, 0.48, 0.14], undefined, undefined, 10);
  m.ball([0.028, 0.022, 0.02], C.eye, [0, 0.5, 0.2], undefined, undefined, 6);
  for (const s of [-1, 1]) {
    m.ball([0.065, 0.065, 0.04], fur, [s * 0.12, 0.65, 0], undefined, undefined, 10);
    m.ball([0.022, 0.026, 0.018], C.eye, [s * 0.065, 0.56, 0.145], undefined, undefined, 6);
    m.limb([s * 0.15, 0.33, 0.02], [s * 0.24, 0.19, 0.13], fur, 0.06);
    m.limb([s * 0.09, 0.07, 0.05], [s * 0.18, 0.07, 0.26], fur, 0.075);
    m.ball([0.05, 0.05, 0.02], C.butter, [s * 0.19, 0.07, 0.33], undefined, undefined, 8);
  }
  bow(m, [0, 0.37, 0.16], 0.055, C.red);
}

function balloon(m: PaperModel, [x, y, z]: Vec3, color: string, from: Vec3) {
  m.ball([0.17, 0.21, 0.17], color, [x, y, z], undefined, undefined, 14);
  m.cone([0.04, 0.06], 8, color, [x, y - 0.22, z]);
  const way = [x - from[0], y - 0.24 - from[1], z - from[2]];
  const long = Math.hypot(...way);
  m.box([0.012, long, 0.012], C.ink, [from[0] + way[0] / 2, from[1] + way[1] / 2, from[2] + way[2] / 2], [Math.atan2(way[2], way[1]), 0, -Math.asin(way[0] / long)], 0);
}

/** A hanging line of flags along a wall. */
function garland(m: PaperModel, long: number, y: number, z: number, start = 0) {
  const swags = Math.round(long / 2);
  const wide = long / swags;
  for (let s = 0; s < swags; s++) {
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const x = -long / 2 + (s + t) * wide;
      const sag = y - Math.sin(t * Math.PI) * 0.16;
      const next = y - Math.sin(((i + 1) / 6) * Math.PI) * 0.16;
      const last = y - Math.sin((i / 6) * Math.PI) * 0.16;
      m.box([wide / 6 + 0.02, 0.018, 0.012], C.trunk, [x, sag, z], [0, 0, Math.atan2(next - last, wide / 6)], 0);
      m.triangles([[x - 0.12, sag, z + 0.008], [x, sag - 0.24, z + 0.02], [x + 0.12, sag, z + 0.008]], party(s * 6 + i + start));
    }
  }
}

/** A cloth that hangs from a table edge, with candy stripes and round ends. */
function skirt(m: PaperModel, wide: number, top: number, z: number) {
  const count = Math.round(wide / 0.22);
  const step = wide / count;
  for (let i = 0; i < count; i++) {
    const x = -wide / 2 + (i + 0.5) * step;
    const color = i % 2 ? C.white : C.rose;
    const end = step / 2 + 0.09;
    sheet(m, step, top - end, color, [x, (top + end) / 2, z]);
    half(m, step / 2, color, [x, end, z]);
  }
}

/** The back is at z 0, and it comes out up to z 0.85. */
const SPARES: ((m: PaperModel) => void)[] = [
  // The wrapping station: rolls of paper, ribbons and a table.
  (m) => {
    m.box([3.2, 1.2, 0.05], C.white, [0, 1.55, 0.03]);
    for (const y of [1.05, 2.15]) m.box([3.34, 0.08, 0.1], C.rose, [0, y, 0.05]);
    for (let i = 0; i < 4; i++) {
      const x = -1.08 + i * 0.72;
      m.tube([0.09, 0.09, 0.62], 12, party(i), [x, 1.9, 0.16], [0, 0, Math.PI / 2]);
      m.box([0.56, 0.42 + (i % 2) * 0.18, 0.015], party(i), [x, 1.68 - (i % 2) * 0.09, 0.24], undefined, 0);
      for (let k = 0; k < 3; k++) cut(m, i % 2 ? STAR : HEART, 0.1, C.white, [x - 0.16 + k * 0.16, 1.75 - (k % 2) * 0.14, 0.256]);
    }
    for (let i = 0; i < 7; i++) m.tube([0.11, 0.11, 0.08], 14, party(i + 2), [-1.2 + i * 0.4, 1.24, 0.12], [Math.PI / 2, 0, 0]);
    m.box([3, 0.09, 0.7], C.wood, [0, 0.8, 0.42]);
    for (const x of [-1.4, 1.4]) m.box([0.1, 0.76, 0.6], C.trunk, [x, 0.38, 0.4]);
    m.box([2.8, 0.05, 0.56], C.wood, [0, 0.25, 0.4]);
    for (let i = 0; i < 4; i++) present(m, [-0.95 + i * 0.62, 0.275, 0.4], [0.4, 0.3, 0.36], party(i + 3), C.white, 0.15 - i * 0.1, false);
    m.box([0.7, 0.012, 0.5], C.sun, [-0.7, 0.855, 0.45], [0, 0.2, 0], 0);
    present(m, [-0.72, 0.86, 0.45], [0.4, 0.22, 0.32], C.tile, C.sun, 0.2);
    present(m, [0.95, 0.845, 0.35], [0.34, 0.34, 0.3], C.rose, C.white, -0.3);
    m.tube([0.07, 0.07, 0.62], 10, C.leaf, [0.2, 0.92, 0.55], [0, 0.3, Math.PI / 2]);
    for (const s of [-1, 1]) {
      m.box([0.34, 0.015, 0.035], C.metal, [0.28, 0.86, 0.22], [0, s * 0.3, 0], 0);
      m.tube([0.05, 0.05, 0.025], 8, C.red, [0.1, 0.86, 0.22 + s * 0.06]);
    }
  },
  // A place for photos: a large heart with a bench before it.
  (m) => {
    cut(m, HEART, 1.9, C.red, [0, 1.35, 0.03]);
    cut(m, HEART, 1.5, C.rose, [0, 1.38, 0.045]);
    cut(m, HEART, 1.05, C.pink, [0, 1.4, 0.06]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) cut(m, i % 2 ? STAR : HEART, 0.26 + (i % 2) * 0.06, party(i + (s > 0 ? 3 : 0)), [s * (1.25 + (i % 2) * 0.45), 0.9 + i * 0.36, 0.03], s * 0.25);
      balloon(m, [s * 1.65, 1.6, 0.34], s < 0 ? C.sun : C.tile, [s * 1.7, 0.4, 0.4]);
      balloon(m, [s * 1.36, 1.35, 0.42], s < 0 ? C.leaf : C.orange, [s * 1.7, 0.4, 0.4]);
      present(m, [s * 1.7, 0, 0.4], [0.42, 0.4, 0.42], s < 0 ? C.tile : C.leaf, C.sun, s * 0.2, false);
    }
    m.box([1.7, 0.14, 0.52], C.white, [0, 0.42, 0.4]);
    m.box([1.6, 0.1, 0.46], C.rose, [0, 0.53, 0.41]);
    for (const x of [-0.72, 0.72]) for (const z of [0.22, 0.56]) m.tube([0.05, 0.035, 0.36], 10, C.sun, [x, 0.18, z]);
    for (const s of [-1, 1]) cut(m, HEART, 0.34, s < 0 ? C.red : C.sun, [s * 0.5, 0.75, 0.3], -s * 0.2);
  },
  // A sofa that looks like a present.
  (m) => {
    m.box([2.7, 1.15, 0.24], C.tile, [0, 0.72, 0.14]);
    m.box([2.82, 0.14, 0.3], C.blueLight, [0, 1.33, 0.15]);
    m.box([0.2, 1.4, 0.32], C.sun, [0, 0.71, 0.15]);
    bow(m, [0, 1.47, 0.16], 0.22, C.sun);
    m.box([2.7, 0.4, 0.6], C.tile, [0, 0.22, 0.52]);
    for (const x of [-0.62, 0.62]) m.box([1.18, 0.16, 0.52], C.blueLight, [x, 0.48, 0.55], undefined, 0.07);
    m.box([0.2, 0.44, 0.62], C.sun, [0, 0.23, 0.53]);
    for (const s of [-1, 1]) {
      m.box([0.28, 0.72, 0.7], C.tile, [s * 1.43, 0.37, 0.5], undefined, 0.07);
      m.box([0.34, 0.12, 0.74], C.blueLight, [s * 1.43, 0.77, 0.5], undefined, 0.05);
      cut(m, HEART, 0.52, s < 0 ? C.rose : C.red, [s * 0.9, 0.8, 0.36], s * 0.25);
      present(m, [s * 1.85, 0, 0.35], [0.4, 0.52, 0.4], s < 0 ? C.rose : C.leaf, C.white, s * 0.3);
    }
    for (let i = 0; i < 5; i++) cut(m, i % 2 ? HEART : STAR, 0.36, party(i), [-1.5 + i * 0.75, 1.85 + (i % 2) * 0.12, 0.02]);
  },
  // A table with a large cake and cups.
  (m) => {
    m.box([2.8, 0.08, 0.72], C.white, [0, 0.76, 0.42]);
    m.box([2.7, 0.72, 0.6], C.butter, [0, 0.36, 0.38]);
    skirt(m, 2.8, 0.8, 0.79);
    for (const [r, h, y, color] of [[0.34, 0.24, 0.8, C.pink], [0.25, 0.22, 1.04, C.butter], [0.16, 0.2, 1.26, C.rose]] as const) {
      m.tube([r, r, h], 20, color, [0, y + h / 2, 0.42]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        m.ball([0.035, 0.035, 0.035], C.white, [Math.cos(a) * r * 0.93, y + h, 0.42 + Math.sin(a) * r * 0.93], undefined, undefined, 6);
      }
    }
    for (const x of [-0.07, 0.07]) {
      m.box([0.025, 0.14, 0.025], C.tile, [x, 1.53, 0.42], undefined, 0);
      m.ball([0.025, 0.04, 0.025], C.orange, [x, 1.63, 0.42], undefined, undefined, 6);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) m.tube([0.07, 0.05, 0.16], 10, party(i * 2 + (s > 0 ? 1 : 0)), [s * (0.6 + i * 0.24), 0.88, 0.3 + (i % 2) * 0.25]);
      present(m, [s * 1.75, 0, 0.36], [0.44, 0.46, 0.44], s < 0 ? C.sun : C.tile, C.red, s * 0.25);
    }
    m.box([2.6, 0.018, 0.018], C.ink, [0, 2.12, 0.03], undefined, 0);
    for (let i = 0; i < 9; i++) {
      const x = -1.2 + i * 0.3;
      m.triangles([[x - 0.12, 2.12, 0.04], [x, 1.86, 0.05], [x + 0.12, 2.12, 0.04]], party(i));
    }
  },
];

function pile(m: PaperModel) {
  present(m, [-0.5, 0, -0.35], [0.85, 0.6, 0.75], C.tile, C.sun, 0.15, false);
  present(m, [0.5, 0, -0.4], [0.75, 0.5, 0.7], C.rose, C.white, -0.2, false);
  present(m, [-0.02, 0.6, -0.4], [0.7, 0.4, 0.6], C.leaf, C.red, -0.1, false);
  present(m, [0.52, 0, 0.42], [0.6, 0.36, 0.56], C.sun, C.red, 0.3);
  present(m, [-0.52, 0, 0.45], [0.55, 0.46, 0.5], C.red, C.white, -0.35);
  present(m, [0.03, 0, 0.6], [0.34, 0.24, 0.3], C.blueLight, C.sun, 0.2);
  present(m, [-0.66, 0.61, -0.3], [0.32, 0.3, 0.32], C.orange, C.white, 0.5);
  present(m, [0.62, 0.51, -0.4], [0.36, 0.34, 0.36], C.butter, C.tile, 0.35);
  m.group([0, 1.01, -0.34], [0, 0, 0], teddy);
}

export const quaTang: RoomLook = {
  floor(m, w, d) {
    boards(m, w, d, 16, [C.plankLight, C.plank, C.plankLight]);
  },
  wall(m, long, side) {
    const count = Math.round(long / 0.7);
    const wide = long / count;
    for (let i = 0; i < count; i++) sheet(m, wide, ROOM_HIGH, i % 2 ? C.pink : C.butter, [-long / 2 + (i + 0.5) * wide, ROOM_HIGH / 2, 0]);
    sheet(m, long, 0.62, C.white, [0, 0.31, 0.008]);
    sheet(m, long, 0.09, C.rose, [0, 0.64, 0.016]);
    sheet(m, long, 0.14, C.rose, [0, 0.07, 0.016]);
    for (let x = -long / 2 + 0.2; x < long / 2; x += 0.4) cut(m, HEART, 0.17, C.rose, [x, 0.36, 0.016]);
    sheet(m, long, 0.12, C.rose, [0, ROOM_HIGH - 0.06, 0.008]);
    garland(m, long, 3.3, 0.03, side === "north" ? 0 : 2);
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, up - 0.04, 0.05], C.pink, [0, up / 2, -0.2], undefined, 0);
    for (const x of [-1, 1]) m.box([0.1, up, depth], C.white, [x * (width / 2 - 0.05), up / 2, 0], undefined, 0);
    for (const y of [low, high]) {
      m.box([width, 0.07, depth], C.white, [0, y - 0.035, 0], undefined, 0);
      for (let i = 0; i < 22; i++) half(m, 0.1, i % 2 ? C.sun : C.rose, [-2.1 + i * 0.2, y - 0.04, depth / 2 + 0.006]);
    }
    m.box([width + 0.1, 0.12, depth + 0.08], C.rose, [0, up + 0.04, 0]);
    for (let i = 0; i < 16; i++) {
      m.box([(width - 0.1) / 16, low - 0.16, depth - 0.08], i % 2 ? C.white : C.rose, [-2.15 + (i + 0.5) * (4.3 / 16), (low - 0.14) / 2, -0.02], undefined, 0);
    }
  },
  table(m) {
    plainTable(m, C.white, C.pink);
    const { width, depth, low } = TABLE;
    skirt(m, width, low, depth / 2 + 0.008);
    for (const s of [-1, 1]) m.group([s * (width / 2 + 0.008), 0, depth / 4], [0, (s * Math.PI) / 2, 0], (g) => skirt(g, depth / 2, low, 0));
  },
  // The counter is a present itself.
  counter(m) {
    m.box([1.5, 0.8, 0.72], C.tile, [0, 0.4, 0]);
    m.box([1.62, 0.13, 0.82], C.blueLight, [0, 0.84, 0]);
    m.box([0.18, 0.81, 0.75], C.sun, [0, 0.405, 0], undefined, 0);
    m.box([0.18, 0.012, 0.84], C.sun, [0, 0.91, 0], undefined, 0);
    m.box([1.53, 0.14, 0.75], C.sun, [0, 0.44, 0], undefined, 0);
    bow(m, [0, 0.52, 0.42], 0.17, C.sun);
    present(m, [-0.55, 0.905, 0.05], [0.24, 0.2, 0.24], C.rose, C.white, 0.3);
    m.tube([0.09, 0.07, 0.18], 12, C.white, [0.55, 1, 0.08]);
    for (let i = 0; i < 3; i++) {
      const x = 0.49 + i * 0.06;
      m.box([0.015, 0.22, 0.015], C.white, [x, 1.17, 0.08], [0, 0, (1 - i) * 0.25], 0);
      m.ball([0.05, 0.05, 0.025], party(i), [x + (i - 1) * 0.04, 1.3, 0.08], undefined, undefined, 8);
    }
  },
  spare(m, index, shelf) {
    const back = Math.abs(shelf.center.x) > 6 ? -0.29 : -0.39;
    m.group([0, 0, back], [0, 0, 0], SPARES[index % SPARES.length]);
  },
  decor(m, room) {
    const { pile: place, balloons } = ROOM_PLANS["qua-tang"].things;
    const px = (place.minX + place.maxX) / 2;
    const pz = (place.minZ + place.maxZ) / 2;
    rug(m, px, pz, [[1.75, C.rose], [1.55, C.white], [1.38, C.sun]]);
    rug(m, 0, 1.9, [[1.45, C.tile], [1.3, C.white], [1.05, C.pink], [0.55, C.white], [0.4, C.rose]]);
    // Confetti on the floor.
    for (let i = 0; i < 40; i++) {
      m.box([0.11, 0.008, 0.05], party(i), [Math.sin(i * 12.9) * 6.4, 0.006, Math.cos(i * 7.3) * 5.4], [0, i, 0], 0);
    }
    m.group([px, 0, pz], [0, 0, 0], pile);

    // The bunch of balloons in the corner.
    const bx = (balloons.minX + balloons.maxX) / 2;
    const bz = (balloons.minZ + balloons.maxZ) / 2;
    present(m, [bx, 0, bz], [0.4, 0.34, 0.4], C.sun, C.red, 0.4, false);
    const bunch: Vec3[] = [[-0.3, 1.25, 0.05], [0.28, 1.2, 0.08], [0, 1.52, -0.05], [-0.18, 1.45, 0.25], [0.24, 1.48, 0.2], [-0.05, 1.12, 0.28], [0.02, 1.3, -0.28]];
    bunch.forEach(([x, y, z], i) => balloon(m, [bx + x, y, bz + z], party(i), [bx, 0.36, bz]));

    // North wall.
    for (const s of [-1, 1]) {
      cut(m, HEART, 0.95, C.rose, [s * 6.1, 1.9, -5.98]);
      cut(m, HEART, 0.6, C.red, [s * 6.1, 1.91, -5.965]);
      cut(m, STAR, 0.55, C.sun, [s * 5.75, 1, -5.98], 0.2);
      cut(m, STAR, 0.36, C.tile, [s * 6.45, 0.95, -5.98], -0.2);
      [2.2, 3, 3.8, 4.6].forEach((x, i) => cut(m, i % 2 ? HEART : STAR, 0.34, party(i * 2 + 1), [s * x, 2.93 - (i % 2) * 0.03, -5.975], s * 0.15));
    }
    if (!room.next) {
      m.tube([0.66, 0.66, 0.05], 28, C.rose, [0, 1.65, -5.96], [Math.PI / 2, 0, 0]);
      m.tube([0.54, 0.54, 0.05], 28, C.white, [0, 1.65, -5.945], [Math.PI / 2, 0, 0]);
      cut(m, HEART, 0.7, C.red, [0, 1.64, -5.915]);
      bow(m, [0, 2.32, -5.9], 0.13, C.sun);
    }
    // Side walls: over the shelves, and a party wall near the door.
    for (const s of [-1, 1]) {
      m.group([s * 6.985, 0, 0], [0, (-s * Math.PI) / 2, 0], (g) => {
        // +x on this wall goes to the south at the east, to the north at the west.
        for (let i = 0; i < 7; i++) cut(g, i % 2 ? STAR : HEART, 0.36, party(i + s + 1), [s * (-4.6 + i * 1.25), 2.86 + (i % 2) * 0.05, 0]);
        cut(g, HEART, 1.25, C.red, [s * 4, 1.75, 0]);
        cut(g, HEART, 0.9, C.rose, [s * 4, 1.77, 0.012]);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          cut(g, i % 2 ? STAR : HEART, 0.24, party(i), [s * 4 + Math.cos(a) * 1.05, 1.75 + Math.sin(a) * 0.85, 0.006], a);
        }
      });
    }
  },
};
