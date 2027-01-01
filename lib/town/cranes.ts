import { hash } from "./day";
import type { Vec2 } from "./shelves";

export const CRANES_A_DAY = 5;
/** For the help of the day. */
export const QUEST_CRANES = 3;
/** For the first visit with an account. */
export const GIFT_CRANES = 10;

/**
 * Where a crane can hide in the street. Each place can be reached, and is not
 * in reach of a door or another thing. A claim saves the number of a place:
 * add new ones at the end only.
 */
const PLACES: [x: number, z: number][] = [
  [-14, -20],
  [-9, -20],
  [-0.5, -20],
  [16, -20],
  [8, -19.5],
  [-4.5, -16],
  [-16, -15.5],
  [3, -15],
  [-11.5, -12],
  [15.5, -12],
  [7.5, -11.5],
  [-6, -10.5],
  [1, -8.5],
  [13.5, -7.5],
  [-13.5, -7],
  [5.5, -7],
  [-6.5, -5.5],
  [16, -3.5],
  [-12.5, -2.5],
  [8, -2.5],
  [0, -1.5],
  [-8, -0.5],
  [12.5, 0],
  [-16, 1],
  [5, 2],
  [14, 4.5],
  [-1.5, 5],
  [6, 7.5],
  [-6.5, 8],
  [-14.5, 9],
  [11, 9],
  [0, 10.5],
  [-4.5, 12.5],
  [16, 12.5],
  [5, 13],
  [-8, 16],
  [-16, 17],
  [0.5, 17],
  [9, 17],
  [14, 17],
];
export const CRANE_SPOTS: Vec2[] = PLACES.map(([x, z]) => ({ x, z }));

/** The places of a day, the same for everyone. */
export const dailyCranes = (day: string): number[] =>
  CRANE_SPOTS.map((_, spot) => ({ spot, rank: hash(`${day}/${spot}`) }))
    .sort((a, b) => a.rank - b.rank || a.spot - b.spot)
    .slice(0, CRANES_A_DAY)
    .map(({ spot }) => spot);
