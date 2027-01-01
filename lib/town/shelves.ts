import type { ProductCard } from "@/server/catalog/types";

/** A place on the ground. North is -z, as in three.js. */
export type Vec2 = { x: number; z: number };
export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

export const SHELF = { width: 4.4, depth: 0.5, low: 0.75, high: 1.75 };
/**
 * A table with a step: the products at the back stand higher. `lowOut` and
 * `highOut` are from the middle of the table to the two rows.
 */
export const TABLE = {
  width: 4.4,
  depth: 1.1,
  low: 0.6,
  high: 0.92,
  lowOut: 0.27,
  highOut: -0.27,
};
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

export type Shelf = { center: Vec2; rotationY: number; table?: true };

/** Against the west wall, so it faces east. */
export const WEST = Math.PI / 2;
export const EAST = -Math.PI / 2;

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
  { center, rotationY, table }: Shelf,
  place: number,
): Omit<Slot, "product"> {
  const high = place >= PER_LEVEL;
  // The upper level is half a step to the side: no two products have the same
  // place to stand, so the nearest one is always clear.
  const along = (high ? -1.4 : -1.8) + (place % PER_LEVEL) * GAP;
  const row = high ? TABLE.highOut : TABLE.lowOut;
  const { x, z } = inFrontOf(center, rotationY, along, table ? row : 0);
  const { low, high: top, depth } = table ? TABLE : SHELF;
  return {
    position: [x, high ? top : low, z],
    rotationY,
    stand: inFrontOf(center, rotationY, along, depth / 2 + STAND),
  };
}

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

export const shelfBox = ({ center, rotationY, table }: Shelf) =>
  turnedRect(center, rotationY, SHELF.width, (table ? TABLE : SHELF).depth);
