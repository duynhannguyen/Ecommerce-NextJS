// The still parts of a scene, each one geometry: one draw call.
import { CircleGeometry, PlaneGeometry, type BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { TOWN } from "@/lib/town/map";
import { ROOM_BOUNDS, SHELVES, type Room } from "@/lib/town/shelves";
import { PLOT_COUNT } from "@/lib/town/shops";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { pencil } from "./parts";
import { PROPS } from "./props";

const { bounds } = TOWN;
const width = bounds.maxX - bounds.minX;
const depth = bounds.maxZ - bounds.minZ;
const middle = (bounds.minZ + bounds.maxZ) / 2;
const FLAT: Vec3 = [-Math.PI / 2, 0, 0];

/** The town lies on a closed notebook, as the shop of the mockup does. */
export const ground = once((): BufferGeometry => {
  const m = new PaperModel();
  m.box([width + 5, 0.3, depth + 5], C.mint, [0, -0.15, middle]);
  m.box([width + 4.6, 0.9, depth + 4.6], C.page, [0, -0.75, middle]);
  for (const y of [-0.5, -0.75, -1]) {
    m.box([width + 4.64, 0.03, depth + 4.64], C.line, [0, y, middle]);
  }
  m.box([width + 5, 0.3, depth + 5], C.ink, [0, -1.35, middle]);

  // Paper paths, a little over the grass. Each has its own height, because two
  // sheets at the same height flicker.
  const sheet = (w: number, d: number, x: number, z: number, y: number) =>
    m.group([x, y, z], FLAT, (g) => g.shape(new PlaneGeometry(w, d), C.paper));
  sheet(4.4, depth - 3, 0, middle, 0.012);
  TOWN.plots.forEach(({ door }) => {
    const reach = Math.abs(door.x);
    sheet(reach, 1.7, door.x / 2, door.z, 0.016);
  });
  m.group([0, 0.02, 0], FLAT, (g) =>
    g.shape(new CircleGeometry(4.6, 10), C.butter),
  );
  m.group([0, 0.026, 0], FLAT, (g) =>
    g.shape(new CircleGeometry(3.9, 10), C.paper),
  );
  return m.build();
});

/** Trees, lamps and benches, and trees on the plots without a shop. */
export function scenery(emptyPlots: number[]): BufferGeometry {
  const m = new PaperModel();
  TOWN.trees.forEach(({ x, z }, i) =>
    m.add(PROPS.tree(), [x, 0, z], [0, i * 1.3, 0], 1.1 + (i % 3) * 0.2),
  );
  TOWN.lamps.forEach(({ x, z }) => m.add(PROPS.lamp(), [x, 0, z]));
  TOWN.benches.forEach(({ x, z }) => m.add(PROPS.bench(), [x, 0, z]));
  for (const index of emptyPlots) {
    const { x, z } = TOWN.plots[index].center;
    m.add(PROPS.tree(), [x - 0.7, 0, z - 0.9], [0, 1, 0], 1.5);
    m.add(PROPS.tree(), [x + 0.8, 0, z + 0.2], [0, 2, 0], 1.2);
    m.add(PROPS.tree(), [x - 0.5, 0, z + 1.2], [0, 0.4, 0], 1);
  }
  // A fence of pencils around the town, with colors in turn.
  const colors = [C.sun, C.rose, C.blue, C.leaf, C.pink];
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
  const { counter, bannerBoard, newShelf } = TOWN;
  // The front of the counter looks to the square.
  m.add(PROPS.counter(), [counter.center.x, 0, counter.center.z]);
  m.add(PROPS.bannerBoard(), [bannerBoard.center.x, 0, bannerBoard.center.z]);
  const { x, z } = newShelf.shelf.center;
  m.add(PROPS.shelf(), [x, 0, z]);
  return m.build();
}

export const lampGlow = once((): BufferGeometry => {
  const m = new PaperModel();
  TOWN.lamps.forEach(({ x, z }) =>
    m.tube([0.13, 0.09, 0.2], 6, "#ffe2a0", [x, 2.42, z]),
  );
  return m.build();
});

export const emptyPlots = (used: number[]) =>
  Array.from({ length: PLOT_COUNT }, (_, i) => i).filter(
    (index) => !used.includes(index),
  );

const HIGH = 3.4;

/**
 * The inside of a shop. The walls are sheets that only show their front, so
 * that the camera looks through them from outside.
 */
export function roomModel(room: Room, color: string): BufferGeometry {
  const { minX, maxX, minZ, maxZ } = ROOM_BOUNDS;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const m = new PaperModel();
  for (let i = 0; i < 12; i++) {
    m.box([w, 0.1, d / 12 - 0.03], i % 2 ? C.wood : "#e8bd89", [
      0,
      -0.05,
      minZ + ((i + 0.5) * d) / 12,
    ]);
  }
  m.box([w + 0.5, 0.4, d + 0.5], C.page, [0, -0.31, 0]);
  m.box([w + 0.7, 0.14, d + 0.7], C.ink, [0, -0.58, 0]);

  const wall = (long: number, at: Vec3, turn: number) =>
    m.group(at, [0, turn, 0], (g) => {
      g.group([0, HIGH / 2, 0], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(long, HIGH), color),
      );
      g.group([0, 0.45, 0.01], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(long, 0.9), C.paper),
      );
      g.group([0, HIGH - 0.1, 0.01], [0, 0, 0], (s) =>
        s.shape(new PlaneGeometry(long, 0.2), C.white),
      );
    });
  wall(w, [0, 0, minZ], 0);
  wall(d, [minX, 0, 0], Math.PI / 2);
  wall(d, [maxX, 0, 0], -Math.PI / 2);

  SHELVES.forEach(({ center, rotationY }) =>
    m.add(PROPS.shelf(), [center.x, 0, center.z], [0, rotationY, 0]),
  );
  // A door in the back wall, or a round window.
  if (room.next) {
    m.box([1.3, 2.3, 0.06], C.blue, [0, 1.15, minZ + 0.04]);
    m.box([1.02, 2.02, 0.06], C.sun, [0, 1.08, minZ + 0.07]);
    m.box([0.08, 0.16, 0.1], C.ink, [0.36, 1.05, minZ + 0.12]);
  } else {
    m.group([0, 2.1, minZ + 0.02], [0, 0, Math.PI / 8], (g) =>
      g.shape(new CircleGeometry(0.62, 8), C.white),
    );
    m.group([0, 2.1, minZ + 0.03], [0, 0, Math.PI / 8], (g) =>
      g.shape(new CircleGeometry(0.5, 8), C.sky),
    );
  }
  m.group([0, 0.012, 0], FLAT, (g) =>
    g.shape(new CircleGeometry(2.3, 10), C.rose),
  );
  m.group([0, 0.018, 0], FLAT, (g) =>
    g.shape(new CircleGeometry(1.9, 10), C.paper),
  );
  m.group([0, 0.014, maxZ - 0.55], FLAT, (g) =>
    g.shape(new PlaneGeometry(1.8, 0.8), C.blue),
  );
  const { x, z } = room.keeper;
  m.box([1.6, 0.85, 0.7], C.blue, [x, 0.42, z]);
  m.box([1.72, 0.08, 0.82], C.butter, [x, 0.89, z]);
  return m.build();
}
