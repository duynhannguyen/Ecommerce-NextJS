import { expect, test } from "vitest";
import { TOWN } from "@/lib/town/map";
import {
  keyVector,
  move,
  RADIUS,
  walkTo,
  worldDirection,
  type World,
} from "@/lib/town/movement";
import { layoutRooms, type Rect, type Vec2 } from "@/lib/town/shelves";
import { PLOT_COUNT } from "@/lib/town/shops";
import { inside, many } from "./helpers/town";

const rect = (minX: number, maxX: number, minZ: number, maxZ: number): Rect => ({
  minX,
  maxX,
  minZ,
  maxZ,
});
const world: World = {
  bounds: rect(-10, 10, -10, 10),
  boxes: [rect(1, 2, -5, 5)],
};

test("tường chặn, và nhân vật trượt dọc theo tường", () => {
  const end = move({ x: 0, z: 0 }, { x: 1.2, z: 1 }, world);
  expect(end.x).toBeCloseTo(1 - RADIUS, 2);
  expect(end.z).toBeCloseTo(1, 2);
});

test("một bước rất dài không xuyên tường", () => {
  expect(move({ x: 0, z: 0 }, { x: 500, z: 0 }, world).x).toBeLessThan(1);
});

test("không ra khỏi biên", () => {
  expect(move({ x: -9, z: 0 }, { x: -50, z: 0 }, world).x).toBeCloseTo(
    -10 + RADIUS,
    2,
  );
});

test("bấm sát tường hay trong tường thì đứng ngoài, và vẫn đi ra được", () => {
  const target = { x: 0.9, z: 0 };
  let at = { x: 0, z: 0 };
  // A slow phone: a frame is long enough to pass the wall in one step.
  for (let i = 0; i < 20; i++) at = walkTo(at, target, 0.1, world).at;
  expect(at.x).toBeLessThanOrEqual(1 - RADIUS + 1e-6);
  expect(move(at, { x: -0.05, z: 0 }, world).x).toBeLessThan(at.x);
});

test("đi tới chỗ trống thì tới đúng chỗ, không đi quá", () => {
  let step = { at: { x: 0, z: 0 }, arrived: false };
  let count = 0;
  while (!step.arrived && count++ < 100) {
    step = walkTo(step.at, { x: 0, z: 3 }, 0.1, world);
    expect(step.at.z).toBeLessThanOrEqual(3 + 1e-9);
  }
  expect(step).toMatchObject({ arrived: true });
  expect(step.at.z).toBeCloseTo(3, 1);
});

test("đi chéo không nhanh hơn đi thẳng", () => {
  const { x, z } = keyVector(new Set(["KeyW", "KeyD"]));
  expect(Math.hypot(x, z)).toBeCloseTo(1);
});

test("phím theo vị trí trên bàn phím, nên Telex và Caps Lock không ảnh hưởng", () => {
  expect(keyVector(new Set(["KeyW"]))).toEqual({ x: 0, z: -1 });
  expect(keyVector(new Set(["ArrowUp"]))).toEqual({ x: 0, z: -1 });
  expect(keyVector(new Set(["ư"]))).toEqual({ x: 0, z: 0 });
});

test("hai phím ngược nhau thì đứng yên", () => {
  expect(keyVector(new Set(["KeyA", "KeyD"]))).toEqual({ x: 0, z: 0 });
});

test("đi tới theo hướng camera", () => {
  const ahead = worldDirection({ x: 0, z: -1 }, Math.PI / 2);
  expect(ahead.x).toBeCloseTo(-1);
  expect(ahead.z).toBeCloseTo(0);
  const right = worldDirection({ x: 1, z: 0 }, Math.PI / 2);
  expect(right.x).toBeCloseTo(0);
  expect(right.z).toBeCloseTo(-1);
});

const CELL = 0.25;

/** The targets that no walk from `from` reaches. */
function unreachable(place: World, from: Vec2, targets: Vec2[]) {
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

test("từ chỗ bắt đầu đi bộ tới được mọi cửa, quầy, bảng và kệ của phố", () => {
  expect(TOWN.plots).toHaveLength(PLOT_COUNT);
  expect(TOWN.newShelf.stands).toHaveLength(8);
  const targets = [
    ...TOWN.plots.map((plot) => plot.door),
    TOWN.house.door,
    TOWN.counter.stand,
    TOWN.bannerBoard.stand,
    ...TOWN.newShelf.stands,
  ];
  expect(unreachable(TOWN, TOWN.spawn, targets)).toEqual([]);
});

test("không có hai vật chắn nào của phố đè lên nhau", () => {
  const { boxes } = TOWN;
  const overlaps = boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ,
      ),
  );
  expect(overlaps).toEqual([]);
  expect(boxes.some((box) => inside(box, TOWN.spawn))).toBe(false);
});

test("trong một phòng đầy hàng cũng tới được mọi món và mọi cửa", () => {
  const [room] = layoutRooms(many(61));
  const targets = [...room.slots.map((slot) => slot.stand), room.next!];
  expect(unreachable(room, room.exit, targets)).toEqual([]);
});
