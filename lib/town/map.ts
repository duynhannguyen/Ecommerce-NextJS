// The places of the street. The square is at the origin and north is -z.
import {
  EAST,
  inFrontOf,
  placeOn,
  rectAt,
  shelfBox,
  turnedRect,
  WEST,
  type Rect,
  type Shelf,
  type Vec2,
} from "./shelves";

/** The walls of every building. Its door is at the same place on each. */
export const BUILDING = { width: 4.3, depth: 3.3, doorX: 0.97 };
/** From the front wall to the visitor at the door. */
const DOORSTEP = 0.9;

export type Plot = { center: Vec2; rotationY: number; door: Vec2; box: Rect };

const plot = (x: number, z: number, rotationY: number): Plot => {
  const center = { x, z };
  const { width, depth, doorX } = BUILDING;
  return {
    center,
    rotationY,
    door: inFrontOf(center, rotationY, doorX, depth / 2 + DOORSTEP),
    box: turnedRect(center, rotationY, width, depth),
  };
};

/** The rows of plots, the ones near the square first. */
export const ROWS = [-6, 3, 12, -15];
/** West and east of the street, the rows near the square first. */
const plots = ROWS.flatMap((z) => [plot(-11, z, WEST), plot(11, z, EAST)]);
const house = plot(0, -16, 0);

const counter = {
  center: { x: 0, z: 9 },
  stand: { x: 0, z: 7.7 },
  box: rectAt({ x: 0, z: 9 }, 3.2, 1),
};
const bannerBoard = {
  center: { x: -4, z: -5 },
  stand: { x: -4, z: -3.9 },
  box: rectAt({ x: -4, z: -5 }, 3.4, 0.4),
};

const shelf: Shelf = { center: { x: 4, z: -5 }, rotationY: 0 };
const NEW_PRODUCTS = 8;
const newShelf = {
  shelf,
  box: shelfBox(shelf),
  stands: Array.from(
    { length: NEW_PRODUCTS },
    (_, index) => placeOn(shelf, index).stand,
  ),
};

/** Someone who asks for help each day. The face looks to the way in. */
const neighbour = {
  center: { x: 3.4, z: 1.2 },
  stand: { x: 2.3, z: 1.8 },
  rotationY: Math.atan2(-1.1, 0.6),
  box: rectAt({ x: 3.4, z: 1.2 }, 0.7, 0.7),
};

const mirrored = (x: number, z: number): Vec2[] => [
  { x: -x, z },
  { x, z },
];
// None is between the camera and a visitor at a door.
const trees = [
  ...mirrored(4.9, -9.3),
  ...mirrored(14.5, -10.5),
  ...mirrored(4.5, 6.2),
  ...mirrored(15, 7.5),
  ...mirrored(5, 14.5),
];
const lamps = [...mirrored(6, 0), ...mirrored(3.5, -12), ...mirrored(3.5, 9)];
const benches = mirrored(6.2, 3.6);

export const TOWN = {
  bounds: { minX: -17, maxX: 17, minZ: -21, maxZ: 18 } satisfies Rect,
  spawn: { x: 0, z: 3 } satisfies Vec2,
  plots,
  house,
  counter,
  bannerBoard,
  newShelf,
  neighbour,
  trees,
  lamps,
  benches,
  /** Everything that a visitor cannot walk through. */
  boxes: [
    ...plots.map(({ box }) => box),
    house.box,
    counter.box,
    bannerBoard.box,
    newShelf.box,
    neighbour.box,
    ...trees.map((at) => rectAt(at, 0.6, 0.6)),
    ...lamps.map((at) => rectAt(at, 0.35, 0.35)),
    ...benches.map((at) => rectAt(at, 0.7, 2)),
  ],
};
