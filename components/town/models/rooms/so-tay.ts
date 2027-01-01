// The notebook shop: a quiet stationery café in pink, cream and light wood.
import { TorusGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { pot } from "../plants";
import { FLAT, rug, ROOM_HIGH, sheet, type RoomLook } from "./kit";

const LYING: Vec3 = [Math.PI / 2, 0, 0];

/** A round board, and a round dot on a wall. */
const disc = (m: PaperModel, r: number, h: number, color: string, at: Vec3, turn?: Vec3) =>
  m.prism([r, r, h], 20, color, at, turn);
const dot = (m: PaperModel, r: number, color: string, at: Vec3) => disc(m, r, 0.012, color, at, LYING);

/** A row of small flags on a string, along x. */
function bunting(m: PaperModel, from: number, to: number, y: number, z: number) {
  const count = Math.round((to - from) / 0.34);
  const step = (to - from) / count;
  const sag = (i: number) => y - Math.sin((i / count) * Math.PI) * 0.12;
  for (let i = 0; i < count; i++) {
    const x = from + i * step;
    m.box([step + 0.01, 0.014, 0.01], C.timber, [x + step / 2, (sag(i) + sag(i + 1)) / 2, z], [0, 0, Math.atan2(sag(i + 1) - sag(i), step)], 0);
    const top = (sag(i) + sag(i + 1)) / 2;
    m.triangles([[x + 0.04, top, z + 0.01], [x + step - 0.04, top, z + 0.01], [x + step / 2, top - 0.24, z + 0.01]], [C.rose, C.paper, C.leaf, C.sun][i % 4]);
  }
}

/** A cup with its saucer. */
const cup = (m: PaperModel, [x, y, z]: Vec3, color: string) => {
  m.tube([0.085, 0.07, 0.012], 14, C.white, [x, y + 0.006, z]);
  m.tube([0.055, 0.04, 0.085], 12, color, [x, y + 0.055, z]);
  disc(m, 0.043, 0.005, C.clayDark, [x, y + 0.1, z]);
};

/** A closed notebook that lies, with its band. */
const note = (m: PaperModel, at: Vec3, color: string, turn = 0) =>
  m.group(at, [0, turn, 0], (g) =>
    g.box([0.34, 0.07, 0.26], color, [0, 0.035, 0], undefined, 0.012)
      .box([0.3, 0.045, 0.01], C.page, [0.012, 0.035, 0.128], undefined, 0)
      .box([0.03, 0.08, 0.265], C.ink, [0.11, 0.035, 0], undefined, 0),
  );

const vase = (m: PaperModel, [x, y, z]: Vec3, color: string, bloom: string) => {
  m.tube([0.05, 0.08, 0.18], 12, color, [x, y + 0.09, z]);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    const top: Vec3 = [x + Math.cos(a) * 0.12, y + 0.34 + (i % 2) * 0.08, z + Math.sin(a) * 0.08];
    m.limb([x, y + 0.16, z], top, C.leafDark, 0.009);
    m.ball([0.05, 0.045, 0.05], i % 2 ? bloom : C.white, top, undefined, bloom, 8);
  }
};

/** A stool, or a chair when it has a back at -z. */
function chair(m: PaperModel, color: string, back: boolean) {
  for (const x of [-0.13, 0.13]) for (const z of [-0.12, 0.12]) m.limb([x * 1.2, 0.03, z * 1.2], [x, 0.4, z], C.wood, 0.025);
  disc(m, 0.2, 0.05, C.plankLight, [0, 0.42, 0]);
  m.tube([0.17, 0.19, 0.06], 16, color, [0, 0.47, 0]);
  if (!back) return;
  for (const x of [-0.14, 0.14]) m.limb([x, 0.4, -0.15], [x, 0.86, -0.18], C.wood, 0.022);
  m.box([0.38, 0.17, 0.05], color, [0, 0.83, -0.18]);
}

/** A window with curtains, with its back at z = 0. */
function curtained(m: PaperModel, w: number, h: number) {
  m.box([w + 0.14, h + 0.14, 0.05], C.white, [0, 0, 0.025]);
  sheet(m, w, h, C.sky, [0, 0, 0.056]);
  sheet(m, w, h * 0.22, C.leaf, [0, -h * 0.39, 0.063]);
  for (const [x, y, r] of [[-0.28, -0.24, 0.17], [-0.1, -0.22, 0.12], [0.3, -0.26, 0.15]]) dot(m, r * h * 0.7, C.tree, [x * w, y * h, 0.07]);
  dot(m, h * 0.09, C.sun, [w * 0.28, h * 0.24, 0.07]);
  for (const x of [-w / 4, 0, w / 4]) m.box([0.05, h, 0.03], C.white, [x, 0, 0.09], undefined, 0);
  m.box([w, 0.05, 0.03], C.white, [0, h * 0.08, 0.09], undefined, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) m.limb([s * (w / 2 - 0.1 + i * 0.1), h / 2, 0.14], [s * (w / 2 + 0.05 + i * 0.1), -h / 2, 0.14], i === 1 ? C.blush : C.rose, 0.06, 0.08);
    m.box([0.34, 0.07, 0.03], C.sun, [s * (w / 2 + 0.1), -h * 0.18, 0.23], undefined, 0);
  }
  for (let i = 0; i < Math.round(w / 0.24) + 2; i++) {
    const n = Math.round(w / 0.24) + 1;
    m.prism([0.12, 0.12, 0.06], 10, i % 2 ? C.paper : C.rose, [-w / 2 - 0.1 + (i * (w + 0.2)) / n, h / 2 + 0.07, 0.15], LYING);
  }
}

/** The long cushion under the window of the west wall. */
function seat(m: PaperModel) {
  const { minZ, maxZ } = ROOM_PLANS["so-tay"].things.seat;
  const z = (minZ + maxZ) / 2;
  const long = maxZ - minZ;
  m.box([0.95, 0.4, long - 0.3], C.plankLight, [-6.5, 0.2, z]);
  for (let i = 0; i < 4; i++) {
    const at = z - (long - 0.3) / 2 + (i + 0.5) * ((long - 0.3) / 4);
    m.box([0.02, 0.24, 0.66], C.wood, [-6.02, 0.2, at], undefined, 0);
    m.box([0.04, 0.05, 0.18], C.paper, [-6, 0.24, at], undefined, 0);
    m.box([0.93, 0.16, (long - 0.34) / 4], i % 2 ? C.rose : C.blush, [-6.48, 0.48, at], undefined, 0.07);
  }
  [C.paper, C.sun, C.mint, C.pink, C.paper].forEach((color, i) =>
    m.ball([0.11, 0.23, 0.24], color, [-6.79 + (i % 2) * 0.05, 0.76, minZ + 0.5 + i * 0.65], [0, 0, 0.2 - (i % 2) * 0.1], color, 12),
  );
  note(m, [-6.3, 0.56, z + 0.2], C.rose, 0.4);
  note(m, [-6.3, 0.63, z + 0.2], C.mint, 0.15);
  cup(m, [-6.25, 0.56, z - 0.45], C.blueLight);
  m.group([-6.98, 1.85, z], [0, Math.PI / 2, 0], (g) => {
    curtained(g, 2.6, 1.25);
    g.box([2.7, 0.2, 0.22], C.wood, [0, -0.81, 0.13]);
    for (let i = 0; i < 15; i++) {
      const x = -1.2 + i * 0.17;
      g.ball([0.11, 0.09, 0.09], i % 2 ? C.tree : C.leafDark, [x, -0.7, 0.12], undefined, C.treeDeep, 8);
      g.ball([0.055, 0.055, 0.055], [C.rose, C.sun, C.white, C.red][i % 4], [x, -0.62 + (i % 3) * 0.02, 0.18], undefined, undefined, 8);
    }
  });
  // Little side tables at both ends, with flowers.
  for (const [at, color] of [[minZ + 0.1, C.blueLight], [maxZ - 0.1, C.sun]] as const) {
    m.box([0.6, 0.5, 0.2], C.wood, [-6.55, 0.25, at]);
    vase(m, [-6.55, 0.5, at], color, C.rose);
  }
}

function desk(m: PaperModel) {
  for (const x of [-0.68, 0.68]) for (const z of [-0.38, 0.02]) m.limb([x, 0.03, z], [x, 0.66, z], C.wood, 0.035);
  m.box([1.52, 0.08, 0.56], C.plankLight, [0, 0.7, -0.18]);
  m.box([1.36, 0.12, 0.44], C.rose, [0, 0.62, -0.18]);
  for (const s of [-1, 1]) {
    m.box([0.28, 0.025, 0.34], C.paper, [s * 0.14, 0.76, -0.12], [0, 0, s * 0.07], 0.006);
    for (let i = 0; i < 5; i++) m.box([0.2, 0.004, 0.012], s < 0 ? C.blueLight : C.rose, [s * 0.14, 0.775, -0.23 + i * 0.055], [0, 0, s * 0.07], 0);
  }
  [C.rose, C.mint, C.sun].forEach((color, i) =>
    m.group([0.42 + i * 0.1, 0.77, 0 - (i % 2) * 0.12], [0, i, 0], (g) => g.shape(new TorusGeometry(0.055, 0.025, 6, 14), color, undefined).tube([0.03, 0.03, 0.02], 8, C.page, [0, 0, 0], LYING)),
  );
  m.tube([0.09, 0.08, 0.17], 14, C.tile, [-0.55, 0.825, -0.3]);
  [C.red, C.sun, C.leaf, C.ink, C.orange].forEach((color, i) =>
    m.limb([-0.55 + (i - 2) * 0.022, 0.86, -0.3], [-0.55 + (i - 2) * 0.06, 1.08 + (i % 2) * 0.05, -0.3 + (i % 3) * 0.03], color, 0.016),
  );
  vase(m, [0.55, 0.74, -0.34], C.white, C.blush);
  m.group([0, 0, 0.22], [0, 0, 0], (g) => chair(g, C.blush, false));
}

/** Two little café tables with their chairs. */
function cafeTables(m: PaperModel) {
  for (const s of [-1, 1]) {
    const x = s * 1.12;
    m.tube([0.24, 0.27, 0.05], 18, C.timber, [x, 0.03, 0]);
    m.tube([0.05, 0.06, 0.66], 10, C.timber, [x, 0.36, 0]);
    disc(m, 0.43, 0.06, C.plankLight, [x, 0.72, 0]);
    disc(m, 0.3, 0.012, s < 0 ? C.pink : C.paper, [x, 0.755, 0]);
    for (const side of [-1, 1]) {
      m.group([x + side * 0.68, 0, 0], [0, -side * Math.PI / 2, 0], (g) => chair(g, side * s < 0 ? C.blush : C.mint, true));
    }
    cup(m, [x - 0.2, 0.76, 0.08], C.rose);
    if (s < 0) vase(m, [x + 0.1, 0.76, -0.1], C.blueLight, C.rose);
    else {
      note(m, [x + 0.1, 0.76, -0.05], C.leaf, 0.5);
      cup(m, [x + 0.12, 0.76, 0.22], C.sun);
    }
  }
}

/** A long low stand with piles of notebooks. */
function island(m: PaperModel) {
  m.box([3.7, 0.5, 0.86], C.paper, [0, 0.33, 0]);
  m.box([3.5, 0.08, 0.7], C.wood, [0, 0.04, 0]);
  for (let i = 0; i < 9; i++) m.box([0.2, 0.5, 0.012], C.pink, [-1.6 + i * 0.4, 0.33, 0.432], undefined, 0);
  m.box([3.9, 0.09, 1], C.plankLight, [0, 0.62, 0]);
  const colors = [C.rose, C.mint, C.sun, C.blueLight, C.blush, C.leaf];
  [-1.5, -0.85, 0.85, 1.5].forEach((x, p) => {
    for (let i = 0; i < 3 + (p % 3); i++) note(m, [x, 0.67 + i * 0.072, 0.08], colors[(i + p * 2) % 6], ((i * 3 + p) % 5) * 0.1 - 0.2);
  });
  m.box([0.8, 0.3, 0.6], C.rose, [0, 0.81, -0.05]);
  note(m, [0, 0.96, -0.05], C.sun, -0.2);
  vase(m, [0, 1.03, -0.08], C.white, C.blush);
  for (const x of [-0.45, 0.45]) cup(m, [x, 0.67, 0.34], C.blueLight);
}

/** A board with notes and flags, over a low cupboard. */
function pinBoard(m: PaperModel) {
  m.box([2.9, 1.5, 0.06], C.wood, [0, 1.9, -0.26]);
  sheet(m, 2.72, 1.32, C.straw, [0, 1.9, -0.224]);
  const papers = [C.paper, C.pink, C.mint, C.butter, C.sky];
  for (let i = 0; i < 12; i++) {
    const x = -1.1 + (i % 6) * 0.44;
    const y = i < 6 ? 2.24 : 1.65;
    m.group([x + ((i * 3) % 4) * 0.02, y + ((i * 5) % 3) * 0.04, -0.205], [0, 0, ((i * 7) % 5) * 0.07 - 0.14], (g) => {
      sheet(g, 0.34, 0.42, papers[i % 5], [0, 0, 0]);
      for (let l = 0; l < 3; l++) sheet(g, 0.22 - l * 0.04, 0.018, C.haze, [-l * 0.02, 0.05 - l * 0.08, 0.008]);
      dot(g, 0.032, i % 3 ? C.red : C.blue, [0, 0.16, 0.014]);
    });
  }
  bunting(m, -1.6, 1.6, 2.9, -0.24);
  m.box([3.2, 0.7, 0.5], C.paper, [0, 0.39, -0.04]);
  m.box([3.3, 0.07, 0.6], C.plankLight, [0, 0.77, -0.01]);
  for (let i = 0; i < 4; i++) {
    const x = -1.17 + i * 0.78;
    m.box([0.68, 0.52, 0.02], i % 2 ? C.pink : C.mint, [x, 0.39, 0.22], undefined, 0);
    dot(m, 0.04, C.wood, [x, 0.5, 0.24]);
  }
  pot(m, [-1.35, 0.8, -0.02], 0.65, C.rose);
  for (let i = 0; i < 5; i++) note(m, [1.15, 0.8 + i * 0.072, 0], [C.rose, C.sun, C.blueLight][i % 3], (i % 3) * 0.15 - 0.15);
  vase(m, [0.4, 0.8, -0.05], C.blueLight, C.blush);
}

/** A café bar with cups and jars. */
function coffeeBar(m: PaperModel) {
  m.box([3.9, 0.9, 0.55], C.rose, [0, 0.45, -0.02]);
  for (let i = 0; i < 12; i++) m.box([0.16, 0.74, 0.02], C.paper, [-1.76 + i * 0.32, 0.44, 0.262], undefined, 0);
  m.box([4.1, 0.09, 0.68], C.plankLight, [0, 0.94, 0.02]);
  for (const y of [1.65, 2.15]) {
    m.box([3.4, 0.06, 0.28], C.wood, [0, y, -0.16], undefined, 0);
    for (let i = 0; i < 9; i++) {
      const x = -1.5 + i * 0.375;
      const color = [C.paper, C.blueLight, C.rose, C.mint, C.sun][(i + (y > 2 ? 2 : 0)) % 5];
      if (y > 2 && i % 3 === 1) {
        m.tube([0.1, 0.1, 0.24], 10, C.glassLight, [x, y + 0.15, -0.16]);
        disc(m, 0.105, 0.06, C.wood, [x, y + 0.3, -0.16]);
      } else {
        m.tube([0.08, 0.06, 0.14], 10, color, [x, y + 0.1, -0.16]);
      }
    }
  }
  // A board with the drinks of the day.
  m.box([1.5, 0.52, 0.04], C.wood, [0, 2.7, -0.27]);
  sheet(m, 1.38, 0.4, C.case, [0, 2.7, -0.245]);
  for (let i = 0; i < 3; i++) {
    sheet(m, 0.55 - i * 0.08, 0.025, C.paper, [-0.3, 2.82 - i * 0.12, -0.235]);
    dot(m, 0.028, C.sun, [0.45, 2.82 - i * 0.12, -0.235]);
  }
  coffeeMachine(m, [-1.4, 0.985, 0]);
  cake(m, [1.35, 0.985, 0.05]);
  for (const x of [-0.6, -0.25, 0.3]) cup(m, [x, 0.985, 0.1], x > 0 ? C.sun : C.blueLight);
}

function coffeeMachine(m: PaperModel, at: Vec3) {
  m.group(at, [0, 0, 0], (g) => {
    g.box([0.44, 0.1, 0.36], C.case, [0, 0.05, 0]);
    g.box([0.44, 0.34, 0.16], C.red, [0, 0.27, -0.1]);
    g.box([0.48, 0.14, 0.36], C.red, [0, 0.5, 0], undefined, 0.05);
    g.tube([0.05, 0.05, 0.08], 10, C.metal, [0, 0.4, 0.06]);
    g.tube([0.055, 0.045, 0.1], 10, C.white, [0, 0.15, 0.07]);
    for (const x of [-0.12, 0.12]) dot(g, 0.03, C.paper, [x, 0.5, 0.185]);
  });
}

/** A cake on a stand, under a dome of thin glass. */
function cake(m: PaperModel, [x, y, z]: Vec3) {
  m.tube([0.07, 0.1, 0.1], 12, C.white, [x, y + 0.05, z]);
  disc(m, 0.23, 0.03, C.white, [x, y + 0.11, z]);
  m.tube([0.15, 0.15, 0.12], 16, C.pink, [x, y + 0.18, z]);
  m.tube([0.155, 0.155, 0.03], 16, C.paper, [x, y + 0.25, z]);
  for (let i = 0; i < 5; i++) m.ball([0.028, 0.03, 0.028], C.red, [x + Math.cos(i * 1.26) * 0.09, y + 0.28, z + Math.sin(i * 1.26) * 0.09]);
  for (const turn of [0.5, 2.07]) {
    m.group([x, y + 0.14, z], [0, turn, 0], (g) => g.shape(new TorusGeometry(0.22, 0.007, 4, 14, Math.PI), C.glass));
  }
  m.ball([0.035, 0.035, 0.035], C.sun, [x, y + 0.37, z]);
}

export const soTay: RoomLook = {
  floor(m, w, d) {
    m.box([w, 0.1, d], C.line, [0, -0.05, 0], undefined, 0);
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        m.group([x + 0.5 - w / 2, 0.006, z + 0.5 - d / 2], FLAT, (g) => sheet(g, 0.97, 0.97, (x + z) % 2 ? C.paper : C.pink, [0, 0, 0]));
      }
    }
  },
  wall(m, long, _side, color) {
    sheet(m, long, ROOM_HIGH - 1.1, color, [0, (ROOM_HIGH + 1.1) / 2, 0]);
    sheet(m, long, 1.1, C.paper, [0, 0.55, 0]);
    const count = Math.round(long / 0.7);
    for (let i = 0; i < count; i++) {
      const x = -long / 2 + ((i + 0.5) * long) / count;
      sheet(m, 0.18, 0.92, C.butter, [x, 0.56, 0.008]);
      sheet(m, 0.09, 2.2, C.paper, [x, 2.24, 0.008]);
    }
    sheet(m, long, 0.14, C.wood, [0, 0.07, 0.016]);
    m.box([long, 0.08, 0.06], C.wood, [0, 1.12, 0.02], undefined, 0);
    sheet(m, long, 0.1, C.rose, [0, 3.35, 0.016]);
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, up - 0.04, 0.06], C.paper, [0, up / 2, -0.2], undefined, 0);
    for (const s of [-1, 1]) m.box([0.1, up, depth], C.plankLight, [s * (width / 2 - 0.05), up / 2, 0]);
    m.box([width + 0.1, 0.09, depth + 0.08], C.plankLight, [0, up + 0.03, 0], undefined, 0);
    for (const y of [low, high]) m.box([width - 0.1, 0.07, depth], C.plankLight, [0, y - 0.035, 0], undefined, 0);
    m.box([width - 0.1, low - 0.07, depth - 0.08], C.plankLight, [0, (low - 0.07) / 2, -0.02], undefined, 0);
    // A valance with round ends, and drawers.
    for (let i = 0; i < 14; i++) {
      const x = -2.015 + i * 0.31;
      const color = i % 2 ? C.paper : C.rose;
      m.box([0.31, 0.1, 0.03], color, [x, up - 0.06, 0.26], undefined, 0);
      m.prism([0.155, 0.155, 0.03], 10, color, [x, up - 0.11, 0.26], LYING);
    }
    for (let i = 0; i < 5; i++) {
      const x = -1.68 + i * 0.84;
      m.box([0.74, low - 0.24, 0.03], i % 2 ? C.pink : C.mint, [x, (low - 0.07) / 2, 0.2], undefined, 0);
      m.box([0.18, 0.045, 0.03], C.wood, [x, low / 2 + 0.05, 0.23], undefined, 0);
    }
  },
  table(m) {
    const { width, depth, low, high } = TABLE;
    const half = depth / 2;
    for (const [y, z] of [[low, half / 2], [high, -half / 2]]) m.box([width, 0.07, half], C.plankLight, [0, y - 0.035, z], undefined, 0.02);
    // A cloth with scallops on both long sides.
    m.box([width - 0.16, low - 0.07, half - 0.08], C.pink, [0, (low - 0.07) / 2, half / 2 - 0.04], undefined, 0);
    m.box([width - 0.16, high - 0.07, half - 0.08], C.pink, [0, (high - 0.07) / 2, -half / 2 + 0.04], undefined, 0);
    for (const [y, z] of [[low - 0.12, half - 0.05], [high - 0.12, -half + 0.05]]) {
      const back = z < 0 ? -1 : 1;
      m.box([width - 0.1, 0.1, 0.03], C.rose, [0, y, z], undefined, 0);
      for (let i = 0; i < 14; i++) m.prism([0.15, 0.15, 0.025], 10, C.rose, [-1.95 + i * 0.3, y - 0.05, z - back * 0.004], LYING);
    }
  },
  counter(m) {
    m.box([1.52, 0.84, 0.72], C.rose, [0, 0.42, 0]);
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) m.box([0.15, 0.7, 0.015], C.paper, [-0.6 + i * 0.3, 0.42, s * 0.364], undefined, 0);
    }
    m.box([1.6, 0.08, 0.8], C.plankLight, [0, 0.87, 0]);
    coffeeMachine(m, [-0.5, 0.91, -0.08]);
    cake(m, [0.45, 0.91, 0.05]);
    cup(m, [-0.08, 0.91, 0.2], C.blueLight);
  },
  spare(m, _index, { center, table }) {
    if (table) (center.x < 0 ? cafeTables : island)(m);
    else (center.x < 0 ? pinBoard : coffeeBar)(m);
  },
  decor(m, room) {
    const at = ROOM_PLANS["so-tay"].things.desk;
    rug(m, 0, 1.3, [[1.5, C.rose], [1.4, C.paper], [1.05, C.blush], [0.95, C.butter]]);
    // A flower on the rug.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m.group([Math.cos(a) * 0.4, 0.036, 1.3 + Math.sin(a) * 0.4], FLAT, (g) => g.prism([0.27, 0.27, 0.004], 14, C.rose, [0, 0, 0], LYING));
    }
    disc(m, 0.25, 0.006, C.sun, [0, 0.04, 1.3]);
    seat(m);
    m.group([(at.minX + at.maxX) / 2, 0, (at.minZ + at.maxZ) / 2], [0, 0, 0], desk);
    for (const s of [-1, 1]) {
      m.group([s * 6.1, 2.05, -5.98], [0, 0, 0], (g) => curtained(g, 0.9, 1.1));
      // A small picture at the far end of each side wall.
      m.group([s * 6.98, 1.8, -5], [0, -s * Math.PI / 2, 0], (g) => {
        g.box([0.8, 0.95, 0.04], C.wood, [0, 0, 0.02]);
        sheet(g, 0.66, 0.81, s < 0 ? C.mint : C.butter, [0, 0, 0.047]);
        for (let i = 0; i < 5; i++) dot(g, 0.085, C.rose, [Math.cos(i * 1.26) * 0.13, 0.1 + Math.sin(i * 1.26) * 0.13, 0.054]);
        dot(g, 0.07, C.sun, [0, 0.1, 0.066]);
        sheet(g, 0.035, 0.3, C.leafDark, [0, -0.2, 0.056]);
      });
    }
    for (const from of [-5.4, 1.8]) bunting(m, from, from + 3.6, 3.2, -5.94);
    m.group([6.94, 0, 2.8], [0, -Math.PI / 2, 0], (g) => {
      bunting(g, -2.6, 2.6, 3.15, 0);
      // Shelves of little plants and notebooks behind the counter.
      for (const [x, y] of [[-1.5, 1.6], [0, 2.15], [1.5, 1.6]] as const) {
        g.box([1.2, 0.06, 0.24], C.wood, [x, y, 0.08]);
        g.tube([0.09, 0.07, 0.14], 10, C.clay, [x - 0.35, y + 0.1, 0.09]);
        g.ball([0.13, 0.12, 0.1], C.tree, [x - 0.35, y + 0.27, 0.09], undefined, C.treeDeep, 10);
        [C.mint, C.sun, C.blueLight, C.rose].forEach((color, i) => g.box([0.09, 0.34 - (i % 2) * 0.05, 0.17], color, [x + 0.05 + i * 0.11, y + 0.2 - (i % 2) * 0.025, 0.09], undefined, 0));
      }
    });
    if (!room.next) m.group([0, 1.75, -5.98], [0, 0, 0], (g) => curtained(g, 0.8, 1));
  },
};
