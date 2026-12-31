import type { Vec2 } from "./shelves";

/** Cells on the floor: along the front, and to the back. */
export type Size = [width: number, depth: number];
type Place =
  | { kind: "floor"; size: Size }
  /** Lies flat: people walk on it and other things stand on it. */
  | { kind: "rug"; size: Size }
  | { kind: "wall" }
  /** The color of the walls. */
  | { kind: "paint" };

export type Decoration = {
  id: string;
  name: string;
  collection: CollectionId;
  /** In cranes. */
  price: number;
} & Place;

export const COLLECTIONS = [
  { id: "garden", name: "Khu vườn nhỏ" },
  { id: "cats", name: "Mèo lười" },
  { id: "stars", name: "Đêm đầy sao" },
] as const;
export type CollectionId = (typeof COLLECTIONS)[number]["id"];

const set = (
  collection: CollectionId,
  things: (Omit<Decoration, "collection" | keyof Place> & Place)[],
) => things.map((thing) => ({ ...thing, collection }) as Decoration);

/** Seven things for each collection, 100 cranes together. */
export const DECORATIONS: Decoration[] = [
  ...set("garden", [
    { id: "cactus", name: "Xương rồng", price: 5, kind: "floor", size: [1, 1] },
    {
      id: "sunflower",
      name: "Chậu hướng dương",
      price: 8,
      kind: "floor",
      size: [1, 1],
    },
    { id: "leaf-picture", name: "Tranh lá", price: 10, kind: "wall" },
    { id: "green-walls", name: "Tường xanh lá", price: 12, kind: "paint" },
    { id: "grass-rug", name: "Thảm cỏ", price: 15, kind: "rug", size: [3, 2] },
    {
      id: "big-plant",
      name: "Cây lá lớn",
      price: 20,
      kind: "floor",
      size: [1, 1],
    },
    { id: "swing", name: "Xích đu gỗ", price: 30, kind: "floor", size: [2, 1] },
  ]),
  ...set("cats", [
    { id: "fish-bowl", name: "Bát cá", price: 6, kind: "floor", size: [1, 1] },
    { id: "cat-picture", name: "Tranh mèo", price: 10, kind: "wall" },
    { id: "pink-walls", name: "Tường hồng", price: 12, kind: "paint" },
    {
      id: "cat-cushion",
      name: "Đệm mèo",
      price: 12,
      kind: "floor",
      size: [1, 1],
    },
    {
      id: "paw-rug",
      name: "Thảm chân mèo",
      price: 15,
      kind: "rug",
      size: [2, 2],
    },
    {
      id: "cat-tree",
      name: "Cột cào móng",
      price: 15,
      kind: "floor",
      size: [1, 1],
    },
    {
      id: "sleepy-cat",
      name: "Mèo ngủ",
      price: 30,
      kind: "floor",
      size: [1, 1],
    },
  ]),
  ...set("stars", [
    { id: "owl", name: "Cú mèo giấy", price: 8, kind: "floor", size: [1, 1] },
    { id: "star-picture", name: "Tranh chòm sao", price: 10, kind: "wall" },
    { id: "star-lights", name: "Dây đèn sao", price: 12, kind: "wall" },
    { id: "night-walls", name: "Tường xanh đêm", price: 12, kind: "paint" },
    {
      id: "globe",
      name: "Quả địa cầu",
      price: 13,
      kind: "floor",
      size: [1, 1],
    },
    {
      id: "moon-rug",
      name: "Thảm mặt trăng",
      price: 15,
      kind: "rug",
      size: [2, 2],
    },
    {
      id: "telescope",
      name: "Kính thiên văn",
      price: 30,
      kind: "floor",
      size: [1, 1],
    },
  ]),
];

const byId = new Map(DECORATIONS.map((item) => [item.id, item]));
export const decoration = (id: string) => byId.get(id);

export const inCollection = (collection: CollectionId) =>
  DECORATIONS.filter((item) => item.collection === collection);

/** Every thing of one collection. */
export const hasFullCollection = (owned: string[]) =>
  COLLECTIONS.some(({ id }) =>
    inCollection(id).every((item) => owned.includes(item.id)),
  );

/** The middle of the things of a size at a cell, turned or not. */
export function middleOf(
  size: Size,
  { col, row, turn }: { col: number; row: number; turn: number },
  cells: number,
): Vec2 {
  const [width, depth] = turn % 2 ? [size[1], size[0]] : size;
  return { x: col + width / 2 - cells / 2, z: row + depth / 2 - cells / 2 };
}
