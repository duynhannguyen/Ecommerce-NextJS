// A sunroom with plants, for any kind of goods.
import { CircleGeometry, PlaneGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import { dice, leaves } from "../land";
import type { PaperModel, Vec3 } from "../paper-model";
import { flowers } from "../plants";
import { FLAT, plainTable, ROOM_HIGH, rug, sheet, type RoomLook } from "./kit";

const BLOOMS = [C.rose, C.sun, C.red, C.white, C.orange];
const bloom = (i: number) => BLOOMS[i % BLOOMS.length];

const half = (m: PaperModel, r: number, color: string, at: Vec3) =>
  m.group(at, [0, 0, 0], (g) => g.shape(new CircleGeometry(r, 16, 0, Math.PI), color));

const LEAF = new CircleGeometry(1, 8).scale(1, 0.55, 1);
/** A flat leaf at a wall: it needs few triangles. */
const leaf = (m: PaperModel, at: Vec3, turn: number, i: number, size = 0.1) =>
  m.group(at, [0, 0, turn], (g) => g.shape(LEAF, [C.tree, C.leafDark, C.treeLight][i % 3]), size * 1.15);

/** A clay pot with a round plant, and flowers when `color` is given. */
function pot(m: PaperModel, [x, y, z]: Vec3, size: number, color?: string) {
  m.group([x, y, z], [0, 0, 0], (g) => {
    g.prism([0.2, 0.14, 0.3], 10, C.clay, [0, 0.15, 0]);
    g.prism([0.23, 0.23, 0.07], 10, C.clayDark, [0, 0.31, 0]);
    g.ball([0.25, 0.23, 0.25], C.tree, [0, 0.5, 0], undefined, C.treeDeep, 8);
    if (color) for (let i = 0; i < 5; i++) g.ball([0.07, 0.065, 0.07], color, [Math.cos(i * 2.4) * 0.18, 0.62 + (i % 3) * 0.05, Math.sin(i * 2.4) * 0.18], undefined, undefined, 5);
  }, size);
}

/** An arched window with leaves around it. `y` is its lower edge, at a wall. */
function arched(m: PaperModel, x: number, y: number, w: number, h: number, z = 0) {
  const r = w / 2;
  sheet(m, w + 0.18, h + 0.09, C.white, [x, y + h / 2 - 0.045, z + 0.012]);
  half(m, r + 0.09, C.white, [x, y + h, z + 0.012]);
  sheet(m, w, h, C.sky, [x, y + h / 2, z + 0.02]);
  half(m, r, C.sky, [x, y + h, z + 0.02]);
  half(m, r * 0.75, C.hill, [x - r * 0.25, y, z + 0.028]);
  half(m, r * 0.55, C.grassDeep, [x + r * 0.45, y, z + 0.036]);
  sheet(m, 0.055, h + r - 0.01, C.white, [x, y + (h + r) / 2, z + 0.046]);
  for (const at of [0.48, 1]) sheet(m, w, 0.055, C.white, [x, y + h * at, z + 0.054]);
  m.box([w + 0.32, 0.08, 0.16], C.stoneWarm, [x, y - 0.06, z + 0.09]);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    leaf(m, [x + Math.cos(a) * (r + 0.1), y + h + Math.sin(a) * (r + 0.08), z + 0.07], a + (i % 2 ? 0.7 : -0.7), i, 0.09);
  }
}

/** A pot that hangs on a short cord at a wall, with long vines. */
function hanging(m: PaperModel, x: number, y: number, seed: number) {
  m.box([0.015, 0.22, 0.015], C.trunk, [x, y + 0.25, 0.1], undefined, 0);
  m.prism([0.15, 0.1, 0.18], 10, seed % 2 ? C.clay : C.white, [x, y + 0.06, 0.14]);
  m.ball([0.19, 0.11, 0.13], C.tree, [x, y + 0.18, 0.14], undefined, C.treeDeep, 7);
  for (let v = -1; v <= 1; v++) {
    const long = 3 + ((seed + v + 3) % 3);
    for (let i = 0; i < long; i++) leaf(m, [x + v * (0.15 + i * 0.015), y + 0.08 - i * 0.1, 0.2], (i % 2 ? 0.8 : -0.8) + v, i + seed, 0.065);
  }
}

/** A wooden lattice with a climbing plant, flat at a wall. */
function trellis(m: PaperModel, w: number, bottom: number, top: number) {
  const high = top - bottom;
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 3) m.box([0.045, high, 0.03], C.wood, [x, bottom + high / 2, 0.03], undefined, 0);
  for (let y = bottom + 0.15; y < top; y += 0.42) m.box([w + 0.12, 0.045, 0.03], C.wood, [0, y, 0.06], undefined, 0);
  const next = dice(3);
  for (let i = 0; i < 40; i++) {
    const t = i / 44;
    const x = Math.sin(t * 9) * w * 0.3 + (next() - 0.5) * 0.35;
    const y = bottom + t * (high - 0.1) + next() * 0.1;
    leaf(m, [x, y, 0.1 + (i % 3) * 0.012], next() * 3, i, 0.11);
    if (i % 5 === 2) m.ball([0.055, 0.055, 0.04], bloom(i), [x + 0.08, y, 0.15], undefined, undefined, 8);
  }
}

function can(m: PaperModel, at: Vec3, color: string) {
  m.group(at, [0, 0, 0], (g) => {
    g.tube([0.13, 0.15, 0.24], 14, color, [0, 0.12, 0]);
    g.limb([0.12, 0.08, 0], [0.32, 0.27, 0], color, 0.03, 0.022);
    g.limb([-0.12, 0.2, 0], [-0.2, 0.14, 0], color, 0.022);
    g.limb([-0.2, 0.14, 0], [-0.13, 0.05, 0], color, 0.022);
    g.limb([-0.06, 0.23, 0], [0.06, 0.3, 0], color, 0.022);
  });
}

/** The back is at z 0, and it comes out up to z 0.85. */
const SPARES: ((m: PaperModel) => void)[] = [
  // A potting table under a window.
  (m) => {
    arched(m, 0, 1.15, 1.7, 0.7);
    for (const s of [-1, 1]) hanging(m, s * 1.65, 1.75, s + 2);
    m.box([3.4, 0.09, 0.66], C.wood, [0, 0.84, 0.42]);
    for (const x of [-1.6, 1.6]) for (const z of [0.16, 0.68]) m.box([0.09, 0.8, 0.09], C.trunk, [x, 0.4, z]);
    m.box([3.2, 0.06, 0.52], C.plank, [0, 0.24, 0.42]);
    for (let i = 0; i < 5; i++) pot(m, [-1.35 + i * 0.4, 0.27, 0.42], 0.55 + (i % 2) * 0.12, i % 2 ? undefined : bloom(i));
    for (const x of [0.75, 1.3]) m.ball([0.24, 0.24, 0.22], C.straw, [x, 0.47, 0.42], undefined, C.wood, 10);
    for (let i = 0; i < 4; i++) pot(m, [-1.4 + i * 0.4, 0.885, 0.3], 0.5, bloom(i + 1));
    for (let i = 0; i < 3; i++) m.tube([0.11 - i * 0.008, 0.08, 0.13], 12, C.clay, [0.22, 0.95 + i * 0.07, 0.5]);
    m.box([0.6, 0.1, 0.36], C.clayDark, [0.7, 0.935, 0.42]);
    m.ball([0.26, 0.07, 0.14], C.soil, [0.7, 0.985, 0.42], undefined, undefined, 10);
    m.limb([0.75, 1.02, 0.48], [0.98, 1.16, 0.56], C.trunk, 0.025);
    can(m, [1.38, 0.885, 0.4], C.tile);
  },
  // A stair full of pots.
  (m) => {
    arched(m, 0, 1.25, 1.2, 0.6);
    for (const s of [-1, 1]) {
      hanging(m, s * 1.25, 1.9, s + 3);
      for (let i = 0; i < 3; i++) m.box([0.07, 0.36 * (i + 1), 0.24], C.trunk, [s * 1.65, 0.18 * (i + 1), 0.66 - i * 0.24]);
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.36 * (i + 1);
      m.box([3.6, 0.07, 0.28], C.wood, [0, y - 0.035, 0.66 - i * 0.24]);
      for (let k = 0; k < 7 - (i % 2); k++) {
        const x = -1.44 + k * 0.48 + (i % 2) * 0.24;
        pot(m, [x, y, 0.66 - i * 0.24], 0.5 + ((k + i) % 3) * 0.09, (k + i) % 2 ? bloom(k + i * 2) : undefined);
      }
    }
  },
  // A bench in the garden, with a trellis behind it.
  (m) => {
    trellis(m, 2, 0.75, 2.2);
    m.box([2.4, 0.1, 0.62], C.white, [0, 0.46, 0.45]);
    for (const y of [0.74, 0.98]) m.box([2.4, 0.14, 0.07], C.white, [0, y, 0.18]);
    for (const x of [-1.16, 1.16]) {
      m.box([0.09, 1.08, 0.09], C.white, [x, 0.54, 0.18]);
      m.box([0.09, 0.66, 0.09], C.white, [x, 0.33, 0.7]);
      m.box([0.14, 0.07, 0.6], C.wood, [x, 0.69, 0.44]);
    }
    for (const s of [-1, 1]) {
      m.box([0.95, 0.12, 0.5], C.leaf, [s * 0.5, 0.57, 0.48], undefined, 0.05);
      m.box([0.48, 0.4, 0.14], s < 0 ? C.sun : C.rose, [s * 0.75, 0.82, 0.3], [-0.15, 0, s * 0.12], 0.07);
      pot(m, [s * 1.68, 0, 0.42], 1.3, s < 0 ? C.white : C.sun);
    }
  },
  // A cart with flowers under a window.
  (m) => {
    arched(m, 0, 1.2, 1.5, 0.65);
    for (const s of [-1, 1]) {
      hanging(m, s * 1.5, 1.75, s + 4);
      m.tube([0.25, 0.25, 0.07], 18, C.trunk, [s * 0.8, 0.25, 0.75], [Math.PI / 2, 0, 0]);
      m.tube([0.08, 0.08, 0.09], 10, C.sun, [s * 0.8, 0.25, 0.76], [Math.PI / 2, 0, 0]);
      pot(m, [s * 1.7, 0, 0.4], 1.15);
    }
    m.box([2.4, 0.34, 0.6], C.leaf, [0, 0.52, 0.42]);
    m.box([2.52, 0.07, 0.68], C.wood, [0, 0.72, 0.42]);
    for (let i = 0; i < 5; i++) {
      const x = -0.92 + i * 0.46;
      m.tube([0.17, 0.13, 0.3], 12, i % 2 ? C.metal : C.white, [x, 0.9, 0.42]);
      m.ball([0.2, 0.17, 0.2], C.tree, [x, 1.12, 0.42], undefined, C.treeDeep, 10);
      for (let k = 0; k < 6; k++) m.ball([0.06, 0.055, 0.06], bloom(i), [x + Math.cos(k * 2.4) * 0.14, 1.19 + (k % 3) * 0.05, 0.44 + Math.sin(k * 2.4) * 0.14], undefined, undefined, 6);
    }
  },
];

function garden(m: PaperModel) {
  // A seat of wood around a round bed of stones.
  m.tube([1.18, 1.18, 0.09], 28, C.wood, [0, 0.4, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.box([0.12, 0.38, 0.12], C.trunk, [Math.cos(a) * 1.04, 0.19, Math.sin(a) * 1.04], [0, -a, 0]);
  }
  m.tube([0.88, 0.94, 0.56], 24, C.stone, [0, 0.28, 0]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    m.ball([0.18, 0.09, 0.13], i % 2 ? C.stoneWarm : C.stoneCool, [Math.cos(a) * 0.84, 0.57, Math.sin(a) * 0.84], [0, -a + Math.PI / 2, 0], undefined, 8);
  }
  m.tube([0.76, 0.76, 0.04], 24, C.soil, [0, 0.575, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    flowers(m, [Math.cos(a) * 0.54, 0.65, Math.sin(a) * 0.54], 0.34, [bloom(i), bloom(i + 1)]);
  }
  m.limb([0, 0.55, 0], [0.04, 1.15, 0], C.trunk, 0.1, 0.065);
  m.limb([0.02, 0.85, 0], [-0.24, 1.15, 0.08], C.trunk, 0.045);
  leaves(m, [0, 1.18, 0], 0.47, dice(17), 6, 14);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    m.ball([0.055, 0.055, 0.055], C.orange, [Math.cos(a) * 0.55, 1.14 + (i % 3) * 0.12, Math.sin(a) * 0.55], undefined, undefined, 8);
  }
}

export const plain: RoomLook = {
  // Square tiles of clay.
  floor(m, w, d) {
    const next = dice(23);
    m.group([0, -0.012, 0], FLAT, (g) => sheet(g, w, d, C.stoneWarm, [0, 0, 0]));
    const colors = [C.clay, C.capybaraFur, C.clay, C.capybaraFur, C.clayDark];
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        const color = colors[Math.floor(next() * colors.length)];
        m.group([x - w / 2 + 0.5, 0, z - d / 2 + 0.5], FLAT, (g) => g.shape(new PlaneGeometry(0.95, 0.95), color));
      }
    }
  },
  wall(m, long, _side, color) {
    sheet(m, long, ROOM_HIGH, C.mint, [0, ROOM_HIGH / 2, 0]);
    sheet(m, long, 0.9, C.paper, [0, 0.45, 0.008]);
    sheet(m, long, 0.22, color, [0, 1.02, 0.008]);
    for (const y of [0.9, 1.14]) sheet(m, long, 0.05, C.white, [0, y, 0.016]);
    sheet(m, long, 0.14, C.leafDark, [0, 0.07, 0.016]);
    sheet(m, long, 0.1, C.white, [0, ROOM_HIGH - 0.05, 0.016]);
    const count = Math.round(long / 0.6);
    for (let i = 1; i < count; i++) sheet(m, 0.02, 0.72, C.line, [-long / 2 + (i * long) / count, 0.5, 0.016]);
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, up - 0.04, 0.05], C.leaf, [0, up / 2, -0.2], undefined, 0);
    for (const x of [-1, 1]) m.box([0.1, up, depth], C.paper, [x * (width / 2 - 0.05), up / 2, 0], undefined, 0);
    for (const y of [low, high]) m.box([width, 0.07, depth], C.wood, [0, y - 0.035, 0], undefined, 0);
    m.box([width + 0.1, 0.09, depth + 0.08], C.wood, [0, up + 0.03, 0], undefined, 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.6125 + i * 1.075;
      m.box([1.03, low - 0.16, depth - 0.08], C.paper, [x, (low - 0.1) / 2, -0.01], undefined, 0);
      for (let k = 0; k < 4; k++) sheet(m, 0.8, 0.05, C.leafDark, [x, 0.17 + k * 0.12, depth / 2 - 0.044]);
    }
    for (let i = 0; i < 19; i++) leaf(m, [-2 + i * 0.22, up + 0.02 - (i % 3) * 0.06, depth / 2 + 0.06], i % 2 ? 0.7 : -0.7, i, 0.1);
  },
  table(m) {
    plainTable(m, C.wood, C.paper);
    const { width, depth, low } = TABLE;
    for (let i = 0; i < 12; i++) sheet(m, 0.07, low - 0.2, C.leaf, [-1.93 + i * 0.35, (low - 0.07) / 2, depth / 2 - 0.072]);
    m.box([width, 0.09, 0.03], C.leafDark, [0, low - 0.05, depth / 2 + 0.01], undefined, 0);
  },
  counter(m) {
    m.box([1.5, 0.82, 0.7], C.leaf, [0, 0.41, 0]);
    m.box([1.62, 0.09, 0.82], C.wood, [0, 0.86, 0]);
    for (let i = 0; i < 6; i++) m.box([0.18, 0.64, 0.03], C.mint, [-0.6 + i * 0.24, 0.42, 0.355], undefined, 0);
    pot(m, [-0.55, 0.9, 0.12], 0.6, C.rose);
    can(m, [0.5, 0.905, 0.1], C.sun);
  },
  spare(m, index, shelf) {
    const back = Math.abs(shelf.center.x) > 6 ? -0.29 : -0.39;
    m.group([0, 0, back], [0, 0, 0], SPARES[index % SPARES.length]);
  },
  decor(m, room) {
    const { garden: place } = ROOM_PLANS.plain.things;
    m.group([(place.minX + place.maxX) / 2, 0, (place.minZ + place.maxZ) / 2], [0, 0, 0], garden);
    rug(m, 0, 2, [[1.4, C.leafDark], [1.25, C.butter], [0.9, C.leaf], [0.72, C.paper]]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m.ball([0.26, 0.004, 0.12], i % 2 ? C.leaf : C.rose, [Math.cos(a) * 0.3, 0.032, 2 - Math.sin(a) * 0.3], [0, a, 0], undefined, 10);
    }
    m.ball([0.13, 0.006, 0.13], C.sun, [0, 0.038, 2], undefined, undefined, 10);
    // Fallen leaves.
    for (let i = 0; i < 16; i++) {
      m.ball([0.09, 0.008, 0.05], i % 2 ? C.treeLight : C.leaf, [Math.cos(i * 2.4) * (1.35 + (i % 3) * 0.2), 0.012, -1.2 + Math.sin(i * 2.4) * (1.4 + (i % 4) * 0.2)], [0, i, 0], undefined, 6);
    }

    // North wall: windows, a trellis in the middle, and vines up high.
    m.group([0, 0, -5.99], [0, 0, 0], (g) => {
      for (const s of [-1, 1]) {
        arched(g, s * 6.1, 0.95, 1.1, 1.35);
        [2.35, 3.6, 4.9].forEach((x, i) => hanging(g, s * x, 2.95, i + (s > 0 ? 2 : 0)));
      }
      if (!room.next) arched(g, 0, 0.9, 1.15, 0.9);
    });
    // Side walls: +x goes to the north at the west, to the south at the east.
    for (const s of [-1, 1]) {
      m.group([s * 6.985, 0, 0], [0, (-s * Math.PI) / 2, 0], (g) => {
        for (let i = 0; i < 6; i++) hanging(g, s * (-4.2 + i * 1.5), 2.93, i + s + 1);
        g.group([s * 5.5, 0, 0], [0, 0, 0], (t) => trellis(t, 0.75, 0.2, 2.7));
      });
    }
    // Vines along the top of the walls.
    for (let i = 0; i < 30; i++) {
      const at = -5.9 + i * 0.4;
      for (const s of [-1, 1]) leaf(m, [at * 1.15, 3.3 - (i % 3) * 0.04, -5.96], s * 0.6 + i, i, 0.09);
    }
  },
};
