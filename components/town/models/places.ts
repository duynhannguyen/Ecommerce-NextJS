// The still parts of a scene, each one geometry: one draw call.
import {
  CircleGeometry,
  Color,
  PlaneGeometry,
  type BufferGeometry,
} from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROWS, TOWN } from "@/lib/town/map";
import {
  ROOM_BOUNDS,
  SHELVES,
  type Rect,
  type Room,
  type Vec2,
} from "@/lib/town/shelves";
import { PLOT_COUNT } from "@/lib/town/shops";
import { dice } from "./land";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { pencil } from "./parts";
import { LAMP_LIGHT, PROPS } from "./props";

const { bounds } = TOWN;
const width = bounds.maxX - bounds.minX;
const depth = bounds.maxZ - bounds.minZ;
const middle = (bounds.minZ + bounds.maxZ) / 2;
const FLAT: Vec3 = [-Math.PI / 2, 0, 0];

/** The avenue, the lanes to the doors, and the round square. */
const AVENUE = 2.2;
const LANE = 0.95;
const SQUARE = 4.7;
const ROUND = 0.76;
const avenue: Rect = {
  minX: -AVENUE,
  maxX: AVENUE,
  minZ: bounds.minZ + 1.5,
  maxZ: bounds.maxZ - 1.5,
};
const lanes: Rect[] = TOWN.plots
  .filter(({ door }) => door.x < 0)
  .map(({ door }, i) => {
    // The door to the east is a little farther.
    const east = TOWN.plots.filter((plot) => plot.door.x > 0)[i].door;
    return {
      minX: door.x - 0.8,
      maxX: east.x + 0.8,
      minZ: Math.min(door.z, east.z) - LANE,
      maxZ: Math.max(door.z, east.z) + LANE,
    };
  });
const inside = (
  { minX, maxX, minZ, maxZ }: Rect,
  x: number,
  z: number,
  by = 0,
) => x > minX - by && x < maxX + by && z > minZ - by && z < maxZ + by;
const paved = (x: number, z: number, by = 0) =>
  Math.hypot(x, z) < SQUARE + by ||
  inside(avenue, x, z, by) ||
  lanes.some((lane) => inside(lane, x, z, by));

/** The ground near a wall gets less light. 1 is the full light. */
function openness(boxes: Rect[], x: number, z: number): number {
  let light = 1;
  for (const { minX, maxX, minZ, maxZ } of boxes) {
    const far = Math.hypot(
      Math.max(minX - x, 0, x - maxX),
      Math.max(minZ - z, 0, z - maxZ),
    );
    if (far < 2.5) light = Math.min(light, 1 - 0.42 * Math.exp(-far * 1.7));
  }
  return light;
}

/** Lawn, and paths of stones. `empty`: the plots without a shop. */
export function ground(empty: number[]): BufferGeometry {
  const m = new PaperModel();
  const next = dice(3);
  const trees = empty.map((index) => TOWN.plots[index].box);
  const boxes = TOWN.boxes.filter((box) => !trees.includes(box));

  const kinds = [C.stone, C.stone, C.stoneWarm, C.stoneCool];
  const stone = (
    x: number,
    z: number,
    long: number,
    wide: number,
    turn = 0,
    color?: string,
    wedge = 0,
  ) => {
    const shade = openness(boxes, x, z) * (0.93 + next() * 0.07);
    const paint = new Color(color ?? kinds[Math.floor(next() * kinds.length)]);
    m.box(
      [long, 0.06, wide],
      `#${paint.multiplyScalar(shade).getHexString()}`,
      [x, -0.004 + next() * 0.004, z],
      [0, turn, 0],
      0.022,
      wedge,
    );
  };
  /** Rows of stones, each row half a stone farther than the one before. */
  const pave = (
    { minX, maxX, minZ, maxZ }: Rect,
    free: (x: number, z: number) => boolean,
  ) => {
    const rows = Math.round((maxZ - minZ) / 0.63);
    const wide = (maxZ - minZ) / rows;
    for (let row = 0; row < rows; row++) {
      const z = minZ + (row + 0.5) * wide;
      for (let from = minX - (row % 2) * 0.46; from < maxX; from += 0.92) {
        const left = Math.max(from, minX);
        const long = Math.min(from + 0.92, maxX) - left;
        if (long < 0.12 || !free(left + long / 2, z)) continue;
        stone(left + long / 2, z, long - 0.035, wide - 0.035);
      }
    }
  };
  const offSquare = (x: number, z: number) => Math.hypot(x, z) > SQUARE - 0.1;
  pave(avenue, offSquare);
  for (const lane of lanes) {
    pave({ ...lane, maxX: -AVENUE }, offSquare);
    pave({ ...lane, minX: AVENUE }, offSquare);
  }

  // The square: rings of stones around a disc.
  for (let ring = 1; ring <= 5; ring++) {
    const radius = 0.95 + (ring - 0.5) * ROUND;
    const count = Math.round((radius * 2 * Math.PI) / 0.86);
    const long = (radius * 2 * Math.PI) / count;
    const color = ring === 5 ? C.stoneWarm : ring === 2 ? C.butter : undefined;
    for (let i = 0; i < count; i++) {
      const angle = ((i + (ring % 2) / 2) / count) * Math.PI * 2;
      stone(
        Math.sin(angle) * radius,
        Math.cos(angle) * radius,
        long - 0.05,
        ROUND - 0.045,
        angle,
        color,
        (ROUND - 0.045) / 2 / radius,
      );
    }
  }
  // A star of folded paper in the middle.
  m.tube([0.9, 0.9, 0.06], 32, C.tile, [0, -0.002, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const long = i % 2 ? 0.45 : 0.78;
    const point = (turn: number, far: number): Vec3 => [
      Math.sin(a + turn) * far,
      0.034,
      Math.cos(a + turn) * far,
    ];
    m.triangles(
      [[0, 0.034, 0], point(-Math.PI / 8, 0.26), point(0, long)],
      C.sun,
    );
    m.triangles(
      [[0, 0.034, 0], point(0, long), point(Math.PI / 8, 0.26)],
      C.butter,
    );
  }

  // From the top to the bottom: what a stone covers, nobody has to paint.
  const bed = (w: number, d: number, x: number, z: number, y: number) =>
    m.group([x, y, z], FLAT, (g) => g.shape(new PlaneGeometry(w, d), C.grout));
  bed(2 * AVENUE + 0.1, avenue.maxZ - avenue.minZ + 0.1, 0, middle, 0);
  lanes.forEach(({ minX, maxX, minZ, maxZ }) =>
    bed(
      maxX - minX + 0.1,
      maxZ - minZ + 0.1,
      (minX + maxX) / 2,
      (minZ + maxZ) / 2,
      0.004,
    ),
  );
  m.group([0, 0.008, 0], FLAT, (g) =>
    g.shape(new CircleGeometry(SQUARE + 0.05, 48), C.grout),
  );

  const light = new Color(C.grass);
  const deep = new Color(C.grassDeep);
  const mixed = new Color();
  const lawn = new PlaneGeometry(width + 8, depth + 8, 56, 62);
  lawn.rotateX(-Math.PI / 2).translate(0, -0.012, middle);
  m.sheet(lawn, (x, z) => {
    // Broad patches, as the wind makes them.
    const patch =
      Math.sin(x * 0.55 + Math.sin(z * 0.4) * 1.6) *
      Math.cos(z * 0.47 + x * 0.2);
    const edge = Math.min(
      1,
      (width / 2 + 4 - Math.abs(x)) / 3,
      (depth / 2 + 4 - Math.abs(z - middle)) / 3,
    );
    const color = mixed.lerpColors(light, deep, (0.24 + patch * 0.24) * edge);
    return color.multiplyScalar(openness(boxes, x, z)).toArray();
  });
  return m.build();
}

/** The fronts of two shops that stand side by side, for a line of lanterns. */
const FROM_NORTH = [...ROWS].sort((a, b) => a - b);
function lines(empty: number[]): [Vec3, Vec3][] {
  const found: [Vec3, Vec3][] = [];
  TOWN.plots.forEach(({ center: { x, z } }, index) => {
    const next = FROM_NORTH[FROM_NORTH.indexOf(z) + 1];
    const other = TOWN.plots.findIndex(
      ({ center }) => center.x === x && center.z === next,
    );
    if (other < 0 || empty.includes(index) || empty.includes(other)) return;
    const front = x - Math.sign(x) * 1.55;
    found.push([
      [front, 2.72, z + 2.05],
      [front, 2.72, next - 2.05],
    ]);
  });
  return found;
}
/** Where a line of lanterns hangs: `t` from 0 to 1. */
const hang = ([from, to]: [Vec3, Vec3], t: number): Vec3 => [
  from[0] + (to[0] - from[0]) * t,
  from[1] - Math.sin(t * Math.PI) * 0.32,
  from[2] + (to[2] - from[2]) * t,
];
const LANTERNS = [0.14, 0.38, 0.62, 0.86];

/** Trees, lamps and benches, and trees on the plots without a shop. */
export function scenery(emptyPlots: number[]): BufferGeometry {
  const m = new PaperModel();
  const next = dice(17);
  TOWN.trees.forEach(({ x, z }, i) =>
    m.add(PROPS.tree(), [x, 0, z], [0, i * 1.3, 0], 0.95 + (i % 3) * 0.14),
  );
  TOWN.lamps.forEach(({ x, z }) => m.add(PROPS.lamp(), [x, 0, z]));
  TOWN.benches.forEach(({ x, z }) => m.add(PROPS.bench(), [x, 0, z]));
  for (const index of emptyPlots) {
    const { x, z } = TOWN.plots[index].center;
    m.add(PROPS.tree(), [x - 0.7, 0, z - 0.9], [0, 1, 0], 1.5);
    m.add(PROPS.tree(), [x + 0.8, 0, z + 0.2], [0, 2, 0], 1.2);
    m.add(PROPS.tree(), [x - 0.5, 0, z + 1.2], [0, 0.4, 0], 1);
  }

  // Grass, daisies and bushes where nobody walks or stands.
  const taken = (x: number, z: number, by: number) =>
    paved(x, z, by) || TOWN.boxes.some((box) => inside(box, x, z, by));
  for (let i = 0; i < 260; i++) {
    const x = bounds.minX - 1 + next() * (width + 2);
    const z = bounds.minZ - 1 + next() * (depth + 2);
    if (taken(x, z, 0.25)) continue;
    const flower = i % 4 === 0;
    m.add(
      flower ? PROPS.daisy() : PROPS.grass(),
      [x, 0, z],
      [0, next() * 6, 0],
      0.6 + next() * 0.4,
    );
  }
  const hedge = (x: number, z: number, i: number) =>
    m.add(PROPS.bush(), [x, 0, z], [0, i * 2.1, 0], 1.3 + next() * 0.9);
  for (let i = 0; i < 17; i++) {
    const x = bounds.minX - 1.6 + (i * (width + 3.2)) / 16;
    hedge(x, bounds.minZ - 1.9, i);
    hedge(x, bounds.maxZ + 1.9, i + 3);
  }
  for (let i = 1; i < 18; i++) {
    const z = bounds.minZ - 1.9 + (i * (depth + 3.8)) / 18;
    hedge(bounds.minX - 1.9, z, i);
    hedge(bounds.maxX + 1.9, z, i + 5);
  }

  // A fence of pencils around the town, with colors in turn.
  const colors = [C.sun, C.red, C.tile, C.leaf, C.pink];
  const post = (x: number, z: number, i: number) =>
    pencil(m, [x, 0, z], 0.65 + (i % 3) * 0.14, colors[i % 5], 0.12);
  for (let i = 0; i <= 24; i++) {
    const x = bounds.minX - 0.6 + (i * (width + 1.2)) / 24;
    post(x, bounds.minZ - 0.6, i);
    post(x, bounds.maxZ + 0.6, i + 2);
  }
  for (let i = 1; i < 28; i++) {
    const z = bounds.minZ - 0.6 + (i * (depth + 1.2)) / 28;
    post(bounds.minX - 0.6, z, i + 1);
    post(bounds.maxX + 0.6, z, i + 3);
  }
  const rail = (w: number, d: number, x: number, z: number) =>
    m.box([w, 0.07, d], C.wood, [x, 0.42, z]);
  rail(width + 1.2, 0.06, 0, bounds.minZ - 0.6);
  rail(width + 1.2, 0.06, 0, bounds.maxZ + 0.6);
  rail(0.06, depth + 1.2, bounds.minX - 0.6, middle);
  rail(0.06, depth + 1.2, bounds.maxX + 0.6, middle);

  const { counter, bannerBoard, newShelf } = TOWN;
  // The front of the counter looks to the square.
  m.add(PROPS.counter(), [counter.center.x, 0, counter.center.z]);
  m.add(PROPS.bannerBoard(), [bannerBoard.center.x, 0, bannerBoard.center.z]);
  const { x, z } = newShelf.shelf.center;
  m.add(PROPS.shelf(), [x, 0, z]);

  for (const line of lines(emptyPlots)) {
    for (let i = 0; i < 10; i++) {
      m.limb(hang(line, i / 10), hang(line, (i + 1) / 10), C.case, 0.016);
    }
    for (const t of LANTERNS) {
      const [lx, ly, lz] = hang(line, t);
      m.tube([0.09, 0.09, 0.05], 10, C.case, [lx, ly - 0.05, lz]);
      m.tube([0.08, 0.08, 0.05], 10, C.case, [lx, ly - 0.49, lz]);
      m.tube([0.02, 0.03, 0.16], 8, C.sun, [lx, ly - 0.58, lz]);
    }
  }
  return m.build();
}

/** What shines at night: the street lamps and the lanterns on the lines. */
export function streetLights(emptyPlots: number[]): {
  geometry: BufferGeometry;
  /** The middle of each light. */
  at: Vec3[];
} {
  const m = new PaperModel();
  const at: Vec3[] = [];
  TOWN.lamps.forEach(({ x, z }: Vec2) => {
    m.tube([0.17, 0.12, 0.3], 12, C.glow, [x, LAMP_LIGHT, z]);
    at.push([x, LAMP_LIGHT, z]);
  });
  const papers = [C.red, C.plaster, C.red, C.sun];
  lines(emptyPlots).forEach((line, row) =>
    LANTERNS.forEach((t, i) => {
      const [x, y, z] = hang(line, t);
      m.ball([0.19, 0.22, 0.19], papers[(i + row) % 4], [x, y - 0.27, z]);
      at.push([x, y - 0.27, z]);
    }),
  );
  return { geometry: m.build(), at };
}

export const emptyPlots = (used: number[]) =>
  Array.from({ length: PLOT_COUNT }, (_, i) => i).filter(
    (index) => !used.includes(index),
  );

const HIGH = 3.4;

/** A floor of boards with soft edges. Its top is at 0. */
export function planks(m: PaperModel, w: number, d: number, rows: number) {
  const next = dice(29);
  const wide = d / rows;
  const colors = [C.wood, C.plank, C.wood, C.plankLight];
  for (let row = 0; row < rows; row++) {
    for (let from = -w / 2 - next() * 1.6; from < w / 2;) {
      const left = Math.max(from, -w / 2);
      const to = Math.min(from + 2.4, w / 2);
      if (to - left > 0.1) {
        m.box(
          [to - left - 0.015, 0.1, wide - 0.015],
          colors[Math.floor(next() * 4)],
          [(left + to) / 2, -0.05, -d / 2 + (row + 0.5) * wide],
          undefined,
          0.014,
        );
      }
      from += 2.4;
    }
  }
}

/** Painted boards on the lower part of a wall. They only show their front. */
export function panels(m: PaperModel, long: number, high: number) {
  const plane = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: string,
  ) =>
    m.group([x, y, z], [0, 0, 0], (g) =>
      g.shape(new PlaneGeometry(w, h), color),
    );
  plane(long, high, 0, high / 2, 0.01, C.plaster);
  const count = Math.round(long / 0.5);
  for (let i = 1; i < count; i++) {
    plane(
      0.022,
      high - 0.24,
      -long / 2 + (i * long) / count,
      high / 2,
      0.016,
      C.line,
    );
  }
  plane(long, 0.16, 0, 0.08, 0.02, C.trunk);
  plane(long, 0.09, 0, high, 0.02, C.trunk);
}

/**
 * The inside of a shop. The walls are sheets that only show their front, so
 * that the camera looks through them from outside.
 */
export function roomModel(room: Room, color: string): BufferGeometry {
  const { minX, maxX, minZ, maxZ } = ROOM_BOUNDS;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const m = new PaperModel();
  planks(m, w, d, 20);
  m.box([w + 0.3, 0.3, d + 0.3], C.trunk, [0, -0.26, 0]);
  m.box([w + 0.7, 0.24, d + 0.7], C.stoneDark, [0, -0.52, 0]);

  const wall = (long: number, at: Vec3, turn: number) =>
    m.group(at, [0, turn, 0], (g) => {
      g.group([0, HIGH / 2, 0], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(long, HIGH), color),
      );
      panels(g, long, 1);
      g.group([0, HIGH - 0.1, 0.02], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(long, 0.2), C.trunk),
      );
    });
  wall(w, [0, 0, minZ], 0);
  wall(d, [minX, 0, 0], Math.PI / 2);
  wall(d, [maxX, 0, 0], -Math.PI / 2);

  // These have their shade already.
  const things = new PaperModel();
  SHELVES.forEach(({ center, rotationY }) =>
    things.add(PROPS.shelf(), [center.x, 0, center.z], [0, rotationY, 0]),
  );
  // A door in the back wall, or a round window.
  if (room.next) {
    m.box([1.3, 2.3, 0.06], C.blue, [0, 1.15, minZ + 0.04]);
    m.box([1.02, 2.02, 0.06], C.sun, [0, 1.08, minZ + 0.07]);
    m.box([0.08, 0.16, 0.1], C.ink, [0.36, 1.05, minZ + 0.12]);
  } else {
    m.group([0, 2.1, minZ + 0.02], [0, 0, Math.PI / 8], (g) =>
      g.shape(new CircleGeometry(0.62, 32), C.trunk),
    );
    m.group([0, 2.1, minZ + 0.03], [0, 0, Math.PI / 8], (g) =>
      g.shape(new CircleGeometry(0.5, 32), C.glass),
    );
  }
  // A rug of rings.
  [C.red, C.plaster, C.tile, C.plaster, C.sun].forEach((paint, i) =>
    m.group([0, 0.012 + i * 0.005, 0], FLAT, (g) =>
      g.shape(new CircleGeometry([2.35, 2.15, 1.95, 1.25, 1.1][i], 48), paint),
    ),
  );
  m.box([1.8, 0.03, 0.8], C.tile, [0, 0.014, maxZ - 0.55]);
  m.box([1.6, 0.034, 0.6], C.blueLight, [0, 0.016, maxZ - 0.55]);
  for (const s of [-1, 1]) {
    things.add(PROPS.pot(), [s * 1.5, 0, maxZ - 0.5], undefined, 1.3);
  }
  const { x, z } = room.keeper;
  m.box([1.6, 0.85, 0.7], C.tile, [x, 0.42, z]);
  m.box([1.66, 0.12, 0.76], C.tileDark, [x, 0.06, z]);
  m.box([1.76, 0.08, 0.86], C.wood, [x, 0.89, z]);
  for (const s of [-1, 0, 1]) {
    m.box([0.42, 0.5, 0.04], C.blueLight, [x + s * 0.5, 0.48, z - 0.35]);
  }
  m.box([0.4, 0.2, 0.32], C.red, [x - 0.45, 1.03, z]);
  m.box([0.34, 0.2, 0.05], C.case, [x - 0.45, 1.22, z + 0.06], [0.35, 0, 0]);
  m.shade({ cell: 0.14, reach: 1, split: 0.75, dark: 0.42, by: things });
  return m.add(things.build(), [0, 0, 0]).build();
}
