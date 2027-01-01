// An old village shop: posts of wood, barrels, sacks and jars.
import { CircleGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { boards } from "./hoa-cu";
import { plainTable, ROOM_HIGH, rug, sheet, type RoomLook } from "./kit";

const SWEETS = [C.red, C.sun, C.leaf, C.rose, C.orange, C.tile];
const sweet = (i: number) => SWEETS[i % SWEETS.length];
const ACROSS: Vec3 = [0, 0, Math.PI / 2];
const FRONT: Vec3 = [Math.PI / 2, 0, 0];

const disc = (m: PaperModel, r: number, color: string, at: Vec3, sides = 14) =>
  m.group(at, [0, 0, 0], (g) => g.shape(new CircleGeometry(r, sides), color));

/** A glass jar with a lid, full of small things. */
function jar(m: PaperModel, [x, y, z]: Vec3, color: string, r = 0.11) {
  m.prism([r, r, r * 1.5], 8, color, [x, y + r * 0.75, z]);
  m.prism([r * 0.8, r * 1.04, r * 0.7], 8, C.timber, [x, y + r * 1.85, z]);
}

/** A round basket. `fill` is what lies in it. */
function basket(m: PaperModel, [x, y, z]: Vec3, r: number, fill?: string) {
  m.prism([r, r * 0.75, r * 0.9], 12, C.straw, [x, y + r * 0.45, z]);
  m.prism([r * 1.08, r * 1.08, r * 0.18], 12, C.wood, [x, y + r * 0.88, z]);
  if (!fill) return;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.26;
    const out = i ? r * 0.55 : 0;
    m.ball([r * 0.34, r * 0.32, r * 0.34], fill, [x + Math.cos(a) * out, y + r * (i ? 1 : 1.18), z + Math.sin(a) * out], undefined, undefined, 5);
  }
}

/** A wooden crate full of fruit or greens. */
function crate(m: PaperModel, [x, y, z]: Vec3, w: number, d: number, fill: string) {
  m.box([w - 0.06, 0.04, d - 0.06], C.trunk, [x, y + 0.04, z], undefined, 0);
  for (const s of [-1, 1]) {
    for (const h of [0.07, 0.2]) {
      m.box([w, 0.09, 0.035], C.wood, [x, y + h, z + s * (d / 2 - 0.02)], undefined, 0);
      m.box([0.035, 0.09, d], C.wood, [x + s * (w / 2 - 0.02), y + h, z], undefined, 0);
    }
  }
  const across = Math.floor((w - 0.06) / 0.18);
  const deep = Math.floor((d - 0.04) / 0.18);
  for (let i = 0; i < across; i++) {
    for (let k = 0; k < deep; k++) {
      m.ball([0.095, 0.09, 0.095], fill, [x + (i - (across - 1) / 2) * 0.18, y + 0.24 + ((i + k) % 2) * 0.025, z + (k - (deep - 1) / 2) * 0.18], undefined, undefined, 6);
    }
  }
}

function barrel(m: PaperModel, [x, y, z]: Vec3, r = 0.36, high = 0.9) {
  m.spin(
    [[0, high, 0, 1], [r * 0.82, high, 0, 1], [r * 0.82, high, 1, 0.2], [r, high / 2, 1, 0], [r * 0.82, 0, 1, -0.2], [0, 0, 0, -1]],
    C.wood,
    [x, y, z],
  );
  for (const [at, wide] of [[0.08, 0.87], [0.3, 0.975], [0.7, 0.975], [0.92, 0.87]]) {
    m.prism([r * wide + 0.012, r * wide + 0.012, 0.045], 18, C.case, [x, y + high * at, z]);
  }
  m.tube([r * 0.72, r * 0.72, 0.02], 18, C.timber, [x, y + high + 0.008, z]);
}

function sack(m: PaperModel, [x, y, z]: Vec3, size: number, color: string, open?: string) {
  m.group([x, y, z], [0, 0, 0], (g) => {
    g.ball([0.33, 0.34, 0.3], color, [0, 0.34, 0], undefined, undefined, 14);
    if (open) {
      g.tube([0.25, 0.22, 0.16], 14, color, [0, 0.62, 0]);
      g.tube([0.28, 0.28, 0.06], 14, C.straw, [0, 0.71, 0]);
      g.ball([0.24, 0.1, 0.24], open, [0, 0.73, 0], undefined, undefined, 12);
    } else {
      g.tube([0.08, 0.17, 0.16], 10, color, [0, 0.67, 0]);
      g.tube([0.1, 0.1, 0.04], 10, C.red, [0, 0.72, 0]);
      g.tube([0.14, 0.07, 0.11], 10, color, [0, 0.79, 0]);
    }
  }, size);
}

/** A stroke of chalk from one point to another. */
const chalk = (m: PaperModel, ax: number, ay: number, bx: number, by: number, color: string = C.white) =>
  m.box([Math.hypot(bx - ax, by - ay) + 0.012, 0.022, 0.006], color, [(ax + bx) / 2, (ay + by) / 2, 0.056], [0, 0, Math.atan2(by - ay, bx - ax)], 0);
const chalkRing = (m: PaperModel, x: number, y: number, r: number, color: string) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const b = ((i + 1) / 9) * Math.PI * 2;
    chalk(m, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, color);
  }
};

/** A board with an apple, a pear, a banana and cherries. Its back is at z 0. */
function chalkboard(m: PaperModel, at: Vec3, scale = 1) {
  m.group(at, [0, 0, 0], (g) => {
    g.box([1.44, 1.06, 0.04], C.wood, [0, 0, 0.02]);
    g.box([1.3, 0.92, 0.02], C.case, [0, 0, 0.042], undefined, 0);
    chalkRing(g, -0.38, 0.17, 0.16, C.blush);
    chalk(g, -0.38, 0.33, -0.34, 0.41, C.treeLight);
    chalkRing(g, 0.08, 0.12, 0.13, C.treeLight);
    chalkRing(g, 0.08, 0.29, 0.07, C.treeLight);
    chalkRing(g, 0.4, -0.2, 0.08, C.rose);
    chalkRing(g, 0.53, -0.25, 0.08, C.rose);
    for (const x of [0.4, 0.53]) chalk(g, x, -0.13, 0.5, 0.04);
    for (const [ax, ay, bx, by] of [[-0.52, -0.1, -0.4, -0.25], [-0.4, -0.25, -0.2, -0.3], [-0.2, -0.3, -0.02, -0.22]]) chalk(g, ax, ay, bx, by, C.sun);
    for (let i = 0; i < 4; i++) chalk(g, 0.34, 0.34 - i * 0.08, 0.56 - (i % 2) * 0.07, 0.34 - i * 0.08);
  }, scale);
}

/** A board on the wall with tools. Its back is at z 0. */
function tools(m: PaperModel, at: Vec3) {
  m.group(at, [0, 0, 0], (g) => {
    g.box([1.55, 1.05, 0.04], C.plankLight, [0, 0, 0.02]);
    for (const y of [-0.55, 0.55]) g.box([1.65, 0.07, 0.08], C.timber, [0, y, 0.04]);
    // A hammer, a saw, a wrench, a rope and a pan.
    g.box([0.06, 0.6, 0.05], C.wood, [-0.58, 0, 0.08]);
    g.box([0.26, 0.11, 0.08], C.metal, [-0.58, 0.33, 0.08]);
    g.box([0.14, 0.18, 0.05], C.red, [-0.24, 0.28, 0.08]);
    g.triangles([[-0.3, 0.2, 0.08], [-0.18, 0.2, 0.08], [-0.24, -0.36, 0.08]], C.metal);
    g.box([0.06, 0.55, 0.04], C.metal, [0.08, -0.02, 0.07]);
    for (const y of [-0.31, 0.27]) g.tube([0.07, 0.07, 0.04], 10, C.metal, [0.08, y, 0.07], FRONT);
    for (let i = 0; i < 3; i++) g.tube([0.17 - i * 0.012, 0.17 - i * 0.012, 0.025], 18, i % 2 ? C.clay : C.straw, [0.45, 0.2, 0.055 + i * 0.02], FRONT);
    disc(g, 0.08, C.plankLight, [0.45, 0.2, 0.11]);
    g.tube([0.2, 0.17, 0.06], 18, C.case, [0.48, -0.24, 0.08], FRONT);
    g.box([0.24, 0.05, 0.04], C.case, [0.23, -0.24, 0.08]);
  });
}

/** The back is at z 0, and it comes out up to z 0.85. */
const SPARES: ((m: PaperModel) => void)[] = [
  // A bench with baskets, and a chalkboard over it.
  (m) => {
    chalkboard(m, [0, 1.55, 0], 1.15);
    for (const s of [-1, 1]) {
      m.box([0.5, 0.05, 0.28], C.timber, [s * 1.4, 1.45, 0.16]);
      jar(m, [s * 1.3, 1.475, 0.16], sweet(s + 2));
      jar(m, [s * 1.54, 1.475, 0.16], sweet(s + 4), 0.09);
      m.box([0.12, 0.44, 0.56], C.timber, [s * 1.3, 0.22, 0.4]);
      crate(m, [s * 1.8, 0, 0.4], 0.52, 0.5, s < 0 ? C.orange : C.leaf);
    }
    m.box([3, 0.1, 0.66], C.wood, [0, 0.49, 0.42]);
    basket(m, [-1.05, 0.54, 0.42], 0.29, C.red);
    basket(m, [-0.36, 0.54, 0.42], 0.25, C.sun);
    basket(m, [0.32, 0.54, 0.42], 0.29, C.treeLight);
    basket(m, [1.05, 0.54, 0.42], 0.25, C.butter);
    barrel(m, [0, 0, 0.45], 0.2, 0.43);
    for (const s of [-1, 1]) sack(m, [s * 0.7, 0, 0.45], 0.55, C.straw);
  },
  // A rack with jars over a chest.
  (m) => {
    m.box([3.2, 1.3, 0.05], C.timberDark, [0, 1.5, 0.03], undefined, 0);
    for (const x of [-1.62, 1.62]) m.box([0.09, 1.42, 0.3], C.timber, [x, 1.5, 0.16]);
    for (const [k, y] of [0.95, 1.38, 1.81].entries()) {
      m.box([3.24, 0.05, 0.3], C.wood, [0, y, 0.18]);
      for (let i = 0; i < 9; i++) jar(m, [-1.36 + i * 0.34, y + 0.025, 0.18], sweet(i + k * 2), 0.11 - ((i + k) % 3) * 0.012);
    }
    m.box([3.4, 0.08, 0.36], C.timber, [0, 2.17, 0.18]);
    m.box([3.2, 0.72, 0.5], C.wood, [0, 0.36, 0.3]);
    m.box([3.34, 0.07, 0.6], C.timber, [0, 0.75, 0.32]);
    for (let i = 0; i < 8; i++) {
      const x = -1.17 + (i % 4) * 0.78;
      const y = i < 4 ? 0.53 : 0.2;
      m.box([0.72, 0.28, 0.03], C.plankLight, [x, y, 0.56], undefined, 0);
      m.box([0.18, 0.06, 0.05], C.case, [x, y + 0.03, 0.58], undefined, 0);
    }
    for (const s of [-1, 1]) sack(m, [s * 1.88, 0, 0.36], 0.75, C.straw, s < 0 ? C.butter : C.clayDark);
  },
  // Milk cans and barrels under a board with tools.
  (m) => {
    tools(m, [0, 1.6, 0]);
    for (const s of [-1, 1]) {
      // Strings of onions and garlic.
      m.box([0.02, 0.85, 0.02], C.straw, [s * 1.25, 1.75, 0.08], undefined, 0);
      for (let i = 0; i < 7; i++) m.ball([0.1, 0.11, 0.09], s < 0 ? C.clay : C.paper, [s * 1.25 + (i % 2 ? 0.08 : -0.08), 1.38 + i * 0.12, 0.13], undefined, undefined, 8);
      barrel(m, [s * 1.6, 0, 0.42], 0.34, 0.84);
      basket(m, [s * 1.6, 0.85, 0.42], 0.24, s < 0 ? C.red : C.sun);
    }
    for (const x of [-0.75, -0.25]) {
      m.tube([0.2, 0.2, 0.5], 14, C.metal, [x, 0.25, 0.4]);
      m.tube([0.11, 0.2, 0.14], 14, C.metal, [x, 0.57, 0.4]);
      m.tube([0.13, 0.13, 0.08], 14, C.stoneDark, [x, 0.67, 0.4]);
    }
    for (let i = 0; i < 3; i++) basket(m, [0.35, i * 0.2, 0.42], 0.3 - i * 0.015);
    crate(m, [0.95, 0, 0.42], 0.52, 0.52, C.capybaraFur);
  },
];

/** A stand of the market, for a place in the middle of the room. */
function stand(m: PaperModel, index: number) {
  const bread = index % 2 === 1;
  m.box([3.8, 0.08, 0.96], C.wood, [0, 0.62, 0]);
  for (const x of [-1.8, 1.8]) for (const z of [-0.4, 0.4]) m.box([0.1, 0.6, 0.1], C.timber, [x, 0.3, z]);
  m.box([3.6, 0.05, 0.8], C.plank, [0, 0.18, 0], undefined, 0);
  // A short cloth in red and white at both long sides.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      m.box([0.237, 0.2, 0.025], i % 2 ? C.white : bread ? C.tile : C.red, [-1.78 + i * 0.237, 0.53, s * 0.5], undefined, 0);
    }
  }
  if (bread) {
    for (let i = 0; i < 3; i++) {
      const x = -1.35 + i * 0.5;
      m.ball([0.2, 0.13, 0.3], i % 2 ? C.wood : C.capybaraFur, [x, 0.77, 0.05], [0, 0.2, 0], undefined, 12);
      for (const z of [-0.1, 0.05, 0.2]) m.box([0.18, 0.02, 0.035], C.butter, [x, 0.9, z], [0, 0.6, 0], 0);
    }
    basket(m, [0.25, 0.66, 0], 0.32, C.paper);
    for (let i = 0; i < 2; i++) {
      m.tube([0.25, 0.25, 0.14], 18, C.sun, [0.95, 0.73 + i * 0.145, -0.05]);
      m.ball([0.04, 0.005, 0.04], C.orange, [1.02, 0.805 + i * 0.145, 0], undefined, undefined, 7);
    }
    for (let i = 0; i < 3; i++) jar(m, [1.4 + (i % 2) * 0.22, 0.66, -0.2 + i * 0.22], sweet(i), 0.11);
    for (const x of [-1, 0, 1]) sack(m, [x * 1.1, 0.205, 0], 0.4, C.straw);
  } else {
    [C.red, C.orange, C.treeLight, C.sun].forEach((color, i) => crate(m, [-1.38 + i * 0.92, 0.66, 0], 0.82, 0.72, color));
    for (let i = 0; i < 4; i++) basket(m, [-1.2 + i * 0.8, 0.205, 0], 0.24, i % 2 ? C.clay : C.leafDark);
  }
}

export const general: RoomLook = {
  floor(m, w, d) {
    boards(m, w, d, 20, [C.bearFur, C.capybaraFur, C.capybaraNose, C.capybaraFur], C.timber);
  },
  wall(m, long) {
    sheet(m, long, ROOM_HIGH, C.butter, [0, ROOM_HIGH / 2, 0]);
    sheet(m, long, 0.85, C.wood, [0, 0.425, 0.008]);
    for (let i = 0; i < Math.floor(long / 0.5); i++) sheet(m, 0.022, 0.8, C.timber, [-long / 2 + i * 0.5 + 0.25, 0.43, 0.016]);
    sheet(m, long, 0.1, C.timber, [0, 0.87, 0.024]);
    sheet(m, long, 0.16, C.timber, [0, 0.08, 0.024]);
    sheet(m, long, 0.16, C.timber, [0, ROOM_HIGH - 0.08, 0.032]);
    const parts = Math.round(long / 2.4);
    for (let i = 0; i <= parts; i++) {
      const x = -long / 2 + 0.1 + (i * (long - 0.2)) / parts;
      sheet(m, 0.2, ROOM_HIGH, C.timber, [x, ROOM_HIGH / 2, 0.04]);
    }
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, up - 0.04, 0.05], C.plankLight, [0, up / 2, -0.2], undefined, 0);
    for (const x of [-1, 1]) m.box([0.12, up, depth + 0.04], C.timber, [x * (width / 2 - 0.05), up / 2, 0], undefined, 0);
    for (const y of [low, high]) m.box([width, 0.07, depth], C.wood, [0, y - 0.035, 0], undefined, 0);
    m.box([width + 0.14, 0.09, depth + 0.08], C.timber, [0, up + 0.03, 0], undefined, 0);
    m.box([width - 0.1, low - 0.07, depth - 0.1], C.timber, [0, (low - 0.07) / 2, -0.03], undefined, 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.575 + i * 1.05;
      m.box([0.94, low - 0.28, 0.03], C.wood, [x, (low - 0.04) / 2, depth / 2 - 0.07], undefined, 0);
      m.box([0.2, 0.06, 0.05], C.case, [x, low - 0.26, depth / 2 - 0.05], undefined, 0);
    }
  },
  table(m) {
    plainTable(m, C.wood, C.timber);
    const { width, depth, low } = TABLE;
    // The front of a market stand: boards across.
    for (const y of [0.13, 0.29, 0.45]) m.box([width - 0.1, 0.12, 0.03], C.plank, [0, y, depth / 2 - 0.065], undefined, 0);
    for (const x of [-2.1, 0, 2.1]) m.box([0.12, low - 0.07, 0.08], C.timber, [x, (low - 0.07) / 2, depth / 2 - 0.05], undefined, 0);
  },
  counter(m) {
    m.box([1.5, 0.82, 0.7], C.wood, [0, 0.41, 0]);
    m.box([1.62, 0.09, 0.82], C.timber, [0, 0.86, 0]);
    for (const x of [-0.5, 0, 0.5]) m.box([0.42, 0.56, 0.03], C.plankLight, [x, 0.4, 0.355], undefined, 0);
    // The scale of brass.
    m.tube([0.1, 0.14, 0.08], 14, C.sun, [-0.52, 0.945, 0.12]);
    m.box([0.05, 0.34, 0.05], C.sun, [-0.52, 1.14, 0.12]);
    m.box([0.48, 0.035, 0.035], C.sun, [-0.52, 1.3, 0.12]);
    for (const s of [-1, 1]) {
      const x = -0.52 + s * 0.22;
      m.box([0.012, 0.18, 0.012], C.case, [x, 1.21, 0.12], undefined, 0);
      m.tube([0.13, 0.09, 0.04], 14, C.sun, [x, 1.11, 0.12]);
    }
    // The old cash register, with its keys to the keeper.
    m.box([0.42, 0.18, 0.38], C.case, [0.5, 0.995, 0.02]);
    m.box([0.36, 0.2, 0.24], C.case, [0.5, 1.17, 0.07]);
    m.box([0.24, 0.09, 0.03], C.glow, [0.5, 1.21, 0.2]);
    for (let i = 0; i < 8; i++) m.box([0.05, 0.035, 0.045], C.paper, [0.39 + (i % 4) * 0.075, 1.1 - Math.floor(i / 4) * 0.005, -0.08 - Math.floor(i / 4) * 0.07], undefined, 0);
    for (let i = 0; i < 2; i++) jar(m, [-0.08 + i * 0.22, 0.905, 0.2], sweet(i * 3), 0.1);
  },
  spare(m, index, shelf) {
    if (shelf.table) return stand(m, index);
    const back = Math.abs(shelf.center.x) > 6 ? -0.29 : -0.39;
    m.group([0, 0, back], [0, 0, 0], SPARES[index % SPARES.length]);
  },
  decor(m, room) {
    const { barrels, sacks } = ROOM_PLANS.general.things;
    const bx = (barrels.minX + barrels.maxX) / 2;
    const bz = (barrels.minZ + barrels.maxZ) / 2;
    barrel(m, [bx - 0.65, 0, bz - 0.2], 0.42, 1);
    barrel(m, [bx + 0.3, 0, bz - 0.3], 0.36, 0.86);
    basket(m, [bx - 0.65, 1.01, bz - 0.2], 0.3, C.red);
    crate(m, [bx + 0.3, 0.87, bz - 0.3], 0.5, 0.5, C.orange);
    crate(m, [bx - 0.42, 0, bz + 0.4], 0.75, 0.52, C.red);
    crate(m, [bx + 0.5, 0, bz + 0.38], 0.75, 0.52, C.orange);

    const sx = (sacks.minX + sacks.maxX) / 2;
    const { minZ } = sacks;
    sack(m, [sx + 0.1, 0, minZ + 0.42], 1.15, C.straw, C.butter);
    sack(m, [sx - 0.1, 0, minZ + 1.1], 1, C.stoneWarm, C.clayDark);
    sack(m, [sx + 0.2, 0, minZ + 1.65], 1.05, C.straw);
    sack(m, [sx - 0.18, 0, minZ + 1.95], 0.72, C.stoneWarm);
    // The scoop in the first sack.
    m.tube([0.08, 0.06, 0.18], 10, C.metal, [sx + 0.05, 0.93, minZ + 0.42], [0, 0, 0.9]);
    m.limb([sx + 0.12, 0.97, minZ + 0.42], [sx + 0.36, 1.12, minZ + 0.42], C.timber, 0.028);
    for (let i = 0; i < 4; i++) basket(m, [sx + 0.08, i * 0.22, minZ + 2.48], 0.31 - i * 0.015, i === 3 ? C.paper : undefined);

    rug(m, 0, 1.9, [[1.35, C.redDark], [1.18, C.butter], [1.02, C.red], [0.6, C.butter], [0.46, C.clayDark]]);

    // The striped cloth over the shelves at the north wall.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = s * (1.86 + i * 0.3);
        const color = i % 2 ? C.white : C.red;
        m.box([0.3, 0.035, 0.38], color, [x, 3.1, -5.84], [0.75, 0, 0], 0);
        sheet(m, 0.3, 0.09, color, [x, 2.93, -5.7]);
        m.group([x, 2.885, -5.7], [0, 0, 0], (g) => g.shape(new CircleGeometry(0.15, 8, Math.PI, Math.PI), color));
      }
    }
    chalkboard(m, [6.1, 1.9, -5.98], 1.05);
    tools(m, [-6.1, 1.9, -5.98]);
    if (!room.next) {
      m.tube([0.68, 0.68, 0.06], 28, C.timber, [0, 1.65, -5.96], FRONT);
      disc(m, 0.56, C.sky, [0, 1.65, -5.92], 28);
      disc(m, 0.2, C.sun, [0.18, 1.86, -5.912]);
      m.group([0, 1.4, -5.904], [0, 0, 0], (g) => g.shape(new CircleGeometry(0.48, 20, Math.PI * 1.04, Math.PI * 0.92), C.hill));
      for (const [w, h] of [[0.06, 1.14], [1.14, 0.06]]) m.box([w, h, 0.03], C.timber, [0, 1.65, -5.895], undefined, 0);
    }
    // West wall near the door: a rack with jars.
    m.group([-6.96, 0, 3.9], [0, Math.PI / 2, 0], (g) => {
      for (const [k, y] of [1.15, 1.65, 2.15].entries()) {
        g.box([2.9, 0.06, 0.3], C.timber, [0, y, 0.15]);
        for (const x of [-1.2, 1.2]) g.box([0.06, 0.18, 0.22], C.timber, [x, y - 0.12, 0.11]);
        for (let i = 0; i < 7; i++) jar(g, [-1.2 + i * 0.4, y + 0.03, 0.16], sweet(i + k), 0.12 - ((i + k) % 3) * 0.015);
      }
    });
    m.group([6.98, 0, 3.2], [0, -Math.PI / 2, 0], (g) => tools(g, [0, 1.9, 0]));
    // Jars on narrow boards over the side shelves.
    for (const s of [-1, 1]) {
      m.group([s * 6.98, 0, 0], [0, (-s * Math.PI) / 2, 0], (g) => {
        for (let i = 0; i < 4; i++) {
          const x = s * (-3.6 + i * 1.75);
          g.box([0.8, 0.05, 0.24], C.timber, [x, 2.85, 0.12], undefined, 0);
          for (let k = -1; k <= 1; k++) jar(g, [x + k * 0.25, 2.875, 0.13], sweet(i * 2 + k + 2), 0.1 - (k & 1) * 0.012);
        }
      });
    }
  },
};
