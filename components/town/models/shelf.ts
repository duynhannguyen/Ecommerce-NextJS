import type { BufferGeometry } from "three";
import { isCover, lookOf, type ProductKind } from "@/lib/town/product-look";
import { WEST, type Slot } from "@/lib/town/shelves";
import { PaperModel } from "./paper-model";
import { BOOK_TURN, PRODUCT_MODELS } from "./products";

/** The nearest product comes out of the shelf. */
export const OUT = 0.15;

/**
 * A cover shows its spine at the left. On the west wall that turns its front
 * away from the visitor, so there it turns to the other side.
 */
export const turnOnShelf = (rotationY: number, kind: ProductKind) =>
  rotationY === WEST && isCover(kind)
    ? rotationY - 2 * BOOK_TURN[1]
    : rotationY;

type Range = {
  /** The first vertex and the number of vertices. */
  start: number;
  count: number;
  rotationY: number;
};

export type ShelfModel = {
  geometry: BufferGeometry;
  /** One for each slot, in their order. */
  ranges: Range[];
  /** The positions with all products on the shelf. */
  home: Float32Array;
  /** The slot that is out now, or -1. */
  out: number;
};

/** All products of a shelf in one geometry. */
export function shelfModel(slots: Slot[]): ShelfModel {
  const model = new PaperModel();
  const ranges = slots.map(({ product, position, rotationY }) => {
    const look = lookOf(product);
    const start = model.count;
    model.group(position, [0, turnOnShelf(rotationY, look.kind), 0], (m) =>
      PRODUCT_MODELS[look.kind](m, look),
    );
    return { start, count: model.count - start, rotationY };
  });
  const geometry = model.build();
  // Room for the product that comes out, so it is never culled.
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += OUT;
  const home = (geometry.attributes.position.array as Float32Array).slice();
  return { geometry, ranges, home, out: -1 };
}

/** Moves one product to the front and the former one back. -1: none. */
export function pullOut(shelf: ShelfModel, index: number) {
  const { geometry, ranges, home } = shelf;
  const { position } = geometry.attributes;
  const array = position.array as Float32Array;
  const former = ranges[shelf.out];
  if (former) {
    const { start, count } = former;
    array.set(home.subarray(start * 3, (start + count) * 3), start * 3);
  }
  const next = ranges[index];
  if (next) {
    const { start, count, rotationY } = next;
    const x = Math.sin(rotationY) * OUT;
    const z = Math.cos(rotationY) * OUT;
    for (let i = start; i < start + count; i++) {
      array[i * 3] = home[i * 3] + x;
      array[i * 3 + 2] = home[i * 3 + 2] + z;
    }
  }
  shelf.out = next ? index : -1;
  position.needsUpdate = true;
}
