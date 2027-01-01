import { move, type World } from "@/lib/town/movement";
import type { Rect, Vec2 } from "@/lib/town/shelves";
import type { CategoryRef, ProductCard } from "@/server/catalog/types";

export const cat = (slug: string): CategoryRef => ({
  id: slug.split("").reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7),
  name: `Tên ${slug}`,
  slug,
  color: "sky",
});

export const product = (
  id: number,
  category: string | null = "sach",
  extra: Partial<ProductCard> = {},
): ProductCard => ({
  id,
  slug: `p${id}`,
  title: `Món ${id}`,
  price: 26000,
  category: category === null ? null : cat(category),
  variants: [
    {
      id: id * 10,
      label: "Xanh",
      color: "#0000ff",
      stock: 3,
      images: [{ url: `https://utfs.io/f/${id}.jpg`, alt: "" }],
    },
  ],
  tags: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  ...extra,
});

export const many = (count: number, category: string | null = "sach") =>
  Array.from({ length: count }, (_, index) => product(index + 1, category));

export const inside = (rect: Rect, { x, z }: Vec2) =>
  x > rect.minX && x < rect.maxX && z > rect.minZ && z < rect.maxZ;

const CELL = 0.25;

/** The targets that no walk from `from` reaches. */
export function unreachable(place: World, from: Vec2, targets: Vec2[]) {
  const key = ({ x, z }: Vec2) =>
    `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
  const seen = new Map([[key(from), from]]);
  const queue = [from];
  for (let at = queue.shift(); at; at = queue.shift()) {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = move(at, { x: x * CELL, z: z * CELL }, place);
      if (seen.has(key(next))) continue;
      seen.set(key(next), next);
      queue.push(next);
    }
  }
  const reached = Array.from(seen.values());
  return targets.filter(
    (t) => !reached.some((r) => Math.hypot(r.x - t.x, r.z - t.z) <= 0.3),
  );
}
