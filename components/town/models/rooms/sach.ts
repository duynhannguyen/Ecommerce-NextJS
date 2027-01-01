// The bookshop: a warm old library, with dark wood and a place to read.
import { BufferGeometry, Float32BufferAttribute, TorusGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { BOOKS } from "../parts";
import { pot } from "../plants";
import { plainTable, rug, ROOM_HIGH, sheet, type RoomLook } from "./kit";

const LYING: Vec3 = [Math.PI / 2, 0, 0];

/** A flat piece of the floor, from four corners. It only shows its top. */
function flat(m: PaperModel, points: [number, number][], y: number, color: string) {
  const [a, b, c, d] = points.map(([x, z]) => [x, y, z]);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([a, c, b, a, d, c].flat(), 3));
  g.setAttribute("normal", new Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  m.shape(g, color);
}

const ring = (m: PaperModel, r: number, t: number, color: string, at: Vec3, turn?: Vec3) =>
  m.group(at, turn ?? [0, 0, 0], (g) => g.shape(new TorusGeometry(r, t, 6, 28), color));

/** A row of spines on a board, some of them tired and leaning. */
function row(m: PaperModel, from: number, to: number, y: number, z: number, seed: number) {
  for (let x = from, i = seed; x < to - 0.16; i++) {
    const wide = 0.09 + ((i * 7) % 4) * 0.022;
    const high = 0.34 + ((i * 5) % 5) * 0.028;
    const lean = i % 11 === 7 ? 0.22 : 0;
    x += lean * 0.2;
    const at = x + wide / 2;
    m.box([wide - 0.01, high, 0.26], BOOKS[(i * 3) % BOOKS.length], [at, y + high / 2, z], [0, 0, lean], 0);
    if (!lean) sheet(m, wide - 0.01, 0.03, C.butter, [at, y + high * 0.75, z + 0.132]);
    x += wide + lean * 0.1;
  }
}

/** Books that lie on each other. */
const stack = (m: PaperModel, [x, y, z]: Vec3, count: number, seed = 0) => {
  for (let i = 0; i < count; i++) {
    const turn = (((i + seed) * 5) % 7) * 0.07 - 0.2;
    const color = BOOKS[(i * 3 + seed) % BOOKS.length];
    m.group([x, y + 0.045 + i * 0.09, z], [0, turn, 0], (g) =>
      g.box([0.4, 0.085, 0.28], color, [0, 0, 0], undefined, 0.012)
        .box([0.38, 0.05, 0.01], C.page, [0.012, 0, 0.14], undefined, 0),
    );
  }
};

/** A framed picture of hills. It hangs with its back at z = 0. */
function picture(m: PaperModel, w: number, h: number, sky: string) {
  m.box([w, h, 0.05], C.timber, [0, 0, 0.025]);
  sheet(m, w - 0.12, h - 0.12, C.sun, [0, 0, 0.056]);
  sheet(m, w - 0.16, h - 0.16, sky, [0, 0, 0.063]);
  sheet(m, w - 0.16, (h - 0.16) * 0.3, C.leafDark, [0, -(h - 0.16) * 0.35, 0.07]);
  m.ball([h * 0.08, h * 0.08, 0.008], C.butter, [w * 0.18, h * 0.15, 0.068], undefined, C.butter, 10);
  m.ball([w * 0.24, h * 0.16, 0.008], C.leaf, [-w * 0.12, -h * 0.17, 0.073], undefined, C.leaf, 12);
}

/** A bookcase full of books, against a wall at z = -0.3. */
function bookcase(m: PaperModel, width: number, high: number, seed: number) {
  const half = width / 2;
  m.box([width, high, 0.04], C.timberDark, [0, high / 2, -0.27], undefined, 0);
  for (const x of [-half, 0, half]) m.box([0.09, high, 0.46], C.timber, [x, high / 2, -0.06], undefined, 0);
  m.box([width + 0.14, 0.1, 0.52], C.timberDark, [0, high + 0.05, -0.03]);
  m.box([width + 0.04, 0.06, 0.49], C.trunk, [0, high - 0.03, -0.045], undefined, 0);
  const rows = Math.floor((high - 0.2) / 0.52);
  const step = (high - 0.16) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.16 + i * step;
    m.box([width, 0.06, 0.46], C.timber, [0, y - 0.03, -0.06], undefined, 0);
    row(m, -half + 0.07, -0.07, y, -0.04, seed + i * 13);
    row(m, 0.07, half - 0.07, y, -0.04, seed + i * 7 + 3);
  }
  m.box([width, 0.1, 0.46], C.timberDark, [0, 0.05, -0.06], undefined, 0);
}

function ladder(m: PaperModel, x: number) {
  for (const s of [-1, 1]) {
    m.limb([x + s * 0.26, 0.04, 0.55], [x + s * 0.22, 2.35, 0.24], C.wood, 0.04);
  }
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    m.box([0.48, 0.05, 0.11], C.plank, [x, 0.04 + t * 2.31, 0.55 - t * 0.31], undefined, 0);
  }
}

function fireplace(m: PaperModel) {
  m.box([2.1, 1.35, 0.3], C.clay, [0, 0.675, -0.15]);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) {
      const at = -1.01 + x * 0.37 + (y % 2) * 0.17;
      if (Math.abs(at) < 0.65 && y < 4) continue;
      m.box([0.33, 0.17, 0.03], (x + y) % 3 ? C.clayDark : C.red, [at, 0.14 + y * 0.215, 0.005], undefined, 0);
    }
  }
  m.box([1.1, 0.86, 0.03], C.eye, [0, 0.47, 0.012]);
  for (const s of [-1, 1]) m.limb([s * 0.35, 0.14, 0.12], [-s * 0.2, 0.2, 0.2], C.timber, 0.07);
  for (const [x, h, w, color] of [[-0.2, 0.34, 0.12, C.orange], [0.04, 0.52, 0.17, C.orange], [0.24, 0.3, 0.11, C.red], [0.02, 0.28, 0.1, C.sun]] as const) {
    m.cone([w, h], 10, color, [x, 0.22 + h / 2, color === C.sun ? 0.26 : 0.12]);
  }
  m.box([2.4, 0.1, 0.62], C.stoneDark, [0, 0.05, 0.25]);
  m.box([2.4, 0.13, 0.5], C.timber, [0, 1.41, -0.05]);
  m.box([1.5, 1.6, 0.14], C.clayDark, [0, 2.27, -0.23]);
  stack(m, [-0.75, 1.48, -0.02], 3, 2);
  row(m, 0.35, 1.05, 1.48, -0.08, 5);
  for (const x of [-0.32, 0.18]) {
    m.tube([0.04, 0.05, 0.22], 8, C.paper, [x, 1.59, 0]);
    m.ball([0.025, 0.05, 0.025], C.sun, [x, 1.75, 0]);
  }
  m.group([0, 2.35, -0.16], [0, 0, 0], (g) => picture(g, 1.15, 0.85, C.sky));
}

function clock(m: PaperModel) {
  m.box([0.62, 0.18, 0.42], C.timberDark, [0, 0.09, -0.05]);
  m.box([0.46, 1.4, 0.32], C.timber, [0, 0.85, -0.08]);
  m.box([0.24, 0.72, 0.02], C.timberDark, [0, 0.9, 0.09]);
  m.limb([0, 1.18, 0.11], [0, 0.72, 0.11], C.sun, 0.012);
  m.ball([0.08, 0.08, 0.02], C.sun, [0, 0.7, 0.11]);
  m.box([0.6, 0.6, 0.4], C.timber, [0, 1.84, -0.06]);
  m.tube([0.23, 0.23, 0.04], 24, C.sun, [0, 1.84, 0.15], LYING);
  m.tube([0.19, 0.19, 0.04], 24, C.paper, [0, 1.84, 0.165], LYING);
  m.limb([0, 1.84, 0.195], [0, 1.98, 0.195], C.ink, 0.012);
  m.limb([0, 1.84, 0.195], [0.1, 1.8, 0.195], C.ink, 0.014);
  m.box([0.72, 0.08, 0.46], C.timberDark, [0, 2.17, -0.05]);
}

function windowSeat(m: PaperModel) {
  m.box([2.3, 1.2, 0.05], C.timber, [0, 1.42, -0.26]);
  m.box([2.14, 1.06, 0.02], C.glass, [0, 1.42, -0.23]);
  for (const x of [-0.53, 0, 0.53]) m.box([0.07, 1.06, 0.04], C.timber, [x, 1.42, -0.21]);
  m.box([2.14, 0.06, 0.04], C.timber, [0, 1.5, -0.21]);
  m.limb([-1.5, 2.1, -0.18], [1.5, 2.1, -0.18], C.sun, 0.025);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) m.limb([s * (1.12 + i * 0.13), 2.05, -0.17], [s * (1.2 + i * 0.16), 0.75, -0.14], i === 1 ? C.red : C.redDark, 0.08, 0.1);
    m.ball([0.28, 0.05, 0.13], C.sun, [s * 1.3, 1.2, -0.12], undefined, C.sun, 10);
  }
  m.box([2.9, 0.44, 0.75], C.timber, [0, 0.22, 0.2]);
  for (const x of [-0.95, 0, 0.95]) {
    m.box([0.8, 0.28, 0.03], C.trunk, [x, 0.23, 0.585]);
    m.ball([0.035, 0.035, 0.03], C.sun, [x, 0.25, 0.61]);
  }
  m.box([2.84, 0.16, 0.72], C.treeDeep, [0, 0.52, 0.2], undefined, 0.07);
  [C.sun, C.rose, C.paper, C.blueLight].forEach((color, i) =>
    m.ball([0.24, 0.22, 0.1], color, [i < 2 ? -1.2 + i * 0.38 : 0.45 + i * 0.27, 0.8, -0.06 + (i % 2) * 0.07], [-0.15, 0, i % 2 ? 0.25 : -0.2], color, 12),
  );
  stack(m, [-0.15, 0.6, 0.25], 2, 4);
  for (const s of [-1, 1]) {
    stack(m, [s * 1.82, 0, 0.14], s > 0 ? 6 : 4, s + 3);
  }
}

/** A soft chair that looks to +z. */
function armchair(m: PaperModel, body: string, cushion: string) {
  for (const x of [-0.3, 0.3]) for (const z of [-0.27, 0.27]) m.tube([0.045, 0.03, 0.14], 8, C.timberDark, [x, 0.07, z]);
  m.box([0.8, 0.24, 0.72], body, [0, 0.26, 0], undefined, 0.09);
  m.box([0.52, 0.14, 0.58], cushion, [0, 0.43, 0.05], undefined, 0.07);
  m.box([0.72, 0.7, 0.2], body, [0, 0.72, -0.27], [-0.1, 0, 0], 0.1);
  m.ball([0.38, 0.13, 0.12], body, [0, 1.05, -0.31], undefined, body, 14);
  for (const s of [-1, 1]) {
    m.box([0.16, 0.34, 0.68], body, [s * 0.34, 0.45, 0.01], undefined, 0.07);
    m.limb([s * 0.35, 0.64, -0.26], [s * 0.35, 0.64, 0.3], body, 0.105);
  }
  m.ball([0.17, 0.15, 0.07], C.sun, [0.07, 0.65, -0.13], [-0.2, 0, 0.2], C.sun, 12);
}

function readingPlace(m: PaperModel) {
  for (const s of [-1, 1]) {
    m.group([s * 0.88, 0, -0.04], [0, -s * 0.85, 0], (g) =>
      armchair(g, s < 0 ? C.redDark : C.treeDeep, s < 0 ? C.red : C.leafDark),
    );
  }
  m.tube([0.2, 0.24, 0.05], 20, C.timberDark, [0, 0.03, 0.22]);
  m.tube([0.05, 0.07, 0.5], 10, C.timber, [0, 0.28, 0.22]);
  m.tube([0.38, 0.38, 0.06], 28, C.wood, [0, 0.55, 0.22]);
  // A cup of tea and an open book.
  m.tube([0.1, 0.08, 0.012], 18, C.white, [0.18, 0.59, 0.32]);
  m.tube([0.065, 0.045, 0.09], 16, C.blueLight, [0.18, 0.64, 0.32]);
  m.tube([0.05, 0.05, 0.005], 14, C.clayDark, [0.18, 0.69, 0.32]);
  for (const s of [-1, 1]) {
    m.group([-0.11, 0.6, 0.18], [0, 0.25, 0], (g) => {
      g.box([0.2, 0.025, 0.26], C.blue, [s * 0.1, 0, 0], [0, 0, s * 0.12], 0.006);
      g.box([0.18, 0.03, 0.23], C.paper, [s * 0.095, 0.022, 0], [0, 0, s * 0.14], 0.01);
      for (let i = 0; i < 4; i++) g.box([0.13, 0.004, 0.012], C.stoneDark, [s * 0.095, 0.04 + 0.013, -0.07 + i * 0.045], [0, 0, s * 0.14], 0);
    });
  }
}

function globe(m: PaperModel) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    m.limb([Math.sin(a) * 0.34, 0.04, Math.cos(a) * 0.34], [0, 0.42, 0], C.timber, 0.045);
  }
  m.tube([0.06, 0.08, 0.34], 12, C.timber, [0, 0.5, 0]);
  m.tube([0.14, 0.17, 0.06], 20, C.timberDark, [0, 0.68, 0]);
  m.ball([0.33, 0.33, 0.33], C.tile, [0, 1.08, 0], undefined, C.tileDark, 18);
  for (const [a, b, r] of [[0, 0.5, 0.15], [0.5, 0.1, 0.11], [1.9, -0.3, 0.14], [3.1, 0.35, 0.13], [4.2, -0.1, 0.12], [5.3, 0.5, 0.1], [0.2, -0.6, 0.09]]) {
    m.group([0, 1.08, 0], [0, a, 0], (g) =>
      g.group([0, 0, 0], [-b, 0, 0], (h) => h.ball([r, r * 0.8, 0.04], C.leaf, [0, 0, 0.305], undefined, C.leaf, 10)),
    );
  }
  ring(m, 0.38, 0.018, C.sun, [0, 1.08, 0], [0, 0.3, 0.35]);
  m.ball([0.04, 0.04, 0.04], C.sun, [-0.13, 1.44, 0.04]);
}

/** A rug with borders and diamonds, in the aisle. */
function carpet(m: PaperModel, x: number, z: number, w: number, d: number) {
  const box = (bw: number, bd: number, y: number, color: string) =>
    flat(m, [[x - bw / 2, z - bd / 2], [x + bw / 2, z - bd / 2], [x + bw / 2, z + bd / 2], [x - bw / 2, z + bd / 2]], y, color);
  box(w, d, 0.014, C.redDark);
  box(w - 0.16, d - 0.16, 0.021, C.sun);
  box(w - 0.24, d - 0.24, 0.028, C.treeDeep);
  box(w - 0.6, d - 0.6, 0.035, C.red);
  const diamond = (at: number, r: number, y: number, color: string) =>
    flat(m, [[x, at - r * 1.3], [x + r, at], [x, at + r * 1.3], [x - r, at]], y, color);
  for (const s of [-1, 0, 1]) {
    diamond(z + s * d * 0.28, w * 0.26, 0.04, C.butter);
    diamond(z + s * d * 0.28, w * 0.13, 0.044, C.tileDark);
  }
  for (let i = 0; i < w / 0.14 - 1; i++) {
    for (const s of [-1, 1]) m.box([0.05, 0.012, 0.16], C.paper, [x - w / 2 + 0.11 + i * 0.14, 0.008, z + s * (d / 2 + 0.07)], undefined, 0);
  }
}

function sconce(m: PaperModel) {
  m.box([0.14, 0.3, 0.04], C.timberDark, [0, 0, 0.02]);
  m.limb([0, -0.05, 0.03], [0, 0, 0.17], C.sun, 0.022);
  m.cone([0.14, 0.18], 14, C.treeDeep, [0, 0.16, 0.17]);
  m.ball([0.06, 0.07, 0.06], C.glow, [0, 0.06, 0.17]);
}

export const sach: RoomLook = {
  // Boards in a zigzag.
  floor(m, w, d) {
    m.box([w, 0.1, d], C.timberDark, [0, -0.05, 0], undefined, 0);
    const long = 0.62;
    const colors = [C.trunk, C.capybaraFur, C.trunk, C.bearFur, C.capybaraNose];
    const clamp = (z: number) => Math.max(-d / 2, Math.min(d / 2, z));
    const wide = w / 12;
    for (let col = 0; col < 12; col++) {
      const x = -w / 2 + col * wide;
      const lean = col % 2 ? -0.55 : 0.55;
      for (let i = -2, z = -d / 2 - 0.6; z < d / 2 + 0.4; i++, z += long) {
        const [a, b] = [z, z + lean];
        flat(m, [[x + 0.012, clamp(a)], [x + wide - 0.012, clamp(b)], [x + wide - 0.012, clamp(b + long - 0.025)], [x + 0.012, clamp(a + long - 0.025)]], 0.006, colors[(col * 3 + i * i + 7) % colors.length]);
      }
    }
  },
  wall(m, long, _side, color) {
    sheet(m, long, ROOM_HIGH - 1.15, color, [0, (ROOM_HIGH + 1.15) / 2, 0]);
    sheet(m, long, 1.15, C.treeDeep, [0, 0.575, 0]);
    const count = Math.round(long / 1.2);
    for (let i = 0; i < count; i++) {
      const x = -long / 2 + ((i + 0.5) * long) / count;
      sheet(m, long / count - 0.28, 0.64, C.leafDark, [x, 0.6, 0.016]);
    }
    sheet(m, long, 0.18, C.timberDark, [0, 0.09, 0.03]);
    m.box([long, 0.09, 0.06], C.timber, [0, 1.17, 0.02], undefined, 0);
    sheet(m, long, 0.12, C.timber, [0, 3.34, 0.012]);
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    m.box([width - 0.1, up - 0.04, 0.06], C.treeDeep, [0, up / 2, -0.2], undefined, 0);
    for (const s of [-1, 1]) m.box([0.1, up, depth], C.timber, [s * (width / 2 - 0.05), up / 2, 0]);
    m.box([width + 0.1, 0.09, depth + 0.08], C.timberDark, [0, up + 0.03, 0], undefined, 0);
    for (const y of [low, high]) m.box([width - 0.1, 0.07, depth], C.timber, [0, y - 0.035, 0], undefined, 0);
    m.box([width - 0.1, low - 0.07, depth - 0.08], C.timber, [0, (low - 0.07) / 2, -0.02], undefined, 0);
    m.box([width - 0.1, 0.16, 0.06], C.timber, [0, up - 0.08, 0.24], undefined, 0);
    m.box([width + 0.04, 0.035, 0.05], C.sun, [0, up - 0.005, 0.29], undefined, 0);
    for (let i = 0; i < 9; i++) m.box([0.09, 0.06, 0.02], C.trunk, [-1.8 + i * 0.45, up - 0.09, 0.275], undefined, 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.59 + i * 1.06;
      m.box([0.9, low - 0.26, 0.03], C.trunk, [x, low / 2 - 0.02, 0.2], undefined, 0);
      m.box([0.72, low - 0.44, 0.02], C.timber, [x, low / 2 - 0.02, 0.22], undefined, 0);
      m.box([0.06, 0.06, 0.03], C.sun, [x, low / 2 - 0.02, 0.24], undefined, 0);
    }
    for (const y of [low, high]) m.box([width - 0.1, 0.025, 0.02], C.sun, [0, y - 0.035, 0.255], undefined, 0);
  },
  table(m) {
    plainTable(m, C.trunk, C.timber);
    m.box([TABLE.width - 0.1, 0.03, 0.03], C.sun, [0, TABLE.low - 0.1, TABLE.depth / 2]);
  },
  counter(m) {
    m.box([1.5, 0.84, 0.7], C.timber, [0, 0.42, 0]);
    m.box([1.6, 0.08, 0.8], C.trunk, [0, 0.87, 0]);
    for (const x of [-0.36, 0.36]) {
      m.box([0.6, 0.6, 0.02], C.treeDeep, [x, 0.44, 0.36]);
      m.box([0.44, 0.44, 0.012], C.leafDark, [x, 0.44, 0.373]);
      // Drawers at the side of the keeper.
      for (const y of [0.28, 0.62]) {
        m.box([0.62, 0.26, 0.02], C.trunk, [x, y, -0.36]);
        m.ball([0.04, 0.03, 0.03], C.sun, [x, y, -0.385]);
      }
    }
    stack(m, [0.52, 0.91, 0.08], 3, 1);
    m.tube([0.1, 0.11, 0.03], 16, C.sun, [-0.55, 0.93, 0.1]);
    m.limb([-0.55, 0.93, 0.1], [-0.55, 1.18, 0.1], C.sun, 0.018);
    m.group([-0.55, 1.2, 0.1], [0, 0, Math.PI / 2], (g) => g.tube([0.09, 0.09, 0.32], 16, C.treeDeep, [0, 0, 0]));
    for (const s of [-1, 1]) m.box([0.2, 0.02, 0.26], C.paper, [-0.08 + s * 0.1, 0.93, 0.18], [0, 0, s * 0.08], 0.005);
  },
  spare(m, _index, { center }) {
    if (center.z < 0 && center.x < 0) {
      fireplace(m);
      for (const s of [-1, 1]) {
        m.group([s * 1.68, 0, 0], [0, 0, 0], (g) => bookcase(g, 0.9, 2.5, s * 5 + 20));
      }
    } else if (center.z < 0) {
      bookcase(m, 4.2, 2.65, 2);
      ladder(m, -1.05);
      stack(m, [1.5, 0, 0.4], 4, 2);
    } else if (center.x < 0) {
      windowSeat(m);
    } else {
      m.group([-0.85, 0, 0], [0, 0, 0], (g) => bookcase(g, 2.3, 1.2, 41));
      m.group([-1.35, 1.8, -0.29], [0, 0, 0], (g) => picture(g, 0.7, 0.58, C.sky));
      m.group([-0.4, 1.72, -0.29], [0, 0, 0], (g) => picture(g, 0.56, 0.74, C.butter));
      pot(m, [-1.6, 1.3, -0.04], 0.65, C.rose);
      stack(m, [-0.35, 1.3, 0], 3, 6);
      m.group([0.85, 0, 0], [0, 0, 0], clock);
      stack(m, [1.55, 0, 0.1], 5, 1);
      stack(m, [1.95, 0, 0.25], 3, 5);
    }
  },
  decor(m, room) {
    const { reading, globe: at } = ROOM_PLANS.sach.things;
    const [rx, rz] = [(reading.minX + reading.maxX) / 2, (reading.minZ + reading.maxZ) / 2];
    const [gx, gz] = [(at.minX + at.maxX) / 2, (at.minZ + at.maxZ) / 2];
    rug(m, rx, rz, [[1.75, C.sun], [1.64, C.redDark], [1.25, C.butter], [1.14, C.red]]);
    rug(m, gx, gz, [[0.85, C.sun], [0.76, C.tileDark]]);
    carpet(m, 0, 0.6, 2, 5.4);
    m.group([rx, 0, rz], [0, 0, 0], readingPlace);
    m.group([gx, 0, gz], [0, 0, 0], globe);
    for (const s of [-1, 1]) {
      // The corners of the north wall, and of the side walls.
      m.group([s * 6.1, 1.95, -5.98], [0, 0, 0], (g) => picture(g, 0.95, 1.2, s < 0 ? C.butter : C.sky));
      m.group([s * 6.15, 2.95, -5.98], [0, 0, 0], sconce);
      m.group([s * 6.98, 1.9, -5], [0, -s * Math.PI / 2, 0], (g) => picture(g, 0.9, 0.75, s < 0 ? C.sky : C.pink));
      m.group([s * 6.98, 2, 5.5], [0, -s * Math.PI / 2, 0], sconce);
      // Small round frames above the north shelves.
      for (const [x, color] of [[2.3, C.rose], [3.4, C.blueLight], [4.5, C.leaf]] as const) {
        m.group([s * x, 3.04, -5.98], [0, 0, 0], (g) => {
          g.prism([0.19, 0.19, 0.03], 12, C.sun, [0, 0, 0.015], LYING);
          g.prism([0.14, 0.14, 0.02], 12, C.paper, [0, 0, 0.035], LYING);
          g.prism([0.07, 0.07, 0.015], 8, color, [0, -0.02, 0.05], LYING);
        });
      }
    }
    if (room.next) return;
    m.group([0, 1.75, -5.98], [0, 0, 0], (g) => {
      g.tube([0.62, 0.62, 0.05], 32, C.timber, [0, 0, 0.025], LYING);
      g.tube([0.52, 0.52, 0.02], 32, C.sky, [0, 0, 0.055], LYING);
      g.ball([0.3, 0.16, 0.01], C.leaf, [-0.16, -0.32, 0.07]);
      g.ball([0.09, 0.09, 0.01], C.sun, [0.18, 0.18, 0.07]);
      g.box([0.06, 1.04, 0.03], C.timber, [0, 0, 0.08]);
      g.box([1.04, 0.06, 0.03], C.timber, [0, 0, 0.08]);
    });
  },
};
