// What is around the town: hills, trees in the distance, and clouds. One
// geometry each, and nothing here is in the way of the visitor.
import type { BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { TOWN } from "@/lib/town/map";
import { once, PaperModel, type Vec3 } from "./paper-model";

/** The same "random" numbers on each visit, from 0 to 1. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

const { bounds } = TOWN;
const MIDDLE = (bounds.minZ + bounds.maxZ) / 2;
const TREES = [
  [C.treeLight, C.tree],
  [C.tree, C.treeDeep],
  [C.treeDeep, C.treeDeep],
] as const;

/** A ball of leaves may show its sides a little. */
const LEAF_SIDES = 13;
/** Nobody comes near these. */
const FAR_SIDES = 9;

/** The top of a tree: some round clouds of leaves. */
export function leaves(
  m: PaperModel,
  [x, y, z]: Vec3,
  size: number,
  next: () => number,
  balls = 5,
  sides = LEAF_SIDES,
) {
  for (let i = 0; i < balls; i++) {
    const angle = (i / (balls - 1)) * Math.PI * 2 + next();
    const out = i === 0 ? 0 : size * (0.5 + next() * 0.18);
    const radius = size * (i === 0 ? 0.82 : 0.5 + next() * 0.16);
    const [light, under] = TREES[i === 0 ? 1 : Math.floor(next() * 2)];
    m.ball(
      [radius, radius * 0.9, radius],
      light,
      [
        x + Math.cos(angle) * out,
        y + (i === 0 ? size * 0.25 : (next() - 0.35) * size * 0.55),
        z + Math.sin(angle) * out,
      ],
      undefined,
      under,
      sides,
    );
  }
}

/** The height of the land at a distance from the middle of the town. */
const HILLS = 16;
export const land = once((): BufferGeometry => {
  const m = new PaperModel();
  const next = dice(7);
  m.tube([150, 150, 0.4], 48, C.grass, [0, -0.26, MIDDLE]);
  for (let i = 0; i < HILLS; i++) {
    const angle = (i / HILLS) * Math.PI * 2 + next() * 0.2;
    const near = i % 2 === 0;
    const wide = near ? 13 + next() * 4 : 20 + next() * 8;
    const far = (near ? 47 : 66) + wide * 0.5 + next() * 5;
    const high = near ? 2.5 + next() * 2.5 : 6 + next() * 7;
    const x = Math.cos(angle) * far;
    const z = MIDDLE + Math.sin(angle) * far;
    m.ball(
      [wide, high, wide],
      near ? C.hill : C.grassDeep,
      [x, -0.5, z],
      undefined,
      C.grass,
      24,
    );
    // Trees like balls on the slope, more of them on the side to the town.
    for (let k = 0; k < (near ? 15 : 12); k++) {
      const turn = angle + Math.PI + (next() - 0.5) * 3.4;
      const out = Math.sqrt(next()) * 0.92;
      const rise = Math.sqrt(1 - out * out);
      const size = (near ? 1.25 : 2.1) * (0.7 + next() * 0.7);
      const [light, under] = TREES[Math.floor(next() * 3)];
      m.ball(
        [size, size * (0.85 + next() * 0.3), size],
        light,
        [
          x + Math.cos(turn) * out * wide,
          high * rise - 0.5 + size * 0.45,
          z + Math.sin(turn) * out * wide,
        ],
        undefined,
        under,
        FAR_SIDES,
      );
    }
  }
  return m.build();
});

export const clouds = once((): BufferGeometry => {
  const m = new PaperModel();
  const next = dice(21);
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + next() * 0.3;
    const far = 135 + next() * 25;
    const size = 6 + next() * 5;
    m.group(
      [Math.cos(angle) * far, 26 + next() * 34, Math.sin(angle) * far],
      [0, -angle + Math.PI / 2, 0],
      (g) => {
        for (let k = 0; k < 5; k++) {
          const middle = 1 - Math.abs(k - 2) / 2.6;
          g.ball(
            [
              size * (0.5 + middle * 0.3),
              size * (0.2 + middle * 0.3),
              size * 0.4,
            ],
            C.white,
            [(k - 2) * size * 0.55, middle * size * 0.18, next() * size * 0.2],
            undefined,
            C.sky,
            13,
          );
        }
      },
    );
  }
  return m.build();
});
