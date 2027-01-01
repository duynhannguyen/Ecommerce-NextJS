import { Vector3 } from "three";
import { expect, test } from "vitest";
import { BOOK_TURN } from "@/components/town/models/products";
import {
  OUT,
  pullOut,
  shelfModel,
  turnOnShelf,
} from "@/components/town/models/shelf";
import { layoutRooms } from "@/lib/town/rooms";
import { EAST, WEST } from "@/lib/town/shelves";
import { many, product } from "./helpers/town";

const TITLES = [
  "Bộ Bút Lông 20 Màu",
  "Hộp Sáp Màu 24 Cây",
  "Bảng Màu Nước 36 Màu",
  "Ba Lô Gấu Trúc",
  "Gấu Bông Capybara",
  "Sổ Lò Xo Mèo",
  "Máy Tính Casio",
  "Compa Kim Loại",
  "Hộp Bút Mèo",
  "Kẹp Bướm Nhiều Màu",
];
const room = () =>
  layoutRooms(
    Array.from({ length: 60 }, (_, index) =>
      product(index + 1, index % 7 === 0 ? "sach" : "but-viet", {
        title: TITLES[index % TITLES.length],
      }),
    ),
  )[0];
const positions = ({ geometry }: ReturnType<typeof shelfModel>) =>
  Array.from(geometry.attributes.position.array);

test("mỗi chỗ giữ một đoạn đỉnh liền nhau, phủ hết geometry", () => {
  const model = shelfModel(room().slots);
  let next = 0;
  for (const { start, count } of model.ranges) {
    expect(start).toBe(next);
    expect(count).toBeGreaterThan(0);
    next += count;
  }
  expect(model.ranges).toHaveLength(60);
  expect(next).toBe(model.geometry.attributes.position.count);
});

test("đỉnh của mỗi món nằm quanh chỗ của món đó", () => {
  const { slots } = room();
  const { geometry, ranges } = shelfModel(slots);
  const point = new Vector3();
  ranges.forEach(({ start, count }, index) => {
    const [x, y, z] = slots[index].position;
    for (let i = start; i < start + count; i++) {
      point.fromBufferAttribute(geometry.attributes.position, i);
      expect(Math.abs(point.x - x)).toBeLessThanOrEqual(0.41);
      expect(Math.abs(point.z - z)).toBeLessThanOrEqual(0.41);
      expect(point.y - y).toBeGreaterThanOrEqual(-0.02);
      expect(point.y - y).toBeLessThanOrEqual(0.89);
    }
  });
});

test("chỉ món gần nhất nhô ra, rồi trở về đúng chỗ cũ", () => {
  const { slots } = layoutRooms(many(30), "sach")[0];
  const west = slots.findIndex((slot) => slot.rotationY === WEST);
  const model = shelfModel(slots);
  const home = positions(model);

  const moved = (index: number, [dx, dz]: [number, number]) => {
    const { start, count } = model.ranges[index];
    positions(model).forEach((value, i) => {
      const vertex = Math.floor(i / 3);
      const inside = vertex >= start && vertex < start + count;
      const shift = inside ? [dx, 0, dz][i % 3] : 0;
      expect(value - home[i]).toBeCloseTo(shift, 5);
    });
  };

  pullOut(model, 0);
  moved(0, [0, OUT]);
  // The west wall faces east.
  pullOut(model, west);
  moved(west, [OUT, 0]);
  pullOut(model, west);
  moved(west, [OUT, 0]);
  pullOut(model, -1);
  expect(positions(model)).toEqual(home);
});

test("món nhô ra vẫn nằm trong khối cầu bao", () => {
  const model = shelfModel(layoutRooms(many(1))[0].slots);
  pullOut(model, 0);
  const { boundingSphere, attributes } = model.geometry;
  const point = new Vector3();
  for (let i = 0; i < attributes.position.count; i++) {
    point.fromBufferAttribute(attributes.position, i);
    expect(boundingSphere!.containsPoint(point)).toBe(true);
  }
});

test("một phòng đầy 60 món dưới 110.000 tam giác", () => {
  const { geometry } = shelfModel(room().slots);
  expect(geometry.index!.count / 3).toBeLessThan(110000);
});

test("bìa sách trên mọi kệ đều quay về phía người xem", () => {
  for (const rotationY of [0, EAST, WEST]) {
    const turn = turnOnShelf(rotationY, "book") + BOOK_TURN[1];
    expect(Math.cos(turn), `${rotationY}`).toBeGreaterThan(0.3);
  }
  expect(turnOnShelf(WEST, "ballpoint")).toBe(WEST);
});
