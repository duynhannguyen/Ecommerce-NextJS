// The school supplies shop: a bright classroom. The keeper is the teacher.
import { TorusGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { SHELF, TABLE } from "@/lib/town/shelves";
import type { PaperModel, Vec3 } from "../paper-model";
import { book, BOOKS, pencil } from "../parts";
import { FLAT, ROOM_HIGH, sheet, type RoomLook } from "./kit";

const LYING: Vec3 = [Math.PI / 2, 0, 0];
const BRIGHT = [C.red, C.sun, C.tile, C.leaf, C.orange, C.rose];

const slab = (m: PaperModel, size: Vec3, color: string, at: Vec3, turn?: Vec3) =>
  m.box(size, color, at, turn, 0);
const dot = (m: PaperModel, r: number, color: string, at: Vec3, sides = 16) =>
  m.prism([r, r, 0.012], sides, color, at, LYING);
/** A flat line on a wall. */
const line = (m: PaperModel, [a, b]: [number, number], [x, y]: [number, number], z: number, color: string, wide = 0.028) =>
  slab(m, [Math.hypot(x - a, y - b) + wide, wide, 0.008], color, [(a + x) / 2, (b + y) / 2, z], [0, 0, Math.atan2(y - b, x - a)]);

/** A circle, a square or a triangle. */
function shapeOf(m: PaperModel, kind: number, [x, y, z]: Vec3, r: number, color: string) {
  if (kind === 0) dot(m, r, color, [x, y, z]);
  else if (kind === 1) slab(m, [r * 1.7, r * 1.7, 0.012], color, [x, y, z]);
  else m.triangles([[x - r, y - r * 0.8, z], [x + r, y - r * 0.8, z], [x, y + r, z]], color);
}

function star(m: PaperModel, x: number, y: number, z: number, r: number, color: string) {
  for (let i = 0; i < 5; i++) {
    const at = (k: number, out: number): Vec3 => [x + Math.sin((k * Math.PI) / 5) * out, y + Math.cos((k * Math.PI) / 5) * out, z];
    m.triangles([[x, y, z], at(i * 2 - 1, r * 0.45), at(i * 2, r), [x, y, z], at(i * 2, r), at(i * 2 + 1, r * 0.45)], color);
  }
}

/** The large board, with sums, a sun and a star. Its back is at z = 0. */
function chalkboard(m: PaperModel) {
  slab(m, [3.6, 1.65, 0.05], C.wood, [0, 0, 0.025]);
  sheet(m, 3.42, 1.47, C.treeDeep, [0, 0, 0.057]);
  const z = 0.066;
  // 1 + 2 = 3, as tally strokes.
  for (const [row, a, b] of [[0.42, 1, 2], [0.04, 3, 1], [-0.34, 2, 2]]) {
    let x = -1.5;
    const tallies = (count: number) => {
      for (let i = 0; i < count; i++, x += 0.07) line(m, [x, row - 0.1], [x + 0.02, row + 0.1], z, C.white);
      x += 0.08;
    };
    tallies(a);
    line(m, [x, row], [x + 0.14, row], z, C.butter);
    line(m, [x + 0.07, row - 0.07], [x + 0.07, row + 0.07], z + 0.002, C.butter);
    x += 0.28;
    tallies(b);
    for (const dy of [-0.035, 0.035]) line(m, [x, row + dy], [x + 0.13, row + dy], z, C.butter);
    x += 0.26;
    tallies(a + b);
  }
  m.group([1.2, 0.32, z], [0, 0, 0], (g) => {
    g.shape(new TorusGeometry(0.17, 0.014, 4, 24), C.sun);
    for (let i = 0; i < 8; i++) {
      const [s, c] = [Math.sin(i * 0.785), Math.cos(i * 0.785)];
      line(g, [s * 0.23, c * 0.23], [s * 0.34, c * 0.34], 0, C.sun);
    }
  });
  star(m, 0.45, -0.3, z, 0.2, C.pink);
  // A house.
  for (const [a, b] of [[[1, -0.55], [1, -0.25]], [[1, -0.25], [1.22, -0.05]], [[1.22, -0.05], [1.44, -0.25]], [[1.44, -0.25], [1.44, -0.55]], [[1, -0.55], [1.44, -0.55]]] as [number, number][][]) {
    line(m, a, b, z, C.sky);
  }
  slab(m, [3.4, 0.05, 0.14], C.wood, [0, -0.85, 0.09]);
  for (const [x, color] of [[-0.9, C.white], [-0.7, C.pink], [-0.5, C.sun]] as const) slab(m, [0.13, 0.04, 0.04], color, [x, -0.805, 0.1]);
  slab(m, [0.26, 0.08, 0.09], C.tile, [1.1, -0.785, 0.1]);
}

/** Cards with a simple shape, in a row. */
function alphabet(m: PaperModel, from: number, to: number) {
  const count = Math.floor((to - from) / 0.34);
  for (let i = 0; i < count; i++) {
    const x = from + ((i + 0.5) * (to - from)) / count;
    slab(m, [0.28, 0.3, 0.02], i % 2 ? C.paper : C.white, [x, 0, 0.012]);
    shapeOf(m, i % 3, [x, 0, 0.03], 0.085, BRIGHT[i % 6]);
  }
}

function clock(m: PaperModel) {
  dot(m, 0.36, C.tile, [0, 0, 0.006], 28);
  dot(m, 0.3, C.white, [0, 0, 0.018], 28);
  for (let i = 0; i < 12; i++) dot(m, 0.018, C.ink, [Math.sin(i * 0.524) * 0.23, Math.cos(i * 0.524) * 0.23, 0.028], 6);
  line(m, [0, 0], [0, 0.18], 0.032, C.ink, 0.028);
  line(m, [0, 0], [0.12, 0.07], 0.036, C.red, 0.035);
}

/** A backpack that stands, with its front to +z. */
function backpack(m: PaperModel, [x, y, z]: Vec3, color: string, pocket: string) {
  m.box([0.34, 0.38, 0.2], color, [x, y + 0.19, z], undefined, 0.08);
  m.box([0.24, 0.16, 0.06], pocket, [x, y + 0.12, z + 0.11], undefined, 0.025);
  m.group([x, y + 0.38, z], [0, 0, 0], (g) => g.shape(new TorusGeometry(0.07, 0.018, 4, 10, Math.PI), C.ink));
}

/** Open holes with backpacks and books in them, flat at a wall at z = back. */
function cubbies(m: PaperModel, across: number, rows: number, back: number) {
  const w = across * 0.72;
  const h = rows * 0.6;
  slab(m, [w, h, 0.03], C.tile, [0, 0.12 + h / 2, back + 0.015]);
  for (let i = 0; i <= across; i++) slab(m, [0.06, h, 0.28], C.plankLight, [-w / 2 + i * 0.72, 0.12 + h / 2, back + 0.14]);
  for (let j = 0; j <= rows; j++) slab(m, [w + 0.06, 0.06, 0.29], C.plankLight, [0, 0.12 + j * 0.6, back + 0.145]);
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < rows; j++) {
      const x = -w / 2 + (i + 0.5) * 0.72;
      const y = 0.15 + j * 0.6;
      const k = i + j * 2;
      if (k % 3 !== 2) backpack(m, [x, y, back + 0.15], BRIGHT[k % 6], BRIGHT[(k + 1) % 6]);
      else {
        for (let b = 0; b < 4; b++) slab(m, [0.1, 0.36 - (b % 2) * 0.05, 0.22], BRIGHT[(k + b) % 6], [x - 0.18 + b * 0.12, y + 0.18 - (b % 2) * 0.025, back + 0.14]);
      }
    }
  }
}

function lockers(m: PaperModel) {
  slab(m, [4.2, 0.12, 0.5], C.case, [0, 0.06, -0.04]);
  for (let i = 0; i < 6; i++) {
    const x = -1.75 + i * 0.7;
    const color = [C.tile, C.leaf, C.orange][i % 3];
    m.box([0.68, 2.2, 0.52], color, [x, 1.22, -0.03]);
    for (let v = 0; v < 3; v++) slab(m, [0.36, 0.035, 0.012], C.case, [x, 2.05 - v * 0.1, 0.235]);
    slab(m, [0.26, 0.14, 0.012], C.paper, [x, 1.6, 0.235]);
    shapeOf(m, i % 3, [x, 1.6, 0.25], 0.045, color);
    slab(m, [0.05, 0.16, 0.05], C.metal, [x + 0.22, 1.15, 0.25]);
  }
  slab(m, [4.3, 0.08, 0.58], C.plankLight, [0, 2.36, -0.01]);
  for (let i = 0; i < 4; i++) book(m, [0.14, 0.4, 0.3], BRIGHT[i], [-1.6 + i * 0.16, 2.4, -0.02]);
  backpack(m, [0, 2.4, 0], C.rose, C.sun);
  m.ball([0.24, 0.24, 0.24], C.orange, [1.4, 2.64, 0], undefined, C.clay, 14);
}

/** A cupboard with art things, and drawings over it. */
function artCorner(m: PaperModel) {
  m.box([3.9, 0.75, 0.55], C.plankLight, [0, 0.4, -0.02]);
  m.box([4.05, 0.07, 0.64], C.wood, [0, 0.8, 0]);
  for (let i = 0; i < 10; i++) {
    const x = -1.71 + i * 0.38;
    slab(m, [0.32, 0.5, 0.02], BRIGHT[i % 6], [x, 0.4, 0.26]);
    slab(m, [0.14, 0.05, 0.03], C.white, [x, 0.52, 0.275]);
  }
  for (const x of [-1.6, -0.55]) {
    m.tube([0.15, 0.13, 0.26], 12, x < -1 ? C.tile : C.red, [x, 0.97, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      m.group([x + Math.cos(a) * 0.06, 1.02, Math.sin(a) * 0.06], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2], (g) => pencil(g, [0, 0, 0], 0.3, BRIGHT[i], 0.03));
    }
  }
  for (let i = 0; i < 5; i++) slab(m, [0.5, 0.06, 0.36], BRIGHT[(i + 2) % 6], [0.5, 0.87 + i * 0.062, 0], [0, (i % 3) * 0.15 - 0.15, 0]);
  m.ball([0.2, 0.2, 0.2], C.orange, [1.5, 1.04, 0], undefined, C.clay, 14);
  // Drawings of children.
  for (let i = 0; i < 4; i++) {
    m.group([-1.5 + i, 1.65 + (i % 2) * 0.1, -0.29], [0, 0, (i % 2) * 0.1 - 0.05], (g) => {
      slab(g, [0.72, 0.56, 0.012], C.white, [0, 0, 0]);
      slab(g, [0.62, 0.12, 0.012], i % 2 ? C.blueLight : C.leaf, [0, -0.17, 0.01]);
      shapeOf(g, i % 3, [-0.08, 0.0, 0.022], 0.12, BRIGHT[i]);
      star(g, 0.2, 0.13, 0.024, 0.08, C.sun);
      dot(g, 0.035, C.red, [0, 0.27, 0.03], 8);
    });
  }
}

/** A height chart next to a low shelf with balls. */
function playCorner(m: PaperModel) {
  // The chart: a giraffe neck of a ruler.
  slab(m, [0.5, 1.9, 0.04], C.butter, [-1.55, 1.15, -0.27]);
  for (let i = 0; i < 18; i++) slab(m, [i % 5 ? 0.12 : 0.24, 0.022, 0.012], C.ink, [-1.7 + (i % 5 ? 0 : 0.06), 0.35 + i * 0.097, -0.244]);
  for (const [y, c] of [[1.15, C.red], [1.45, C.tile], [1.75, C.leaf]] as const) m.triangles([[-1.3, y + 0.08, -0.24], [-1.45, y, -0.24], [-1.3, y - 0.08, -0.24]], c);
  // A basket of balls.
  m.tube([0.4, 0.32, 0.4], 14, C.straw, [-0.65, 0.2, 0.1]);
  for (const [x, y, z, c] of [[-0.82, 0.5, 0.05, C.red], [-0.48, 0.5, 0.15, C.tile], [-0.62, 0.72, 0.05, C.sun]] as const) m.ball([0.19, 0.19, 0.19], c, [x, y, z], undefined, c, 12);
  m.box([2, 0.08, 0.6], C.wood, [0.95, 0.7, 0]);
  for (const x of [-0.02, 0.95, 1.92]) slab(m, [0.07, 0.68, 0.55], C.wood, [x, 0.34, 0]);
  for (let i = 0; i < 12; i++) slab(m, [0.12, 0.48 - (i % 3) * 0.06, 0.34], BRIGHT[i % 6], [0.14 + i * 0.145 + (i > 5 ? 0.08 : 0), 0.24 - (i % 3) * 0.03, 0]);
  backpack(m, [0.4, 0.74, 0], C.tile, C.sun);
  pencil(m, [1.2, 0.74, -0.05], 0.55, C.orange, 0.1);
  pencil(m, [1.5, 0.74, -0.05], 0.4, C.leaf, 0.1);
  for (const [x, color, kind] of [[-0.3, C.red, 0], [0.65, C.tile, 2], [1.6, C.leaf, 1]] as const) {
    slab(m, [0.7, 0.7, 0.04], C.white, [x, 1.65, -0.27]);
    shapeOf(m, kind, [x, 1.65, -0.235], 0.22, color);
  }
}

/** A small desk with its chair at +z. */
function schoolDesk(m: PaperModel, color: string) {
  for (const x of [-0.5, 0.5]) for (const z of [-0.55, -0.1]) m.limb([x, 0.03, z], [x, 0.64, z], C.metal, 0.03);
  m.box([1.18, 0.07, 0.62], C.plankLight, [0, 0.68, -0.32]);
  slab(m, [1.04, 0.14, 0.5], color, [0, 0.57, -0.34]);
  for (const s of [-1, 1]) {
    slab(m, [0.23, 0.018, 0.3], C.white, [-0.15 + s * 0.115, 0.725, -0.3], [0, 0, s * 0.06]);
    for (let i = 0; i < 4; i++) slab(m, [0.17, 0.004, 0.012], C.blueLight, [-0.15 + s * 0.115, 0.737, -0.39 + i * 0.055], [0, 0, s * 0.06]);
  }
  m.limb([0.22, 0.735, -0.4], [0.36, 0.735, -0.18], C.sun, 0.022);
  slab(m, [0.14, 0.05, 0.08], C.rose, [0.4, 0.74, -0.45]);
  for (const x of [-0.22, 0.22]) {
    m.limb([x, 0.03, 0.12], [x, 0.42, 0.14], C.metal, 0.025);
    m.limb([x, 0.03, 0.54], [x, 0.9, 0.5], C.metal, 0.025);
  }
  m.box([0.54, 0.07, 0.46], color, [0, 0.45, 0.31]);
  m.box([0.54, 0.22, 0.06], color, [0, 0.84, 0.5]);
}

function globeOnCupboard(m: PaperModel) {
  m.box([0.82, 0.75, 0.75], C.orange, [0, 0.39, 0]);
  m.box([0.88, 0.07, 0.82], C.plankLight, [0, 0.8, 0]);
  for (const x of [-0.19, 0.19]) {
    slab(m, [0.34, 0.58, 0.02], C.sun, [x, 0.39, 0.385]);
    dot(m, 0.035, C.ink, [x * 0.35, 0.42, 0.4], 8);
  }
  m.tube([0.17, 0.2, 0.06], 14, C.timber, [0, 0.87, 0]);
  m.tube([0.035, 0.035, 0.14], 8, C.timber, [0, 0.95, 0]);
  m.ball([0.3, 0.3, 0.3], C.tile, [0, 1.3, 0], undefined, C.tileDark, 18);
  for (const [a, b, r] of [[0, 0.4, 0.14], [0.7, -0.1, 0.1], [-0.8, -0.3, 0.12], [2.4, 0.2, 0.12], [4.3, 0, 0.13]]) {
    m.group([0, 1.3, 0], [0, a, 0], (g) =>
      g.group([0, 0, 0], [-b, 0, 0], (h) => h.ball([r, r * 0.8, 0.035], C.leaf, [0, 0, 0.278], undefined, C.leaf, 10)),
    );
  }
  m.group([0, 1.3, 0], [0, 0, 0.35], (g) => g.shape(new TorusGeometry(0.34, 0.016, 4, 24), C.sun));
}

/** Squares to jump on, flat on the floor. */
function hopscotch(m: PaperModel) {
  const places: [number, number][] = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4]];
  places.forEach(([x, step], i) => {
    m.group([x * 0.96, 0.02, 2.4 - step * 0.62], FLAT, (g) => {
      sheet(g, 0.9, 0.58, C.white, [0, 0, 0]);
      sheet(g, 0.78, 0.46, BRIGHT[i % 6], [0, 0, 0.008]);
      for (let k = 0; k <= i; k++) sheet(g, 0.06, 0.06, C.white, [((k % 4) - Math.min(i, 3) / 2) * 0.12, k > 3 ? -0.08 : 0.06, 0.016]);
    });
  });
  m.group([0, 0.02, -1.92], FLAT, (g) => {
    g.prism([0.55, 0.55, 0.005], 20, C.white, [0, 0, 0], LYING);
    star(g, 0, 0, 0.012, 0.42, C.sun);
  });
}

export const dungCuHocTap: RoomLook = {
  floor(m, w, d) {
    slab(m, [w, 0.1, d], C.line, [0, -0.05, 0]);
    for (let x = 0; x < w; x++) {
      for (let z = 0; z < d; z++) {
        m.group([x + 0.5 - w / 2, 0.006, z + 0.5 - d / 2], FLAT, (g) => sheet(g, 0.97, 0.97, (x + z) % 2 ? C.paper : C.page, [0, 0, 0]));
      }
    }
  },
  // The trim is a giant ruler.
  wall(m, long, _side, color) {
    sheet(m, long, ROOM_HIGH - 1.3, color, [0, (ROOM_HIGH + 1.3) / 2, 0]);
    sheet(m, long, 1.08, C.white, [0, 0.54, 0]);
    sheet(m, long, 0.22, C.sun, [0, 1.19, 0]);
    const count = Math.floor(long / 0.25);
    for (let i = 1; i < count; i++) {
      const big = i % 4 === 0;
      sheet(m, big ? 0.04 : 0.025, big ? 0.13 : 0.07, C.ink, [-long / 2 + i * 0.25, big ? 1.235 : 1.265, 0.012]);
    }
    sheet(m, long, 0.14, C.tile, [0, 0.07, 0.008]);
  },
  shelf(m) {
    const { width, depth, low, high } = SHELF;
    const up = high + 0.95;
    slab(m, [width - 0.1, up - 0.04, 0.06], C.paper, [0, up / 2, -0.2]);
    for (const s of [-1, 1]) m.box([0.1, up, depth], C.tile, [s * (width / 2 - 0.05), up / 2, 0]);
    slab(m, [width + 0.1, 0.09, depth + 0.08], C.sun, [0, up + 0.03, 0]);
    for (const y of [low, high]) slab(m, [width - 0.1, 0.07, depth], C.plankLight, [0, y - 0.035, 0]);
    slab(m, [width - 0.1, low - 0.07, depth - 0.08], C.tile, [0, (low - 0.07) / 2, -0.02]);
    for (let i = 0; i < 5; i++) {
      const x = -1.68 + i * 0.84;
      slab(m, [0.74, low - 0.24, 0.03], BRIGHT[i], [x, (low - 0.07) / 2, 0.2]);
      slab(m, [0.22, 0.07, 0.03], C.white, [x, low / 2 + 0.08, 0.225]);
    }
  },
  table(m) {
    const { width, depth, low, high } = TABLE;
    const half = depth / 2;
    for (const [y, z] of [[low, half / 2], [high, -half / 2]]) slab(m, [width, 0.07, half], C.plankLight, [0, y - 0.035, z]);
    slab(m, [width - 0.16, low - 0.16, half - 0.08], C.leaf, [0, low / 2 + 0.01, half / 2 - 0.04]);
    slab(m, [width - 0.16, high - 0.16, half - 0.08], C.leaf, [0, high / 2 + 0.01, -half / 2 + 0.04]);
    for (let i = 0; i < 5; i++) {
      const x = -1.68 + i * 0.84;
      slab(m, [0.7, 0.3, 0.02], BRIGHT[(i + 2) % 6], [x, 0.3, half - 0.07]);
      slab(m, [0.2, 0.05, 0.02], C.white, [x, 0.38, half - 0.052]);
    }
    for (const x of [-2.05, 2.05]) for (const z of [-0.42, 0.42]) m.tube([0.06, 0.06, 0.1], 8, C.case, [x, 0.05, z]);
  },
  // The desk of the teacher.
  counter(m) {
    m.box([1.52, 0.84, 0.72], C.wood, [0, 0.42, 0]);
    m.box([1.6, 0.08, 0.8], C.trunk, [0, 0.87, 0]);
    for (const x of [-0.37, 0.37]) slab(m, [0.62, 0.6, 0.02], C.plankLight, [x, 0.43, 0.362]);
    star(m, 0, 0.45, 0.39, 0.15, C.sun);
    for (let i = 0; i < 3; i++) {
      m.box([0.42 - i * 0.04, 0.09, 0.3], BOOKS[i * 2], [-0.5, 0.955 + i * 0.092, 0.08], [0, i * 0.15 - 0.15, 0], 0.012);
    }
    m.ball([0.11, 0.105, 0.11], C.red, [-0.5, 1.28, 0.08], undefined, C.redDark, 14);
    m.limb([-0.5, 1.37, 0.08], [-0.48, 1.45, 0.08], C.timber, 0.012);
    m.ball([0.05, 0.015, 0.03], C.leaf, [-0.44, 1.42, 0.08], [0, 0, 0.4], C.leaf, 8);
    m.tube([0.09, 0.08, 0.18], 12, C.tile, [0.58, 1, 0.1]);
    [C.red, C.sun, C.leaf].forEach((color, i) => m.limb([0.55 + i * 0.03, 1.02, 0.1], [0.5 + i * 0.08, 1.28, 0.1], color, 0.018));
    for (const s of [-1, 1]) slab(m, [0.2, 0.02, 0.28], C.white, [0.15 + s * 0.1, 0.92, 0.18], [0, 0, s * 0.06]);
  },
  spare(m, _index, { center }) {
    const north = center.z < 0;
    if (center.x < 0) (north ? lockers : artCorner)(m);
    else if (north) {
      cubbies(m, 5, 3, -0.3);
      for (let i = 0; i < 3; i++) m.group([-1.2 + i * 1.2, 2.4, -0.28], [0, 0, 0], (g) => {
        slab(g, [0.8, 0.6, 0.02], C.white, [0, 0, 0]);
        shapeOf(g, i, [0, 0, 0.022], 0.2, BRIGHT[i * 2]);
      });
    } else playCorner(m);
  },
  decor(m, room) {
    const { desks, corner } = ROOM_PLANS["dung-cu-hoc-tap"].things;
    m.group([(desks.minX + desks.maxX) / 2, 0, (desks.minZ + desks.maxZ) / 2], [0, 0, 0], (g) => {
      for (const s of [-1, 1]) g.group([s * 0.76, 0, 0], [0, 0, 0], (d) => schoolDesk(d, s < 0 ? C.tile : C.red));
    });
    m.group([(corner.minX + corner.maxX) / 2, 0, (corner.minZ + corner.maxZ) / 2], [0, 0, 0], globeOnCupboard);
    hopscotch(m);
    m.group([-3.5, 1.75, -5.98], [0, 0, 0], chalkboard);
    m.group([0, 2.93, -5.98], [0, 0, 0], (g) => alphabet(g, -6.7, -1.8));
    m.group([1.35, 2.15, -5.98], [0, 0, 0], clock);
    m.group([3.5, 0, -5.98], [0, 0, 0], (g) => cubbies(g, 5, 2, 0));
    // A map over the cubby holes.
    m.group([3.6, 2.05, -5.98], [0, 0, 0], (g) => {
      slab(g, [2.1, 1, 0.03], C.wood, [0, 0, 0.015]);
      sheet(g, 1.96, 0.86, C.blueLight, [0, 0, 0.037]);
      for (const [x, y, rx, ry] of [[-0.55, 0.14, 0.3, 0.17], [-0.4, -0.2, 0.15, 0.2], [0.3, 0.12, 0.42, 0.2], [0.25, -0.15, 0.16, 0.18], [0.75, -0.25, 0.15, 0.09]]) {
        g.ball([rx, ry, 0.008], C.leaf, [x, y, 0.04], undefined, C.leaf, 10);
      }
    });
    // Bunting high on the walls.
    for (const [at, turn, long] of [[[-6.94, 3.15, 0], Math.PI / 2, 11.4], [[6.94, 3.15, 0], -Math.PI / 2, 11.4], [[4.3, 3.15, -5.94], 0, 4.8]] as const) {
      m.group([...at], [0, turn, 0], (g) => {
        const count = Math.round(long / 0.34);
        slab(g, [long, 0.016, 0.01], C.timber, [0, 0, 0]);
        for (let i = 0; i < count; i++) {
          const x = -long / 2 + ((i + 0.5) * long) / count;
          g.triangles([[x - 0.12, 0, 0.012], [x + 0.12, 0, 0.012], [x, -0.24, 0.012]], BRIGHT[i % 6]);
        }
      });
    }
    // Posters at the far ends of the side walls.
    for (const s of [-1, 1]) {
      m.group([s * 6.98, 2, -5.1], [0, -s * Math.PI / 2, 0], (g) => {
        slab(g, [0.95, 1.1, 0.03], C.white, [0, 0, 0.015]);
        if (s < 0) star(g, 0, 0, 0.04, 0.36, C.orange);
        else for (let i = 0; i < 3; i++) shapeOf(g, i, [(i - 1) * 0.26, (i % 2) * 0.22 - 0.1, 0.04], 0.13, BRIGHT[i * 2]);
      });
    }
    if (!room.next) m.group([0, 1.75, -5.98], [0, 0, 0], (g) => {
      slab(g, [1.2, 0.9, 0.03], C.tile, [0, 0, 0.015]);
      sheet(g, 1.06, 0.76, C.sky, [0, 0, 0.037]);
      dot(g, 0.17, C.sun, [0.2, 0.1, 0.044], 20);
      g.ball([0.4, 0.17, 0.008], C.leaf, [-0.1, -0.24, 0.052], undefined, C.leaf, 12);
    });
  },
};
