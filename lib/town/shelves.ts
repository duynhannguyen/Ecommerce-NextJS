import type { ProductCard } from "@/server/catalog/types";
import type { TownShop } from "./shops";

/** A place on the ground. North is -z, as in three.js. */
export type Vec2 = { x: number; z: number };
export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The most products in one room. A larger shop has more rooms. */
export const ROOM_SIZE = 60;
export const SHELF = { width: 4.4, depth: 0.5, low: 0.75, high: 1.75 };
/** From the front of a shelf to the visitor. */
const STAND = 0.9;
const PER_LEVEL = 5;
const GAP = 0.8;

export type Slot = {
  product: ProductCard;
  /** The middle of the bottom edge of the product. */
  position: [number, number, number];
  /** 0 faces south (+z). */
  rotationY: number;
  /** Where the visitor stands to look at it. */
  stand: Vec2;
};

export type Room = {
  index: number;
  slots: Slot[];
  bounds: Rect;
  boxes: Rect[];
  keeper: Vec2;
  /** The way out: to the street, or to the room before. */
  exit: Vec2;
  next: Vec2 | null;
};

export type Shelf = { center: Vec2; rotationY: number };

/** Against the west wall, so it faces east. */
export const WEST = Math.PI / 2;
export const EAST = -Math.PI / 2;

/** The six shelves of a room, in the order that they fill. */
export const SHELVES: Shelf[] = [
  { center: { x: -3, z: -5.6 }, rotationY: 0 },
  { center: { x: 3, z: -5.6 }, rotationY: 0 },
  { center: { x: -6.7, z: -2 }, rotationY: WEST },
  { center: { x: 6.7, z: -2 }, rotationY: EAST },
  { center: { x: -6.7, z: 2.8 }, rotationY: WEST },
  { center: { x: 6.7, z: 2.8 }, rotationY: EAST },
];

export const ROOM_BOUNDS: Rect = { minX: -7, maxX: 7, minZ: -6, maxZ: 6 };
const KEEPER: Vec2 = { x: 3, z: 3 };

export const rectAt = (center: Vec2, width: number, depth: number): Rect => ({
  minX: center.x - width / 2,
  maxX: center.x + width / 2,
  minZ: center.z - depth / 2,
  maxZ: center.z + depth / 2,
});

/** A place in front of something that faces rotationY: `along` is to its right. */
export function inFrontOf(
  center: Vec2,
  rotationY: number,
  along: number,
  out: number,
): Vec2 {
  const sin = Math.sin(rotationY);
  const cos = Math.cos(rotationY);
  return {
    x: center.x + along * cos + out * sin,
    z: center.z - along * sin + out * cos,
  };
}

export const SHELF_PLACES = 2 * PER_LEVEL;

/** One of the places of a shelf: first the lower level, then the upper one. */
export function placeOn(
  { center, rotationY }: Shelf,
  place: number,
): Omit<Slot, "product"> {
  const high = place >= PER_LEVEL;
  // The upper level is half a step to the side: no two products have the same
  // place to stand, so the nearest one is always clear.
  const along = (high ? -1.4 : -1.8) + (place % PER_LEVEL) * GAP;
  const { x, z } = inFrontOf(center, rotationY, along, 0);
  return {
    position: [x, high ? SHELF.high : SHELF.low, z],
    rotationY,
    stand: inFrontOf(center, rotationY, along, SHELF.depth / 2 + STAND),
  };
}

const slotAt = (product: ProductCard, index: number): Slot => ({
  product,
  ...placeOn(
    SHELVES[Math.floor(index / SHELF_PLACES)],
    index % SHELF_PLACES,
  ),
});

/** The ground under a thing that is turned by a multiple of 90 degrees. */
export function turnedRect(
  center: Vec2,
  rotationY: number,
  width: number,
  depth: number,
): Rect {
  const sideways = Math.abs(Math.sin(rotationY)) > 0.5;
  return sideways
    ? rectAt(center, depth, width)
    : rectAt(center, width, depth);
}

export const shelfBox = ({ center, rotationY }: Shelf) =>
  turnedRect(center, rotationY, SHELF.width, SHELF.depth);

/** Puts the products on the shelves, in their order. No products: one room. */
export function layoutRooms(products: ProductCard[]): Room[] {
  const count = Math.max(1, Math.ceil(products.length / ROOM_SIZE));
  return Array.from({ length: count }, (_, index) => ({
    index,
    slots: products
      .slice(index * ROOM_SIZE, (index + 1) * ROOM_SIZE)
      .map(slotAt),
    bounds: ROOM_BOUNDS,
    boxes: [...SHELVES.map(shelfBox), rectAt(KEEPER, 1.6, 0.8)],
    keeper: KEEPER,
    exit: { x: 0, z: 5.6 },
    next: index < count - 1 ? { x: 0, z: -5.6 } : null,
  }));
}

export type ProductPlace = { shopKey: string; room: number; slot: Slot };

export function findProduct(
  shops: TownShop[],
  slug: string,
): ProductPlace | null {
  for (const shop of shops) {
    for (const room of layoutRooms(shop.products)) {
      const slot = room.slots.find((s) => s.product.slug === slug);
      if (slot) return { shopKey: shop.key, room: room.index, slot };
    }
  }
  return null;
}
