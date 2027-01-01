// The rooms of each kind of shop: where its shelves, its counter and its large
// things stand. How they look is in components/town/models/rooms.
import type { ProductCard } from "@/server/catalog/types";
import {
  EAST,
  inFrontOf,
  placeOn,
  rectAt,
  shelfBox,
  SHELF,
  SHELF_PLACES,
  turnedRect,
  WEST,
  type Rect,
  type Shelf,
  type Slot,
  type Vec2,
} from "./shelves";
import type { Facade, TownShop } from "./shops";

/** The most products in one room. A larger shop has more rooms. */
export const ROOM_SIZE = 60;
export const ROOM_BOUNDS: Rect = { minX: -7, maxX: 7, minZ: -6, maxZ: 6 };
/** Inside a door, out of reach of it: a second press must not go back. */
export const AT_FRONT: Vec2 = { x: 0, z: 3.9 };
export const AT_BACK: Vec2 = { x: 0, z: -3.9 };
/** From the middle of the counter to who stands at each side of it. */
const KEEPER_BACK = 0.75;
const KEEPER_FRONT = 1;
/** A shop is never without shelves, also before its products come. */
const FEWEST_SHELVES = 2;

export type Counter = { center: Vec2; rotationY: number };

export type RoomPlan = {
  /** Six shelves or tables, in the order that they fill. */
  shelves: Shelf[];
  /** The keeper behind it looks to rotationY. */
  counter: Counter;
  /** The ground of the large things. Nobody walks there. */
  things: Record<string, Rect>;
};

export type Room = {
  index: number;
  facade: Facade;
  slots: Slot[];
  bounds: Rect;
  boxes: Rect[];
  /** The ones with products. */
  shelves: Shelf[];
  /** The places that need no shelf yet: something nice stands there. */
  spare: Shelf[];
  counter: Counter;
  /** The way out: to the street, or to the room before. */
  exit: Vec2;
  next: Vec2 | null;
};

const SOUTH = 0;
const NORTH = Math.PI;
const wall = (x: number, z: number, rotationY: number): Shelf => ({
  center: { x, z },
  rotationY,
});
const table = (x: number, z: number, rotationY = SOUTH): Shelf => ({
  ...wall(x, z, rotationY),
  table: true,
});
const north = [wall(-3, -5.6, SOUTH), wall(3, -5.6, SOUTH)];
const west = (z: number) => wall(-6.7, z, WEST);
const east = (z: number) => wall(6.7, z, EAST);
const at = (x: number, z: number, width: number, depth: number) =>
  rectAt({ x, z }, width, depth);

/**
 * The way from the door (0, 5.6) to the next room (0, -5.6) stays free, and so
 * does the place in front of each shelf. tests/town-rooms.test.ts checks it.
 */
export const ROOM_PLANS: Record<Facade, RoomPlan> = {
  /** A library: shelves on all walls, and a place to read. */
  sach: {
    shelves: [...north, west(-2), east(-2), west(2.8), east(2.8)],
    counter: { center: { x: 3, z: 3.4 }, rotationY: NORTH },
    things: { reading: at(-2.7, -0.6, 3, 1.5), globe: at(2.8, -0.8, 0.9, 0.9) },
  },
  /** A quiet stationery café: two tables, and a seat at the window. */
  "so-tay": {
    shelves: [
      ...north,
      table(-2.7, -0.8),
      table(2.7, -0.8),
      west(-2),
      east(-2),
    ],
    counter: { center: { x: 5.1, z: 3.6 }, rotationY: EAST },
    things: { seat: at(-6.35, 2.8, 1.2, 3.6), desk: at(-2.9, 3.6, 1.6, 0.9) },
  },
  /** A gallery: the pens lie at both sides of an aisle. */
  "but-viet": {
    shelves: [
      table(-2.7, 0, WEST),
      table(2.7, 0, EAST),
      west(-2),
      east(-2),
      west(2.8),
      east(2.8),
    ],
    counter: { center: { x: 3, z: -4.5 }, rotationY: SOUTH },
    things: { statue: at(-3, -4.5, 2, 1.5) },
  },
  /** A classroom: the keeper is the teacher at the board. */
  "dung-cu-hoc-tap": {
    shelves: [
      table(-2.7, 0.6),
      table(2.7, 0.6),
      west(-2),
      east(-2),
      west(2.8),
      east(2.8),
    ],
    counter: { center: { x: -3.2, z: -4.5 }, rotationY: SOUTH },
    things: { desks: at(3, -3.1, 3, 1.6), corner: at(5.9, -5.3, 0.9, 0.9) },
  },
  /** An art studio: one large table in the middle, and easels. */
  "hoa-cu": {
    shelves: [table(0, -1), ...north, west(-2), east(-2), east(2.8)],
    counter: { center: { x: -4.9, z: 3.4 }, rotationY: WEST },
    things: {
      easel: at(3.1, 2.4, 1.8, 1.5),
      paints: at(-3.5, 0.6, 1.3, 1.2),
    },
  },
  /** A party: a pile of presents, and balloons. */
  "qua-tang": {
    shelves: [
      table(-2.9, 0.6),
      table(2.9, 0.6),
      ...north,
      west(0.2),
      east(0.2),
    ],
    counter: { center: { x: 4.2, z: 4.6 }, rotationY: NORTH },
    things: { pile: at(0, -2.1, 2, 2), balloons: at(-5.8, 4.6, 1, 1) },
  },
  /** A sunroom with plants, for a category without its own look. */
  plain: {
    shelves: [west(-2), east(-2), ...north, west(2.8), east(2.8)],
    counter: { center: { x: -3, z: 3.4 }, rotationY: NORTH },
    things: { garden: at(0, -1.2, 2.4, 2.4) },
  },
  /** A village shop: two rows at the left, barrels and sacks at the right. */
  general: {
    shelves: [
      ...north,
      table(-2.9, -1.8),
      table(-2.9, 1.8),
      west(-0.2),
      east(-2),
    ],
    counter: { center: { x: 3.9, z: 2.4 }, rotationY: EAST },
    things: { barrels: at(3.2, -1.6, 2.2, 1.4), sacks: at(6.2, 3.2, 1.2, 2.8) },
  },
};

/** What stands in the place of a shelf comes a little more into the room. */
export const SPARE_DEPTH = 0.9;
function spareBox(shelf: Shelf): Rect {
  const { center, rotationY } = shelf;
  if (shelf.table) return shelfBox(shelf);
  return turnedRect(inFrontOf(center, rotationY, 0, 0.2), rotationY, SHELF.width, SPARE_DEPTH);
}

/** Where the keeper stands, and where the visitor asks. */
export const keeperPlace = ({ center, rotationY }: Counter) => ({
  at: inFrontOf(center, rotationY, 0, -KEEPER_BACK),
  stand: inFrontOf(center, rotationY, 0, KEEPER_FRONT),
});

/** Puts the products on the shelves, in their order. No products: one room. */
export function layoutRooms(
  products: ProductCard[],
  facade: Facade = "plain",
): Room[] {
  const plan = ROOM_PLANS[facade];
  const { counter } = plan;
  const count = Math.max(1, Math.ceil(products.length / ROOM_SIZE));
  return Array.from({ length: count }, (_, index) => {
    const here = products.slice(index * ROOM_SIZE, (index + 1) * ROOM_SIZE);
    const used = Math.max(
      FEWEST_SHELVES,
      Math.ceil(here.length / SHELF_PLACES),
    );
    const shelves = plan.shelves.slice(0, used);
    const spare = plan.shelves.slice(used);
    return {
      index,
      facade,
      slots: here.map((product, i) => ({
        product,
        ...placeOn(shelves[Math.floor(i / SHELF_PLACES)], i % SHELF_PLACES),
      })),
      bounds: ROOM_BOUNDS,
      boxes: [
        ...shelves.map(shelfBox),
        ...spare.map(spareBox),
        turnedRect(counter.center, counter.rotationY, 1.6, 0.8),
        ...Object.values(plan.things),
      ],
      shelves,
      spare,
      counter,
      exit: { x: 0, z: 5.6 },
      next: index < count - 1 ? { x: 0, z: -5.6 } : null,
    };
  });
}

export type ProductPlace = { shopKey: string; room: number; slot: Slot };

export function findProduct(
  shops: TownShop[],
  slug: string,
): ProductPlace | null {
  for (const shop of shops) {
    for (const room of layoutRooms(shop.products, shop.facade)) {
      const slot = room.slots.find((s) => s.product.slug === slug);
      if (slot) return { shopKey: shop.key, room: room.index, slot };
    }
  }
  return null;
}
