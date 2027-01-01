// The pen shop: a cool gallery in white and ink blue, with thin golden lines.
import { TorusGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { pencil } from "../parts";
import { FLAT, ROOM_HIGH, sheet, type RoomLook, type Side } from "./kit";

const LYING: Vec3 = [Math.PI / 2, 0, 0];

/** A sharp box: flat trim needs no soft edge. */
const slab = (m: PaperModel, size: Vec3, color: string, at: Vec3, turn?: Vec3) =>
  m.box(size, color, at, turn, 0);

/** A stroke of a pen on a wall: short straight pieces with round joints. */
function stroke(m: PaperModel, points: [number, number][], color: string, z: number, wide = 0.034) {
  points.slice(1).forEach(([x, y], i) => {
    const [a, b] = points[i];
    const long = Math.hypot(x - a, y - b);
    const thick = wide * (1 + 0.45 * Math.sin(i * 1.3));
    slab(m, [long + thick * 0.6, thick, 0.008], color, [(a + x) / 2, (b + y) / 2, z + (i % 2) * 0.001], [0, 0, Math.atan2(y - b, x - a)]);
  });
}

/** Loops of handwriting, from left to right. */
const writing = (width: number, high: number, loops: number, seed: number) =>
  Array.from({ length: loops * 9 + 1 }, (_, i): [number, number] => {
    const t = i / (loops * 9);
    const a = t * loops * Math.PI * 2;
    const tall = 0.65 + 0.35 * Math.sin(seed + Math.floor(i / 9) * 2.3);
    return [(t - 0.5) * width * 0.86 - (Math.sin(a) * width) / loops / 3, (-Math.cos(a) * high * tall) / 2];
  });

/** A gold frame with handwriting. It hangs with its back at z = 0. */
function frame(m: PaperModel, w: number, h: number, seed: number) {
  slab(m, [w, h, 0.05], C.sun, [0, 0, 0.025]);
  slab(m, [w - 0.08, h - 0.08, 0.03], C.ink, [0, 0, 0.045]);
  sheet(m, w - 0.22, h - 0.22, C.paper, [0, 0, 0.067]);
  // Two lines of writing, and the second one stops early.
  for (const [x, y, wide, color] of [[0, 0.17, w - 0.2, C.ink], [-w * 0.1, -0.18, w * 0.6, C.blue]] as const) {
    m.group([x, h * y, 0], [0, 0, 0.03], (g) => stroke(g, writing(wide, h * 0.22, Math.round(wide * 2.4), seed + y * 9), color, 0.075, 0.028));
  }
}

/** A bottle of ink with its cap and label. */
function bottle(m: PaperModel, [x, y, z]: Vec3, color: string, size = 1) {
  m.prism([0.1 * size, 0.11 * size, 0.15 * size], 8, color, [x, y + 0.075 * size, z], [0, Math.PI / 8, 0]);
  m.prism([0.05 * size, 0.05 * size, 0.07 * size], 10, C.sun, [x, y + 0.18 * size, z]);
  slab(m, [0.11 * size, 0.07 * size, 0.01], C.paper, [x, y + 0.075 * size, z + 0.102 * size]);
}

const INKS = [C.tile, C.red, C.leafDark, C.case, C.rose, C.orange];

/** A pen that lies along x. */
function pen(m: PaperModel, [x, y, z]: Vec3, color: string, turn = 0) {
  m.group([x, y, z], [0, turn, 0], (g) => {
    g.limb([-0.22, 0, 0], [0.14, 0, 0], color, 0.028);
    g.tube([0.031, 0.031, 0.03], 8, C.sun, [-0.07, 0, 0], [0, 0, Math.PI / 2]);
    g.cone([0.028, 0.09], 8, C.sun, [0.205, 0, 0], [0, 0, -Math.PI / 2]);
  });
}

/** A fountain pen that stands, with its nib at the top. Its foot is at 0. */
function fountainPen(m: PaperModel) {
  m.tube([0.17, 0.13, 0.9], 20, C.blue, [0, 0.45, 0]);
  for (const [y, r] of [[0.2, 0.17], [0.82, 0.19], [0.92, 0.19]]) m.tube([r, r, 0.05], 20, C.sun, [0, y, 0]);
  m.tube([0.11, 0.14, 0.24], 20, C.case, [0, 1.06, 0]);
  m.tube([0.12, 0.12, 0.05], 20, C.sun, [0, 1.2, 0]);
  // The nib: a flat leaf of gold with a slit and a hole.
  const half: [number, number][] = [[0.09, 1.22], [0.16, 1.38], [0, 1.72]];
  for (const z of [-0.015, 0.015]) {
    for (const s of [-1, 1]) {
      m.triangles([[0, 1.22, z], [s * half[0][0], half[0][1], z], [s * half[1][0], half[1][1], z]], C.sun);
      m.triangles([[0, 1.22, z], [s * half[1][0], half[1][1], z], [0, half[2][1], z]], C.sun);
    }
  }
  slab(m, [0.015, 0.33, 0.045], C.ink, [0, 1.54, 0]);
  m.prism([0.04, 0.04, 0.046], 10, C.ink, [0, 1.38, 0], LYING);
  slab(m, [0.035, 0.55, 0.03], C.sun, [0.08, 0.55, 0.16]);
  m.ball([0.035, 0.035, 0.03], C.sun, [0.08, 0.3, 0.165], undefined, C.sun, 8);
}

/** The giant bottle of ink, with the pen in it. */
function inkBottle(m: PaperModel) {
  m.tube([0.4, 0.46, 0.36], 10, C.ink, [0, 0.65, 0]);
  m.tube([0.25, 0.4, 0.12], 10, C.tile, [0, 0.89, 0]);
  m.tube([0.2, 0.2, 0.08], 16, C.sun, [0, 0.98, 0]);
  slab(m, [0.38, 0.2, 0.02], C.paper, [0, 0.65, 0.43]);
  stroke(m, writing(0.34, 0.08, 3, 1).map(([x, y]) => [x, y + 0.65]), C.ink, 0.446, 0.012);
  m.group([0, 0.93, 0], [0, 0, -0.12], fountainPen);
}

function statue(m: PaperModel) {
  // The pen stands at the back: only near the wall may a thing be this high.
  m.tube([0.72, 0.75, 0.12], 28, C.ink, [0, 0.06, 0]);
  m.tube([0.6, 0.64, 0.3], 28, C.white, [0, 0.26, 0]);
  m.tube([0.66, 0.66, 0.07], 28, C.sun, [0, 0.44, 0]);
  m.group([0, 0, -0.31], [0, 0, 0], inkBottle);
  for (const [x, color] of [[-0.6, C.red], [0.6, C.leafDark]] as const) bottle(m, [x, 0.47, 0.22], color, 1.5);
}

/** A white cabinet with an ink blue door. */
function cabinet(m: PaperModel, w: number, h: number) {
  slab(m, [w - 0.1, 0.1, 0.44], C.ink, [0, 0.05, -0.04]);
  m.box([w, h - 0.14, 0.52], C.white, [0, h / 2 + 0.03, -0.02]);
  m.box([w + 0.12, 0.07, 0.62], C.ink, [0, h, 0.01]);
  slab(m, [w + 0.13, 0.022, 0.63], C.sun, [0, h - 0.04, 0.01]);
  const doors = Math.round(w / 0.75);
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / doors;
    slab(m, [w / doors - 0.12, h - 0.34, 0.02], C.sun, [x, h / 2 + 0.01, 0.245]);
    slab(m, [w / doors - 0.17, h - 0.39, 0.02], C.ink, [x, h / 2 + 0.01, 0.255]);
    slab(m, [0.035, 0.16, 0.03], C.sun, [x, h / 2 + 0.01, 0.275]);
  }
}

/** Large handwriting over a low table with a quill. */
function scripts(m: PaperModel) {
  m.group([0, 2.15, -0.3], [0, 0, 0], (g) => frame(g, 2.2, 1.5, 1));
  for (const s of [-1, 1]) m.group([s * 1.65, 2.15, -0.3], [0, 0, 0], (g) => frame(g, 0.8, 1.1, s + 4));
  cabinet(m, 3.4, 0.85);
  bottle(m, [-1.2, 0.89, 0.02], C.tile, 1.4);
  m.limb([-1.2, 1.12, 0.02], [-0.92, 1.5, 0], C.white, 0.018);
  m.ball([0.07, 0.25, 0.02], C.sky, [-0.96, 1.44, 0], [0, 0, -0.63], C.white, 10);
  slab(m, [0.7, 0.012, 0.42], C.paper, [0, 0.89, 0.05], [0, 0.1, 0]);
  pen(m, [0.15, 0.93, 0.15], C.case, 0.6);
  for (const x of [0.9, 1.25]) bottle(m, [x, 0.89, -0.02], x > 1 ? C.red : C.leafDark);
}

/** Bottles of ink in rows. */
function inkRacks(m: PaperModel) {
  cabinet(m, 4, 0.8);
  slab(m, [3.5, 1.65, 0.04], C.ink, [0, 1.75, -0.27]);
  for (const x of [-1.75, 0, 1.75]) slab(m, [0.08, 1.75, 0.3], C.sun, [x, 1.75, -0.15]);
  for (let row = 0; row < 3; row++) {
    const y = 1.05 + row * 0.5;
    slab(m, [3.6, 0.05, 0.3], C.white, [0, y, -0.15]);
    for (let i = 0; i < 10; i++) {
      bottle(m, [(i < 5 ? -1.5 : 0.25) + (i % 5) * 0.31, y + 0.025, -0.13], INKS[(i + row * 2) % 6], 1.1 + ((i + row) % 2) * 0.15);
    }
  }
  slab(m, [3.7, 0.08, 0.36], C.ink, [0, 2.65, -0.12]);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) bottle(m, [x, 0.84, 0.02], INKS[Math.round(x + 2)], 1.5);
}

/** Giant pencils as columns, at both sides of a cabinet. */
function pencils(m: PaperModel) {
  for (const [x, color, h] of [[-1.95, C.sun, 1.65], [-1.6, C.red, 1.35], [1.6, C.leaf, 1.35], [1.95, C.blue, 1.65]] as const) {
    m.tube([0.2, 0.22, 0.12], 12, C.ink, [x, 0.06, -0.08]);
    pencil(m, [x, 0.1, -0.08], h, color, 0.15);
  }
  cabinet(m, 2.4, 0.9);
  m.group([0, 1.55, -0.3], [0, 0, 0], (g) => frame(g, 1.8, 0.95, 7));
  for (let i = 0; i < 3; i++) {
    const x = -0.7 + i * 0.7;
    slab(m, [0.56, 0.06, 0.28], C.ink, [x, 0.96, 0.05]);
    pen(m, [x, 1.02, 0.05], [C.red, C.blue, C.leaf][i], 0.15);
  }
}

/** A long glass case with open boxes of pens. */
function showcase(m: PaperModel) {
  cabinet(m, 3.9, 0.75);
  for (let i = 0; i < 4; i++) {
    const x = -1.38 + i * 0.92;
    slab(m, [0.74, 0.07, 0.36], C.case, [x, 0.82, 0.03]);
    slab(m, [0.66, 0.02, 0.29], i % 2 ? C.rose : C.blueLight, [x, 0.86, 0.03]);
    slab(m, [0.74, 0.34, 0.04], C.case, [x, 1, -0.19], [-0.2, 0, 0]);
    pen(m, [x, 0.9, -0.01], INKS[i], 0.08);
    pen(m, [x, 0.9, 0.1], INKS[(i + 3) % 6], -0.05);
  }
  // A golden rail around the top, as the edge of the glass.
  for (const x of [-1.9, -0.92, 0, 0.92, 1.9]) slab(m, [0.025, 0.46, 0.025], C.sun, [x, 1.01, 0.27]);
  slab(m, [3.83, 0.025, 0.025], C.sun, [0, 1.25, 0.27]);
  for (const s of [-1, 1]) m.group([s * 0.95, 1.75, -0.3], [0, 0, 0], (g) => frame(g, 1.3, 0.75, s + 2));
}

/** What hangs on the north wall. */
function northArt(m: PaperModel) {
  for (const s of [-1, 1]) {
    // A giant pencil, flat at the wall.
    m.group([s * 6.5, 0, -0.01], [0, 0, 0], (g) => {
      slab(g, [0.5, 0.2, 0.18], C.ink, [0, 0.1, 0.09]);
      pencil(g, [0, 0.2, 0.12], 2.4, s < 0 ? C.sun : C.blue, 0.13);
    });
    m.group([s * 5.5, 1.9, 0], [0, 0, 0], (g) => frame(g, 1.25, 1.5, s + 3));
  }
  m.group([-3, 2.1, 0], [0, 0, 0], (g) => frame(g, 2, 0.95, 5));
  // Shelves of ink behind the keeper.
  for (const [y, shift] of [[1.45, 0], [2.05, 3]] as const) {
    slab(m, [2.6, 0.06, 0.24], C.ink, [3, y, 0.12]);
    slab(m, [2.6, 0.018, 0.25], C.sun, [3, y - 0.035, 0.125]);
    for (let i = 0; i < 8; i++) bottle(m, [1.9 + i * 0.31, y + 0.03, 0.12], INKS[(i + shift) % 6], 1 + (i % 3) * 0.14);
  }
}

export const butViet: RoomLook = {
  // Large pale stones.
  floor(m, w, d) {
    slab(m, [w, 0.1, d], C.metal, [0, -0.05, 0]);
    const colors = [C.glassLight, C.stoneCool, C.white, C.stoneCool];
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 8; j++) {
        m.group([-w / 2 + (i + 0.5) * (w / 10), 0.006, -d / 2 + (j + 0.5) * (d / 8)], FLAT, (g) =>
          sheet(g, w / 10 - 0.03, d / 8 - 0.03, colors[(i * 3 + j * 5) % 4], [0, 0, 0]),
        );
      }
    }
  },
  wall(m, long, _side: Side, color) {
    sheet(m, long, ROOM_HIGH - 1.1, color, [0, (ROOM_HIGH + 1.1) / 2, 0]);
    sheet(m, long, 1.1, C.ink, [0, 0.55, 0]);
    sheet(m, long, 0.4, C.white, [0, 3.1, 0.008]);
    for (const y of [1.14, 2.88]) slab(m, [long, 0.045, 0.04], C.sun, [0, y, 0.01]);
    const count = Math.round(long / 1.4);
    for (let i = 0; i < count; i++) {
      const x = -long / 2 + ((i + 0.5) * long) / count;
      const wide = long / count - 0.3;
      sheet(m, wide, 0.7, C.sun, [x, 0.58, 0.008]);
      sheet(m, wide - 0.05, 0.65, C.ink, [x, 0.58, 0.016]);
      sheet(m, 0.05, 1.7, C.white, [x + long / count / 2, 2.02, 0.008]);
    }
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    slab(m, [width - 0.1, up - 0.04, 0.06], C.ink, [0, up / 2, -0.2]);
    for (const s of [-1, 1]) {
      m.box([0.1, up, depth], C.white, [s * (width / 2 - 0.05), up / 2, 0]);
      slab(m, [0.025, up - 0.1, 0.012], C.sun, [s * (width / 2 - 0.05), up / 2, depth / 2 + 0.004]);
    }
    slab(m, [width + 0.1, 0.09, depth + 0.08], C.white, [0, up + 0.03, 0]);
    slab(m, [width + 0.11, 0.025, depth + 0.09], C.sun, [0, up + 0.085, 0]);
    for (const y of [low, high]) {
      slab(m, [width - 0.1, 0.07, depth], C.white, [0, y - 0.035, 0]);
      slab(m, [width - 0.2, 0.022, 0.012], C.sun, [0, y - 0.035, depth / 2 + 0.004]);
    }
    slab(m, [width - 0.1, low - 0.07, depth - 0.08], C.white, [0, (low - 0.07) / 2, -0.02]);
    for (let i = 0; i < 4; i++) {
      const x = -1.59 + i * 1.06;
      slab(m, [0.9, low - 0.24, 0.02], C.blueLight, [x, (low - 0.07) / 2, 0.2]);
      slab(m, [0.22, 0.035, 0.03], C.sun, [x, low / 2, 0.22]);
    }
  },
  // A display case: its steps have velvet tops.
  table(m) {
    const { width, depth, low, high } = TABLE;
    const half = depth / 2;
    for (const [y, z, edge] of [[low, half / 2, half], [high, -half / 2, 0]]) {
      slab(m, [width, 0.05, half], C.white, [0, y - 0.045, z]);
      slab(m, [width - 0.08, 0.02, half - 0.07], C.ink, [0, y - 0.01, z]);
      slab(m, [width + 0.02, 0.025, 0.02], C.sun, [0, y - 0.03, edge]);
    }
    slab(m, [width - 0.16, low - 0.2, half - 0.08], C.white, [0, low / 2 + 0.03, half / 2 - 0.04]);
    slab(m, [width - 0.16, high - 0.2, half - 0.08], C.white, [0, high / 2 + 0.03, -half / 2 + 0.04]);
    for (let i = 0; i < 4; i++) slab(m, [0.86, 0.26, 0.02], C.ink, [-1.53 + i * 1.02, low / 2, half - 0.07]);
    for (const x of [-2.1, 2.1]) for (const z of [-0.44, 0.44]) m.tube([0.05, 0.035, 0.14], 8, C.sun, [x, 0.07, z]);
  },
  counter(m) {
    m.box([1.52, 0.84, 0.72], C.ink, [0, 0.42, 0]);
    m.box([1.6, 0.08, 0.8], C.white, [0, 0.87, 0]);
    for (const y of [0.08, 0.76]) slab(m, [1.54, 0.03, 0.74], C.sun, [0, y, 0]);
    stroke(m, writing(1.2, 0.2, 4, 2).map(([x, y]) => [x, y + 0.42]), C.sun, 0.366, 0.025);
    bottle(m, [-0.6, 0.91, 0.05], C.tile, 1.3);
    m.limb([-0.6, 1.1, 0.05], [-0.72, 1.45, 0.02], C.white, 0.015);
    m.ball([0.06, 0.2, 0.018], C.sky, [-0.71, 1.42, 0.02], [0, 0, 0.33], C.white, 10);
    slab(m, [0.5, 0.03, 0.28], C.case, [0.4, 0.925, 0.1]);
    for (const [z, color] of [[0.05, C.red], [0.16, C.blue]] as const) pen(m, [0.4, 0.97, z], color);
  },
  spare(m, _index, { center }) {
    const north = center.z < 0;
    if (center.x < 0) (north ? scripts : pencils)(m);
    else (north ? inkRacks : showcase)(m);
  },
  decor(m, room) {
    const at = ROOM_PLANS["but-viet"].things.statue;
    m.group([(at.minX + at.maxX) / 2, 0, (at.minZ + at.maxZ) / 2], [0, 0, 0], statue);
    // The long carpet of the aisle.
    for (const [w, long, y, color] of [[1.7, 10.2, 0.018, C.sun], [1.56, 10.06, 0.026, C.ink], [1.14, 9.64, 0.033, C.sun], [1.06, 9.56, 0.04, C.tileDark]] as const) {
      slab(m, [w, 0.006, long], color, [0, y - 0.003, -0.4]);
    }
    for (let i = 0; i < 6; i++) slab(m, [0.34, 0.004, 0.34], C.sun, [0, 0.042, -4.4 + i * 1.6], [0, Math.PI / 4, 0]);
    m.group([0, 0, -5.98], [0, 0, 0], northArt);
    for (const s of [-1, 1]) {
      // The far ends of the side walls.
      m.group([s * 6.98, 1.9, -5.05], [0, -s * Math.PI / 2, 0], (g) => frame(g, 1.1, 1.2, s + 8));
      // A gold ring lamp at the front corners.
      m.group([s * 6.95, 2.2, 5.5], [0, -s * Math.PI / 2, 0], (g) => {
        g.shape(new TorusGeometry(0.22, 0.025, 6, 20), C.sun);
        g.ball([0.13, 0.13, 0.05], C.glow, [0, 0, 0]);
      });
    }
    if (room.next) return;
    m.group([0, 1.7, -5.98], [0, 0, 0], (g) => frame(g, 1.3, 1.4, 9));
  },
};
