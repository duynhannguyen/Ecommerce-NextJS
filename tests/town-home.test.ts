import { Box3, Vector3 } from "three";
import { expect, test } from "vitest";
import {
  BOARDS,
  BOOKS_ON_BOARD,
  DESK_SCALE,
  DESK_TOP,
  deskPlace,
  homeFloor,
  SHELF_SCALE,
  shelfPlace,
} from "@/components/town/models/home";
import { productModel } from "@/components/town/models/products";
import {
  COLLECTIONS,
  DECORATIONS,
  hasFullCollection,
  inCollection,
} from "@/lib/town/decorations";
import {
  BOOKSHELF,
  CELLS,
  cleanLayout,
  DESK,
  EMPTY_LAYOUT,
  firstPlace,
  floorPlace,
  HOME,
  homeBoxes,
  homeSpots,
  isPlaced,
  moveBy,
  placeOnFloor,
  putAt,
  putAway,
  turn,
  type Layout,
} from "@/lib/town/home";
import { REACH } from "@/lib/town/interactions";
import { RADIUS } from "@/lib/town/movement";
import { isCover, PRODUCT_KINDS, type Motif } from "@/lib/town/product-look";
import { DESK_PLACES, SHELF_PLACES } from "@/lib/town/show";
import { inside } from "./helpers/town";

const ALL = DECORATIONS.map(({ id }) => id);
const put = (
  layout: Layout,
  id: string,
  col: number,
  row: number,
  turned = 0,
) => placeOnFloor(layout, { id, col, row, turn: turned });
/** Every thing at its first free place. */
const furnished = ALL.reduce(
  (layout, id) => firstPlace(layout, id) ?? layout,
  EMPTY_LAYOUT,
);

test("mỗi bộ có 7 món, tổng 100 hạc, mỗi món từ 5 đến 30 hạc", () => {
  expect(new Set(ALL).size).toBe(21);
  for (const { id } of COLLECTIONS) {
    const items = inCollection(id);
    expect(items).toHaveLength(7);
    expect(items.reduce((sum, { price }) => sum + price, 0)).toBe(100);
    for (const { price } of items) {
      expect(price).toBeGreaterThanOrEqual(5);
      expect(price).toBeLessThanOrEqual(30);
    }
  }
});

test("đủ bộ nghĩa là có cả 7 món của cùng một bộ", () => {
  const garden = inCollection("garden").map(({ id }) => id);
  expect(hasFullCollection(garden)).toBe(true);
  expect(hasFullCollection(garden.slice(1))).toBe(false);
  expect(hasFullCollection([...garden.slice(1), "owl", "globe"])).toBe(false);
});

test("phòng chứa được mọi món cùng lúc, mỗi loại màu tường một lần", () => {
  for (const { id, kind } of DECORATIONS) {
    if (kind !== "paint") expect(isPlaced(furnished, id), id).toBe(true);
  }
  expect(DECORATIONS.find((d) => d.id === furnished.paint)?.kind).toBe("paint");
});

test("cửa vào và chỗ đứng không bao giờ bị chặn", () => {
  const boxes = homeBoxes(furnished);
  for (const at of [HOME.entry, HOME.exit]) {
    for (const box of boxes) {
      const wide = {
        minX: box.minX - RADIUS,
        maxX: box.maxX + RADIUS,
        minZ: box.minZ - RADIUS,
        maxZ: box.maxZ + RADIUS,
      };
      expect(inside(wide, at)).toBe(false);
    }
  }
  const { entry, exit } = HOME;
  expect(Math.hypot(entry.x - exit.x, entry.z - exit.z)).toBeGreaterThan(REACH);
});

test("đồ không ra ngoài, không đè nhau, không đè bàn, kệ và lối vào", () => {
  expect(put(EMPTY_LAYOUT, "cactus", 0, 0)).not.toBeNull();
  for (const [col, row] of [
    [-1, 0],
    [CELLS, 0],
    [0, CELLS],
    [1, 0],
    [2, 1],
    [5, 0],
    [3, 7],
    [4, 5],
  ]) {
    expect(put(EMPTY_LAYOUT, "cactus", col, row), `${col},${row}`).toBeNull();
  }
  // Two cells wide.
  expect(put(EMPTY_LAYOUT, "swing", 7, 3)).toBeNull();
  expect(put(EMPTY_LAYOUT, "swing", 7, 3, 1)).not.toBeNull();
  const one = put(EMPTY_LAYOUT, "cactus", 3, 3)!;
  expect(put(one, "owl", 3, 3)).toBeNull();
  // The same thing at its own place, and a rug under it.
  expect(put(one, "cactus", 3, 3)).not.toBeNull();
  const rug = put(one, "paw-rug", 3, 3)!;
  expect(rug.floor).toHaveLength(2);
  expect(put(rug, "moon-rug", 4, 4)).toBeNull();
});

test("đi qua chỗ có đồ khác, dừng ở tường", () => {
  const both = put(put(EMPTY_LAYOUT, "cactus", 0, 3)!, "owl", 1, 3)!;
  const moved = moveBy(both, "cactus", { x: 1, z: 0 })!;
  expect(moved.floor.find(({ id }) => id === "cactus")).toMatchObject({
    col: 2,
    row: 3,
  });
  expect(moveBy(both, "cactus", { x: -1, z: 0 })).toBeNull();
  expect(moveBy(both, "globe", { x: 1, z: 0 })).toBeNull();
});

test("tranh chuyển sang chỗ trống kế tiếp trên tường", () => {
  const one = firstPlace(EMPTY_LAYOUT, "leaf-picture")!;
  const two = firstPlace(one, "cat-picture")!;
  const [first, second] = two.wall;
  expect(second.slot).toBe(first.slot + 1);
  const moved = moveBy(two, "leaf-picture", { x: 1, z: 0 })!;
  expect(moved.wall.find(({ id }) => id === "leaf-picture")!.slot).toBe(
    first.slot + 2,
  );
});

test("xoay 90 độ; không vừa thì xoay tiếp; bấm vào sàn thì đồ tới đó", () => {
  const swing = put(EMPTY_LAYOUT, "swing", 3, 3)!;
  expect(turn(swing, "swing")!.floor[0].turn).toBe(1);
  // Along the south wall there is no place for the turned one.
  const low = put(EMPTY_LAYOUT, "swing", 0, 7)!;
  expect(turn(low, "swing")!.floor[0].turn).toBe(2);
  const at = putAt(swing, "swing", { x: 2.4, z: 1.3 })!;
  expect(floorPlace(at.floor[0]).at).toEqual({ x: 2, z: 1.5 });
  // A click outside comes to the edge.
  expect(putAt(swing, "swing", { x: 40, z: 0 })!.floor[0].col).toBe(6);
  expect(putAt(swing, "swing", { x: 0, z: 3.5 })).toBeNull();
});

test("cất đồ đi thì phòng không còn món đó", () => {
  for (const id of ["cactus", "leaf-picture", "pink-walls"]) {
    const layout = firstPlace(EMPTY_LAYOUT, id)!;
    expect(isPlaced(layout, id)).toBe(true);
    expect(putAway(layout, id)).toEqual(EMPTY_LAYOUT);
  }
});

test("phòng đã lưu: bỏ món sai, giữ món đúng, không bao giờ lỗi", () => {
  for (const bad of [
    null,
    undefined,
    1,
    "x",
    [],
    { floor: 1, wall: {}, hidden: "a", paint: 3 },
  ]) {
    expect(cleanLayout(bad, ALL)).toEqual(EMPTY_LAYOUT);
  }
  const saved = {
    paint: "cactus",
    floor: [
      { id: "cactus", col: 0, row: 3, turn: 0 },
      { id: "cactus", col: 0, row: 4, turn: 0 },
      { id: "owl", col: 0, row: 3, turn: 0 },
      { id: "globe", col: 0.5, row: 3, turn: 0 },
      { id: "telescope", col: 6, row: 6, turn: 0 },
      { id: "da-xoa", col: 6, row: 5, turn: 0 },
      { id: "leaf-picture", col: 6, row: 5, turn: 0 },
      null,
    ],
    wall: [
      { id: "leaf-picture", slot: 99 },
      { id: "cat-picture", slot: 2 },
    ],
    hidden: [3, 3, -1, "4", 5],
    extra: "x",
  };
  const owned = ALL.filter((id) => id !== "telescope");
  expect(cleanLayout(saved, owned)).toEqual({
    paint: null,
    floor: [{ id: "cactus", col: 0, row: 3, turn: 0 }],
    wall: [{ id: "cat-picture", slot: 2 }],
    hidden: [3, 5],
  });
  expect(cleanLayout(furnished, ALL)).toEqual(furnished);
});

test("chủ phòng có bàn và kệ để dùng, khách chỉ có cửa ra", () => {
  expect(homeSpots(true)).toHaveLength(3);
  expect(homeSpots(false).map((s) => s.interaction.kind)).toEqual([
    "leave-home",
  ]);
});

/** The box of each model of these kinds, at its scale in the room. */
const boxesOf = (cover: boolean, scale: number) =>
  PRODUCT_KINDS.filter((kind) => isCover(kind) === cover).flatMap((kind) =>
    ([null, "cat", "bear", "capybara", "panda"] as (Motif | null)[]).map(
      (motif) => {
        const geometry = productModel({ kind, motif, colors: ["#000000"] });
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox!;
        const box = new Box3(
          min.clone().multiplyScalar(scale),
          max.clone().multiplyScalar(scale),
        );
        return { name: `${kind} ${motif}`, box };
      },
    ),
  );
const moved = (box: Box3, at: [number, number, number]) =>
  box.clone().translate(new Vector3(...at));

test("sách và sổ trên kệ không chạm nhau, không chạm ván và thành kệ", () => {
  const all = boxesOf(true, SHELF_SCALE);
  const union = all.reduce((sum, { box }) => sum.union(box), new Box3());
  const step = shelfPlace(1)[0] - shelfPlace(0)[0];
  // Any two of them can be neighbors.
  expect(union.max.x - union.min.x).toBeLessThan(step);
  // The free height under a board, and the board itself.
  expect(union.max.y).toBeLessThan(BOARDS[0] - BOARDS[1] - 0.06);
  expect(union.min.y).toBeGreaterThan(-0.01);
  for (let i = 0; i < SHELF_PLACES; i++) {
    const place = moved(union, shelfPlace(i));
    expect(shelfPlace(i)[1]).toBe(BOARDS[Math.floor(i / BOOKS_ON_BOARD)]);
    expect(place.min.x).toBeGreaterThan(BOOKSHELF.x - 1.435);
    expect(place.max.x).toBeLessThan(BOOKSHELF.x + 1.435);
    // Before the back of the shelf, and not out of its front.
    expect(place.min.z).toBeGreaterThan(BOOKSHELF.z - 0.215);
    expect(place.max.z).toBeLessThan(BOOKSHELF.z + 0.25);
  }
});

/** A box around each triangle of the lamp and the cup. */
function onDesk() {
  const floor = homeFloor();
  const { position } = floor.attributes;
  const index = floor.index!;
  const found: Box3[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const box = new Box3().setFromPoints(
      [0, 1, 2].map((n) => new Vector3().fromBufferAttribute(position, index.getX(i + n))),
    );
    const { x, z } = box.getCenter(new Vector3());
    if (
      box.max.y > DESK_TOP + 0.001 &&
      Math.abs(x - DESK.x) <= 1 &&
      Math.abs(z - DESK.z) <= 0.43
    ) {
      found.push(box);
    }
  }
  return found;
}

test("đồ trên bàn không ra ngoài mặt bàn, không đè nhau, đèn và cốc bút", () => {
  const clutter = onDesk();
  expect(clutter.length).toBeGreaterThan(0);
  const all = boxesOf(false, DESK_SCALE);
  const union = all.reduce((sum, { box }) => sum.union(box), new Box3());
  expect(union.max.x - union.min.x).toBeLessThan(
    deskPlace(1)[0] - deskPlace(0)[0],
  );
  expect(union.max.z - union.min.z).toBeLessThan(
    deskPlace(3)[2] - deskPlace(0)[2],
  );
  for (let i = 0; i < DESK_PLACES; i++) {
    for (const { name, box } of all) {
      const place = moved(box, deskPlace(i));
      const at = `${name} ở chỗ ${i}`;
      expect(place.min.x, at).toBeGreaterThan(DESK.x - 1);
      expect(place.max.x, at).toBeLessThan(DESK.x + 1);
      expect(place.min.z, at).toBeGreaterThan(DESK.z - 0.43);
      expect(place.max.z, at).toBeLessThan(DESK.z + 0.43);
      expect(
        clutter.some((other) => other.intersectsBox(place)),
        at,
      ).toBe(false);
    }
  }
});
